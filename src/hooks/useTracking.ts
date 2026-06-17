import React, { useState, useEffect } from "react";
import {
  getAccounts,
  saveAccountLocal,
  deleteAccountLocal,
  getRecurrentMovements,
  saveRecurrentMovementLocal,
  deleteRecurrentMovementLocal,
  getMesadaLogs,
  saveMesadaLogLocal,
  getTransactions,
  saveTransactionLocal,
  deleteTransactionLocal,
  generateUUID,
  calculateMonthlyEquivalent,
  getDaysInCurrentMonth,
  subscribeToSyncChanges
} from "../db.ts";
import { Account, RecurrentMovement, MesadaLog, Transaction } from "../types.ts";

export interface UseTrackingProps {
  userId: string;
}

export function useTracking({ userId }: UseTrackingProps) {
  const [activeTab, setActiveTab] = useState<"recurrent" | "accounts">("recurrent");

  // Database lists
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [recurrents, setRecurrents] = useState<RecurrentMovement[]>([]);
  const [mesadaLogs, setMesadaLogs] = useState<MesadaLog[]>([]);

  // Form states - Recurrents
  const [showRecurrentForm, setShowRecurrentForm] = useState(false);
  const [editRecurrentId, setEditRecurrentId] = useState<string | null>(null);
  const [recName, setRecName] = useState("");
  const [recAmount, setRecAmount] = useState("");
  const [recFreq, setRecFreq] = useState<"daily" | "weekly" | "monthly">("weekly");
  const [recDaysOfWeek, setRecDaysOfWeek] = useState<number[]>([]);
  const [recDayOfMonth, setRecDayOfMonth] = useState<number>(1);
  const [recAccountId, setRecAccountId] = useState("");
  const [recActivo, setRecActivo] = useState(true);

  // Form states - Accounts
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [editAccountId, setEditAccountId] = useState<string | null>(null);
  const [accName, setAccName] = useState("");
  const [accKind, setAccKind] = useState<"mesada" | "salario" | "otro">("mesada");
  const [accAmount, setAccAmount] = useState("");
  const [accFreq, setAccFreq] = useState<"daily" | "weekly" | "monthly" | "once">("monthly");
  const [accActivo, setAccActivo] = useState(true);

  // Retroactive Log Editing states
  const [selectedRecurrentForLogs, setSelectedRecurrentForLogs] = useState<RecurrentMovement | null>(null);
  const [logDate, setLogDate] = useState(new Date().toISOString().split("T")[0]);
  const [logStatus, setLogStatus] = useState<"expected" | "received" | "missed">("received");
  const [logAmount, setLogAmount] = useState("");
  const [logNote, setLogNote] = useState("");

  const loadData = () => {
    setAccounts(getAccounts(userId));
    setRecurrents(getRecurrentMovements(userId));
    setMesadaLogs(getMesadaLogs(userId));
  };

  useEffect(() => {
    loadData();
    const unsubscribe = subscribeToSyncChanges(loadData);
    const interval = setInterval(loadData, 2000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [userId]);

  // Recurrent Submit Handler (Create/Edit)
  const handleRecurrentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName.trim() || !recAmount) return;

    const parsedAmount = parseFloat(recAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    const oldRecurrent = editRecurrentId ? recurrents.find((r) => r.id === editRecurrentId) : null;
    const oldMonto = oldRecurrent ? oldRecurrent.monto : null;
    const oldNombre = oldRecurrent ? oldRecurrent.nombre : null;

    const movement: RecurrentMovement = {
      id: editRecurrentId || generateUUID("rec"),
      user_id: userId,
      account_id: recAccountId || null,
      nombre: recName.trim(),
      monto: parsedAmount,
      frequency: recFreq,
      days_of_week: recFreq === "weekly" ? recDaysOfWeek : [],
      day_of_month: recFreq === "monthly" ? recDayOfMonth : 1,
      activo: recActivo,
      created_at: editRecurrentId
        ? recurrents.find((r) => r.id === editRecurrentId)?.created_at || new Date().toISOString()
        : new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    saveRecurrentMovementLocal(movement);

    // Sync associated mesada logs and transactions if edited
    if (editRecurrentId) {
      // 1. Sync recurrent logs
      const logs = getMesadaLogs(userId);
      logs.forEach((log) => {
        if (!log.deleted && log.recurrent_id === editRecurrentId) {
          let logNeedsUpdate = false;
          let newLogMonto = log.monto;

          if (log.status === "received" && oldMonto !== null && log.monto === oldMonto) {
            newLogMonto = parsedAmount;
            logNeedsUpdate = true;
          }

          if (logNeedsUpdate) {
            const updatedLog: MesadaLog = {
              ...log,
              monto: newLogMonto,
              updated_at: new Date().toISOString()
            };
            saveMesadaLogLocal(updatedLog);
          }
        }
      });

      // 2. Sync auto-created transactions for this recurrent rule
      const txs = getTransactions(userId);
      txs.forEach((tx) => {
        if (!tx.deleted && tx.tipo === "income" && tx.metadata && tx.metadata.recurrent_id === editRecurrentId) {
          let txNeedsUpdate = false;
          let newTxMonto = tx.monto;
          let newTxNota = tx.nota;

          if (oldMonto !== null && oldMonto !== parsedAmount && tx.monto === oldMonto) {
            newTxMonto = parsedAmount;
            txNeedsUpdate = true;
          }

          const defaultOldNota = oldNombre ? `Cobro mesada: ${oldNombre}` : "";
          if (oldNombre && oldNombre !== recName.trim() && (tx.nota === defaultOldNota || tx.nota.startsWith("Cobro mesada:"))) {
            const suffixIndex = tx.nota.indexOf("(");
            const suffix = suffixIndex !== -1 ? " " + tx.nota.slice(suffixIndex) : "";
            newTxNota = `Cobro mesada: ${recName.trim()}${suffix}`;
            txNeedsUpdate = true;
          }

          if (txNeedsUpdate) {
            const updatedTx: Transaction = {
              ...tx,
              monto: newTxMonto,
              nota: newTxNota,
              updated_at: new Date().toISOString()
            };
            saveTransactionLocal(updatedTx);
          }
        }
      });
    }

    loadData();

    // Reset Form
    setShowRecurrentForm(false);
    setEditRecurrentId(null);
    setRecName("");
    setRecAmount("");
    setRecFreq("weekly");
    setRecDaysOfWeek([]);
    setRecDayOfMonth(1);
    setRecAccountId("");
    setRecActivo(true);
  };

  // Delete recurrent handler
  const handleDeleteRecurrent = (id: string, bypassConfirm: boolean = false) => {
    if (bypassConfirm || confirm("¿Estás seguro de eliminar esta regla de mesada? El historial no se perderá pero ya no se trackeará en el calendario.")) {
      deleteRecurrentMovementLocal(id, userId);
      loadData();
      if (selectedRecurrentForLogs?.id === id) {
        setSelectedRecurrentForLogs(null);
      }
    }
  };

  // Start edit recurrent
  const startEditRecurrent = (rec: RecurrentMovement) => {
    setEditRecurrentId(rec.id);
    setRecName(rec.nombre);
    setRecAmount(rec.monto.toString());
    setRecFreq(rec.frequency);
    setRecDaysOfWeek(rec.days_of_week);
    setRecDayOfMonth(rec.day_of_month);
    setRecAccountId(rec.account_id || "");
    setRecActivo(rec.activo);
    setShowRecurrentForm(true);
  };

  // Account Submit Handler (Create/Edit)
  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim() || !accAmount) return;

    const parsedAmount = parseFloat(accAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    const oldAccount = editAccountId ? accounts.find((a) => a.id === editAccountId) : null;
    const oldMonto = oldAccount ? oldAccount.monto : null;
    const oldNombre = oldAccount ? oldAccount.nombre : null;

    const accountObj: Account = {
      id: editAccountId || generateUUID("acc"),
      user_id: userId,
      nombre: accName.trim(),
      kind: accKind,
      monto: parsedAmount,
      frequency: accFreq,
      activo: accActivo,
      created_at: editAccountId
        ? accounts.find((a) => a.id === editAccountId)?.created_at || new Date().toISOString()
        : new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    saveAccountLocal(accountObj);

    // Sync Account edits with automatic collection transactions in current period
    if (editAccountId) {
      const txs = getTransactions(userId);
      txs.forEach((tx) => {
        if (!tx.deleted && tx.account_id === editAccountId && tx.tipo === "income") {
          let needsUpdate = false;
          let newTxMonto = tx.monto;
          let newTxNota = tx.nota;

          const isAutoCollection = tx.metadata && (tx.metadata.auto_account || tx.metadata.account_id === editAccountId);
          const matchesOldMonto = oldMonto !== null && tx.monto === oldMonto;

          if (isAutoCollection || (!tx.category_id && matchesOldMonto)) {
            if (oldMonto !== null && oldMonto !== parsedAmount) {
              newTxMonto = parsedAmount;
              needsUpdate = true;
            }
          }

          const defaultOldNota = oldNombre ? `Cobro fuente de capital: ${oldNombre}` : "";
          if (oldNombre && oldNombre !== accName.trim() && (tx.nota === defaultOldNota || tx.nota.startsWith("Cobro fuente de capital:"))) {
            newTxNota = `Cobro fuente de capital: ${accName.trim()}`;
            needsUpdate = true;
          }

          if (needsUpdate) {
            const updatedTx: Transaction = {
              ...tx,
              monto: newTxMonto,
              nota: newTxNota,
              updated_at: new Date().toISOString()
            };
            saveTransactionLocal(updatedTx);
          }
        }
      });
    }

    loadData();

    // Reset Form
    setShowAccountForm(false);
    setEditAccountId(null);
    setAccName("");
    setAccKind("mesada");
    setAccAmount("");
    setAccFreq("monthly");
    setAccActivo(true);
  };

  // Delete Account helper
  const handleDeleteAccount = (id: string, bypassConfirm: boolean = false) => {
    if (bypassConfirm || confirm("¿Estás seguro de desactivar/eliminar esta fuente de capital?")) {
      deleteAccountLocal(id, userId);
      loadData();
    }
  };

  // Start edit account
  const startEditAccount = (acc: Account) => {
    setEditAccountId(acc.id);
    setAccName(acc.nombre);
    setAccKind(acc.kind);
    setAccAmount(acc.monto.toString());
    setAccFreq(acc.frequency);
    setAccActivo(acc.activo);
    setShowAccountForm(true);
  };

  // Create or Update custom log retroactively
  const handleCreateOrUpdateLog = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecurrentForLogs || !logDate) return;

    const parsedAmount = logAmount ? parseFloat(logAmount) : 0;
    const existingLog = mesadaLogs.find(
      (l) => l.recurrent_id === selectedRecurrentForLogs.id && l.date === logDate
    );

    const txs = getTransactions(userId);
    const existingAutoTx = txs.find((t) => 
      t.tipo === "income" && 
      t.metadata && 
      t.metadata.recurrent_id === selectedRecurrentForLogs.id && 
      t.metadata.date === logDate
    );

    const newLog: MesadaLog = {
      id: existingLog ? existingLog.id : generateUUID("ml"),
      recurrent_id: selectedRecurrentForLogs.id,
      user_id: userId,
      date: logDate,
      status: logStatus,
      monto: logStatus === "received" ? (parsedAmount || selectedRecurrentForLogs.monto) : 0,
      nota: logNote.trim() || undefined,
      created_at: existingLog ? existingLog.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    saveMesadaLogLocal(newLog);

    if (logStatus === "received") {
      const finalMonto = parsedAmount || selectedRecurrentForLogs.monto;
      if (existingAutoTx) {
        // Actualizar transacción existente
        const updatedTx: Transaction = {
          ...existingAutoTx,
          monto: finalMonto,
          occurred_at: new Date(logDate + "T12:00:00Z").toISOString(),
          nota: logNote.trim() ? `Cobro mesada: ${selectedRecurrentForLogs.nombre} (${logNote.trim()})` : `Cobro mesada: ${selectedRecurrentForLogs.nombre}`,
          updated_at: new Date().toISOString()
        };
        saveTransactionLocal(updatedTx);
      } else {
        // Crear nueva transacción
        const autoTx: Transaction = {
          id: generateUUID("tx"),
          user_id: userId,
          category_id: null,
          account_id: selectedRecurrentForLogs.account_id || null,
          tipo: "income",
          monto: finalMonto,
          moneda: "BOB",
          occurred_at: new Date(logDate + "T12:00:00Z").toISOString(),
          nota: logNote.trim() ? `Cobro mesada: ${selectedRecurrentForLogs.nombre} (${logNote.trim()})` : `Cobro mesada: ${selectedRecurrentForLogs.nombre}`,
          metadata: {
            recurrent_id: selectedRecurrentForLogs.id,
            date: logDate
          },
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        saveTransactionLocal(autoTx);
      }
    } else {
      // Si el estado no es recibido, borramos la transacción de recibido si existía
      if (existingAutoTx) {
        deleteTransactionLocal(existingAutoTx.id, userId);
      }
    }

    loadData();

    // Reset log states
    setLogAmount("");
    setLogNote("");
    setLogStatus("received");
    setSelectedRecurrentForLogs(null);
  };

  const handleDeleteLog = (logId: string, bypassConfirm: boolean = false) => {
    const logObj = mesadaLogs.find(l => l.id === logId);
    if (!logObj) return;

    if (bypassConfirm || confirm("¿Estás seguro de borrar este registro del historial?")) {
      const updated = {
        ...logObj,
        deleted: true,
        updated_at: new Date().toISOString()
      };
      saveMesadaLogLocal(updated);

      // Borrar transacción automática
      const txs = getTransactions(userId);
      const autoTx = txs.find((t) => 
        t.tipo === "income" && 
        t.metadata && 
        t.metadata.recurrent_id === logObj.recurrent_id && 
        t.metadata.date === logObj.date
      );
      if (autoTx) {
        deleteTransactionLocal(autoTx.id, userId);
      }

      loadData();
    }
  };

  const handleDayOfWeekToggle = (dayVal: number) => {
    if (recDaysOfWeek.includes(dayVal)) {
      setRecDaysOfWeek(recDaysOfWeek.filter((d) => d !== dayVal));
    } else {
      setRecDaysOfWeek([...recDaysOfWeek, dayVal]);
    }
  };

  return {
    activeTab,
    setActiveTab,
    accounts,
    recurrents,
    mesadaLogs,
    showRecurrentForm,
    setShowRecurrentForm,
    editRecurrentId,
    setEditRecurrentId,
    recName,
    setRecName,
    recAmount,
    setRecAmount,
    recFreq,
    setRecFreq,
    recDaysOfWeek,
    setRecDaysOfWeek,
    recDayOfMonth,
    setRecDayOfMonth,
    recAccountId,
    setRecAccountId,
    recActivo,
    setRecActivo,
    showAccountForm,
    setShowAccountForm,
    editAccountId,
    setEditAccountId,
    accName,
    setAccName,
    accKind,
    setAccKind,
    accAmount,
    setAccAmount,
    accFreq,
    setAccFreq,
    accActivo,
    setAccActivo,
    selectedRecurrentForLogs,
    setSelectedRecurrentForLogs,
    logDate,
    setLogDate,
    logStatus,
    setLogStatus,
    logAmount,
    setLogAmount,
    logNote,
    setLogNote,
    loadData,
    handleRecurrentSubmit,
    handleDeleteRecurrent,
    startEditRecurrent,
    handleAccountSubmit,
    handleDeleteAccount,
    startEditAccount,
    handleCreateOrUpdateLog,
    handleDeleteLog,
    handleDayOfWeekToggle
  };
}
