import React, { useState, useEffect } from "react";
import {
  getCategories,
  saveCategoryLocal,
  deleteCategoryLocal,
  getTransactions,
  getAccounts,
  saveTransactionLocal,
  deleteTransactionLocal,
  generateUUID,
  subscribeToSyncChanges
} from "../db.ts";
import { Category, Transaction, Account } from "../types.ts";

export interface UseCategoriesProps {
  userId: string;
}

export function useCategories({ userId }: UseCategoriesProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);

  // Form states
  const [showForm, setShowForm] = useState(false);
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("Folder");
  const [color, setColor] = useState("#10b981");
  const [tipo, setTipo] = useState<"variable" | "fija" | "ahorro">("variable");
  const [budget, setBudget] = useState("");
  const [activo, setActivo] = useState(true);
  const [formGastos, setFormGastos] = useState<string[]>([]);
  const [newSubGasto, setNewSubGasto] = useState("");

  // Interactive popup detail view & delete states
  const [activeDetailCatId, setActiveDetailCatId] = useState<string | null>(null);
  const [deleteCatId, setDeleteCatId] = useState<string | null>(null);

  // Form inputs inside the detail modal
  const [quickAmount, setQuickAmount] = useState("");
  const [quickDate, setQuickDate] = useState(new Date().toISOString().split("T")[0]);
  const [quickSubGasto, setQuickSubGasto] = useState("");
  const [quickNota, setQuickNota] = useState("");
  const [quickAccountId, setQuickAccountId] = useState("");
  const [selectedDetailTab, setSelectedDetailTab] = useState<"add" | "history">("history");

  // Error validation states
  const [validationError, setValidationError] = useState<string | null>(null);

  const loadData = () => {
    setCategories(getCategories(userId));
    setTransactions(getTransactions(userId));
    setAccounts(getAccounts(userId));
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

  const handleAddSubGasto = () => {
    if (newSubGasto.trim()) {
      if (formGastos.some(g => g.toLowerCase() === newSubGasto.trim().toLowerCase())) {
        return;
      }
      setFormGastos([...formGastos, newSubGasto.trim()]);
      setNewSubGasto("");
    }
  };

  const handleRemoveSubGasto = (index: number) => {
    setFormGastos(formGastos.filter((_, idx) => idx !== index));
  };

  // Form Submit Handler
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    // Online validations
    if (!name.trim()) {
      setValidationError("El nombre de la categoría es requerido.");
      return;
    }

    const parsedBudget = budget ? parseFloat(budget) : undefined;
    if (parsedBudget !== undefined && (isNaN(parsedBudget) || parsedBudget <= 0)) {
      setValidationError("El presupuesto opcional debe ser mayor a 0.");
      return;
    }

    const item: Category = {
      id: editCategoryId || generateUUID("cat"),
      user_id: userId,
      nombre: name.trim(),
      icono: icon || "Folder",
      color,
      tipo,
      presupuesto: parsedBudget || null,
      activo,
      gastos: formGastos.filter((g) => g.trim().length > 0),
      created_at: editCategoryId
        ? categories.find((c) => c.id === editCategoryId)?.created_at || new Date().toISOString()
        : new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    saveCategoryLocal(item);
    loadData();

    // Reset Form states
    setShowForm(false);
    setEditCategoryId(null);
    setName("");
    setIcon("Folder");
    setColor("#10b981");
    setTipo("variable");
    setBudget("");
    setActivo(true);
    setFormGastos([]);
    setNewSubGasto("");
  };

  // Start Category Editing
  const startEditCategory = (cat: Category) => {
    setValidationError(null);
    setEditCategoryId(cat.id);
    setName(cat.nombre);
    setIcon(cat.icono);
    setColor(cat.color);
    setTipo(cat.tipo);
    setBudget(cat.presupuesto ? cat.presupuesto.toString() : "");
    setActivo(cat.activo);
    setFormGastos(cat.gastos || []);
    setNewSubGasto("");
    setShowForm(true);
  };

  // Delete Category (Confirm Dialog)
  const handleDeleteCategory = (catIdVal: string) => {
    setDeleteCatId(catIdVal);
  };

  // Handle direct expense registered with custom sub-gasto from Category popup list
  const handleQuickAddExpenseWithSubGasto = (e: React.FormEvent, catIdVal: string) => {
    e.preventDefault();
    const parsedAmount = parseFloat(quickAmount);
    if (isNaN(parsedAmount) || parsedAmount <= 0) {
      alert("Por favor introduce un monto válido mayor a 0.");
      return;
    }

    const selectedCat = categories.find((c) => c.id === catIdVal);
    const newTxObj: Transaction = {
      id: generateUUID("tx"),
      user_id: userId,
      category_id: catIdVal,
      account_id: quickAccountId || null,
      tipo: "expense",
      monto: parsedAmount,
      moneda: "BOB",
      occurred_at: new Date(quickDate + "T12:00:00Z").toISOString(),
      nota: quickNota.trim() || undefined,
      gasto_item: quickSubGasto || undefined,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    };

    saveTransactionLocal(newTxObj);
    loadData();

    // Reset inputs
    setQuickAmount("");
    setQuickNota("");
    setQuickSubGasto("");
    setSelectedDetailTab("history"); // Auto flip tab to view lists
  };

  // Delete a transaction from the detail view
  const handleRemoveTxAndRefresh = (txId: string, bypassConfirm: boolean = false) => {
    if (bypassConfirm || confirm("¿Estás seguro de eliminar este gasto? El saldo y presupuestos se recalculan al instante.")) {
      deleteTransactionLocal(txId, userId);
      loadData();
    }
  };

  const handleDisableCategory = (cat: Category) => {
    const updatedCat = { ...cat, activo: false, updated_at: new Date().toISOString() };
    saveCategoryLocal(updatedCat);
    setDeleteCatId(null);
    loadData();
  };

  const handleDeleteCategoryAndKeepExpenses = (cat: Category) => {
    deleteCategoryLocal(cat.id, userId);
    const catTx = transactions.filter(t => t.category_id === cat.id);
    catTx.forEach(t => {
      const updatedTx = { ...t, category_id: null, updated_at: new Date().toISOString() };
      saveTransactionLocal(updatedTx, true);
    });
    setDeleteCatId(null);
    loadData();
  };

  const handleDeleteCategoryAndAllExpenses = (cat: Category) => {
    deleteCategoryLocal(cat.id, userId);
    const catTx = transactions.filter(t => t.category_id === cat.id);
    catTx.forEach(t => {
      deleteTransactionLocal(t.id, userId);
    });
    setDeleteCatId(null);
    if (activeDetailCatId === cat.id) {
      setActiveDetailCatId(null);
    }
    loadData();
  };

  return {
    categories,
    transactions,
    accounts,
    showForm,
    setShowForm,
    editCategoryId,
    setEditCategoryId,
    name,
    setName,
    icon,
    setIcon,
    color,
    setColor,
    tipo,
    setTipo,
    budget,
    setBudget,
    activo,
    setActivo,
    formGastos,
    setFormGastos,
    newSubGasto,
    setNewSubGasto,
    activeDetailCatId,
    setActiveDetailCatId,
    deleteCatId,
    setDeleteCatId,
    quickAmount,
    setQuickAmount,
    quickDate,
    setQuickDate,
    quickSubGasto,
    setQuickSubGasto,
    quickNota,
    setQuickNota,
    quickAccountId,
    setQuickAccountId,
    selectedDetailTab,
    setSelectedDetailTab,
    validationError,
    setValidationError,
    loadData,
    handleAddSubGasto,
    handleRemoveSubGasto,
    handleSubmit,
    startEditCategory,
    handleDeleteCategory,
    handleQuickAddExpenseWithSubGasto,
    handleRemoveTxAndRefresh,
    handleDisableCategory,
    handleDeleteCategoryAndAllExpenses,
    handleDeleteCategoryAndKeepExpenses
  };
}
