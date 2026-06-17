import React, { useState, useEffect } from "react";
import {
  getTransactions,
  getAccounts,
  getCategories,
  getRecurrentMovements,
  getMesadaLogs,
  saveTransactionLocal,
  deleteTransactionLocal,
  saveMesadaLogLocal,
  generateUUID,
  calculateMonthlyEquivalent,
  getDaysInCurrentMonth,
  subscribeToSyncChanges
} from "../db.ts";
import { Transaction, Category, Account, RecurrentMovement, MesadaLog } from "../types.ts";
import { getAccountCollectionTxForCurrentPeriod } from "../utils/periodHelpers.ts";

export interface UseDashboardProps {
  userId: string;
}

export function useDashboard({ userId }: UseDashboardProps) {
  // Database states
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recurrents, setRecurrents] = useState<RecurrentMovement[]>([]);
  const [mesadaLogs, setMesadaLogs] = useState<MesadaLog[]>([]);

  // Local actions states
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [catId, setCatId] = useState("");
  const [accId, setAccId] = useState("");
  const [note, setNote] = useState("");
  const [gastoItem, setGastoItem] = useState("");
  const [dateStr, setDateStr] = useState(new Date().toISOString().split("T")[0]);

  // Load database content
  const loadData = () => {
    setTransactions(getTransactions(userId));
    setAccounts(getAccounts(userId));
    setCategories(getCategories(userId));
    setRecurrents(getRecurrentMovements(userId).filter((r) => r.activo));
    setMesadaLogs(getMesadaLogs(userId));
  };

  useEffect(() => {
    loadData();
    // Subscribirse a eventos para refrescar datos cuando haya cambios reactivos
    const unsubscribe = subscribeToSyncChanges(loadData);
    const interval = setInterval(loadData, 2000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [userId]);

  // Intelligent Automatic Default: auto-select the first active account if no account is selected
  useEffect(() => {
    if (!accId && accounts.length > 0) {
      const activeAccount = accounts.find(a => a.activo) || accounts[0];
      if (activeAccount) {
        setAccId(activeAccount.id);
      }
    }
  }, [accounts, accId]);

  // Calculations
  const totalIncome = transactions
    .filter((t) => t.tipo === "income")
    .reduce((sum, t) => sum + Number(t.monto || 0), 0);

  const totalExpense = transactions
    .filter((t) => t.tipo === "expense")
    .reduce((sum, t) => sum + Number(t.monto || 0), 0);

  const currentBalance = totalIncome - totalExpense;

  // Sum of accounts monthly equivalents
  const accountsMonthlyEquivalent = accounts
    .filter((a) => a.activo)
    .reduce((sum, a) => {
      // Find recurrent occurrences if weekly
      const matchingRecurrent = recurrents.find((r) => r.account_id === a.id);
      const daysCount = matchingRecurrent ? matchingRecurrent.days_of_week.length : 0;
      return sum + calculateMonthlyEquivalent(a.frequency, a.monto, daysCount);
    }, 0);

  // Sum of categories budgets = projected expenses
  const projectedExpenses = categories
    .filter((c) => c.activo && c.presupuesto)
    .reduce((sum, c) => sum + Number(c.presupuesto || 0), 0);

  // Gastos Fijos vs Variables
  const fixedSpent = transactions
    .filter((t) => t.tipo === "expense" && categories.find((c) => c.id === t.category_id)?.tipo === "fija")
    .reduce((sum, t) => sum + Number(t.monto || 0), 0);

  const variableSpent = transactions
    .filter((t) => t.tipo === "expense" && categories.find((c) => c.id === t.category_id)?.tipo === "variable")
    .reduce((sum, t) => sum + Number(t.monto || 0), 0);

  const totalIncomeValue = totalIncome || 1;
  const spentPercentage = Math.min(100, Math.round((totalExpense / totalIncomeValue) * 100));

  // Quick transaction handler
  const handleAddTransaction = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) return;

    const newTx: Transaction = {
      id: generateUUID("tx"),
      user_id: userId,
      category_id: catId || null,
      account_id: accId || null,
      tipo: type,
      monto: parsedAmount,
      moneda: "BOB",
      occurred_at: new Date(dateStr + "T12:00:00Z").toISOString(),
      nota: note.trim() || undefined,
      gasto_item: (type === "expense" && catId && gastoItem) ? gastoItem : undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    saveTransactionLocal(newTx);
    loadData();

    // Reset inputs
    setAmount("");
    setNote("");
    setCatId("");
    setGastoItem("");
    setShowQuickAdd(false);
  };

  // Quick Action for tracking: toggling today's log status
  const toggleTodayStatus = (recurrent: RecurrentMovement, targetStatus: "received" | "missed") => {
    const todayStr = new Date().toISOString().split("T")[0];
    const existingLog = mesadaLogs.find(
      (l) => l.recurrent_id === recurrent.id && l.date === todayStr
    );

    // Buscar si ya existe una transacción automática para este día y esta mesada
    const txs = getTransactions(userId);
    const existingAutoTx = txs.find((t) => 
      t.tipo === "income" && 
      t.metadata && 
      t.metadata.recurrent_id === recurrent.id && 
      t.metadata.date === todayStr
    );

    if (existingLog && existingLog.status === targetStatus) {
      // Si ya tiene ese estado, al pulsar se resetea (elimina)
      const deletedLog = {
        ...existingLog,
        deleted: true,
        updated_at: new Date().toISOString()
      };
      saveMesadaLogLocal(deletedLog);

      // Eliminar la transacción automática si existe
      if (existingAutoTx) {
        deleteTransactionLocal(existingAutoTx.id, userId);
      }
    } else {
      // Crear o actualizar log
      const newLog: MesadaLog = {
        id: existingLog ? existingLog.id : generateUUID("ml"),
        recurrent_id: recurrent.id,
        user_id: userId,
        date: todayStr,
        status: targetStatus,
        monto: targetStatus === "received" ? recurrent.monto : 0,
        nota: todayStr === new Date().toISOString().split("T")[0] ? "Marcado rápido desde Inicio" : "",
        created_at: existingLog ? existingLog.created_at : new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      saveMesadaLogLocal(newLog);

      if (targetStatus === "received") {
        // Enlazar o guardar transacción de ingresos si aún no existe
        if (!existingAutoTx) {
          const autoTx: Transaction = {
            id: generateUUID("tx"),
            user_id: userId,
            category_id: null,
            account_id: recurrent.account_id || null,
            tipo: "income",
            monto: recurrent.monto,
            moneda: "BOB",
            occurred_at: new Date().toISOString(),
            nota: `Cobro mesada: ${recurrent.nombre}`,
            metadata: {
              recurrent_id: recurrent.id,
              date: todayStr
            },
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };
          saveTransactionLocal(autoTx);
        }
      } else {
        // Si el nuevo estado es omitido ("missed"), y existiera una transacción previa de recibido, la eliminamos
        if (existingAutoTx) {
          deleteTransactionLocal(existingAutoTx.id, userId);
        }
      }
    }
    loadData();
  };

  // Register or toggle a capital source as received in the current month
  const toggleAccountCollection = (account: Account) => {
    // Check if an income transaction for this specific account already exists in the current frequency period
    const existingTx = getAccountCollectionTxForCurrentPeriod(account, transactions);

    if (existingTx) {
      deleteTransactionLocal(existingTx.id, userId);
    } else {
      const newTx: Transaction = {
        id: generateUUID("tx"),
        user_id: userId,
        category_id: null,
        account_id: account.id,
        tipo: "income",
        monto: account.monto,
        moneda: "BOB",
        occurred_at: new Date().toISOString(),
        nota: `Cobro fuente de capital: ${account.nombre}`,
        metadata: {
          auto_account: true,
          account_id: account.id
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      saveTransactionLocal(newTx);
    }
    loadData();
  };

  // Helper to generate expected days for recurrent rules
  const getExpectedDaysForMonth = (recurrent: RecurrentMovement) => {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    const totalDays = getDaysInCurrentMonth();
    const expectedDates: string[] = [];

    const creationDate = new Date(recurrent.created_at);

    for (let day = 1; day <= totalDays; day++) {
      const date = new Date(year, month, day);
      if (date < creationDate) continue; // No contar esperados antes de su fecha de creación

      if (recurrent.frequency === "daily") {
        expectedDates.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
      } else if (recurrent.frequency === "weekly") {
        const dayOfWeek = date.getDay(); // 0-6 (domingo a sábado)
        if (recurrent.days_of_week.includes(dayOfWeek)) {
          expectedDates.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
        }
      } else if (recurrent.frequency === "monthly") {
        // En base al día del mes (1..31 o especial como 32)
        if (recurrent.day_of_month === day) {
          expectedDates.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
        } else if (recurrent.day_of_month === 32 && day === totalDays) {
          // Último día del mes
          expectedDates.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`);
        }
      }
    }
    return expectedDates;
  };

  const getSpanishDateString = () => {
    const d = new Date();
    const days = ["DOMINGO", "LUNES", "MARTES", "MIERCOLES", "JUEVES", "VIERNES", "SABADO"];
    const months = ["ENERO", "FEBRERO", "MARZO", "ABRIL", "MAYO", "JUNIO", "JULIO", "AGOSTO", "SEPTIEMBRE", "OCTUBRE", "NOVIEMBRE", "DICIEMBRE"];
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const handlePayFixedCategory = (c: Category, montoRestante: number) => {
    const newTx: Transaction = {
      id: generateUUID("tx"),
      user_id: userId,
      category_id: c.id,
      account_id: null,
      tipo: "expense",
      monto: montoRestante,
      moneda: "BOB",
      occurred_at: new Date().toISOString(),
      nota: `Pago: ${c.nombre}`,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };
    saveTransactionLocal(newTx);
    loadData();
  };

  return {
    transactions,
    accounts,
    categories,
    recurrents,
    mesadaLogs,
    showQuickAdd,
    setShowQuickAdd,
    amount,
    setAmount,
    type,
    setType,
    catId,
    setCatId,
    accId,
    setAccId,
    note,
    setNote,
    gastoItem,
    setGastoItem,
    dateStr,
    setDateStr,
    loadData,
    totalIncome,
    totalExpense,
    currentBalance,
    accountsMonthlyEquivalent,
    projectedExpenses,
    fixedSpent,
    variableSpent,
    spentPercentage,
    handleAddTransaction,
    toggleTodayStatus,
    toggleAccountCollection,
    getExpectedDaysForMonth,
    getSpanishDateString,
    handlePayFixedCategory
  };
}
