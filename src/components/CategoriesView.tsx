/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  Tag,
  Plus,
  Trash2,
  Edit2,
  X,
  AlertTriangle,
  Utensils,
  Home,
  Car,
  Sparkles,
  Heart,
  ShoppingBag,
  BookOpen,
  Gamepad2,
  Folder,
  HelpCircle,
  TrendingDown,
  Calendar,
  Coins,
  Check
} from "lucide-react";
import { useCategories } from "../hooks/useCategories.ts";
import { Category, Transaction, Account } from "../types.ts";
import { saveCategoryLocal } from "../db.ts";

const AVAILABLE_ICONS = [
  { name: "Utensils", component: Utensils },
  { name: "Home", component: Home },
  { name: "Car", component: Car },
  { name: "Sparkles", component: Sparkles },
  { name: "Heart", component: Heart },
  { name: "ShoppingBag", component: ShoppingBag },
  { name: "BookOpen", component: BookOpen },
  { name: "Gamepad2", component: Gamepad2 },
  { name: "Folder", component: Folder },
  { name: "HelpCircle", component: HelpCircle }
];

const AVAILABLE_COLORS = [
  "#10b981", // Emerald
  "#3b82f6", // Blue
  "#f59e0b", // Amber
  "#6366f1", // Indigo
  "#ec4899", // Pink
  "#06b6d4", // Cyan
  "#ef4444", // Red
  "#8b5cf6", // Purple
  "#14b8a6", // Teal
  "#6b7280"  // Gray
];

// Helper to resolve icon component dynamically
export function renderCategoryIcon(iconName: string, className: string = "w-4 h-4") {
  const match = AVAILABLE_ICONS.find((x) => x.name === iconName);
  if (match) {
    const IconComponent = match.component;
    return <IconComponent className={className} />;
  }
  return <Tag className={className} />;
}

interface CategoriesViewProps {
  userId: string;
}

export default function CategoriesView({ userId }: CategoriesViewProps) {
  const {
    categories,
    transactions,
    accounts,
    showForm,
    setShowForm,
    loadData,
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
    handleAddSubGasto,
    handleRemoveSubGasto,
    handleSubmit,
    startEditCategory,
    handleDeleteCategory,
    handleQuickAddExpenseWithSubGasto,
    handleRemoveTxAndRefresh,
    handleDisableCategory,
    handleDeleteCategoryAndKeepExpenses,
    handleDeleteCategoryAndAllExpenses
  } = useCategories({ userId });

  // Custom visual confirm states to avoid window.confirm
  const [confirmOption3, setConfirmOption3] = useState(false);
  const [confirmDeleteTxId, setConfirmDeleteTxId] = useState<string | null>(null);

  const handleAddQuickTransaction = (e: React.FormEvent, cat: Category) => {
    handleQuickAddExpenseWithSubGasto(e, cat.id);
  };

  // Progress metrics calculation
  const getCategorySpendingThisMonth = (catId: string) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    return transactions
      .filter((t) => {
        if (t.category_id !== catId || t.tipo !== "expense") return false;
        const txDate = new Date(t.occurred_at);
        return txDate.getFullYear() === currentYear && txDate.getMonth() === currentMonth;
      })
      .reduce((sum, t) => sum + Number(t.monto || 0), 0);
  };

  return (
    <div className="space-y-6 pb-24">
      
      {/* Header and discrete button */}
      <div className="flex justify-between items-center bg-transparent">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-white font-sans">Categorías</h2>
          <p className="text-xs text-zinc-400">Presupuestos mensuales de gasto fijo y variable</p>
        </div>
        <button
          onClick={() => {
            setEditCategoryId(null);
            setShowForm(!showForm);
            setValidationError(null);
          }}
          className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Nueva Categoría</span>
        </button>
      </div>

      {/* Category Editor / Creator Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 space-y-4 shadow-2xl animate-fadeIn relative overflow-hidden"
        >
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>

          <div className="flex justify-between items-center border-b border-zinc-805 pb-3">
            <h3 className="text-xs font-bold text-zinc-100 uppercase tracking-widest">
              {editCategoryId ? "Editar Categoría" : "Crear Nueva Categoría"}
            </h3>
            <button
              type="button"
              className="text-zinc-500 hover:text-zinc-300 text-xs font-bold transition-colors cursor-pointer"
              onClick={() => setShowForm(false)}
            >
              Cancelar
            </button>
          </div>

          {/* Validation Err alert */}
          {validationError && (
            <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 p-3.5 rounded-xl text-xs text-rose-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{validationError}</span>
            </div>
          )}

          {/* Live visual preview card */}
          <div className="bg-zinc-950 border border-zinc-850 p-5 rounded-2xl flex items-center justify-between shadow-[inset_0_2px_4px_rgba(0,0,0,0.1)]">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-extrabold shadow-md"
                style={{ backgroundColor: color }}
              >
                {renderCategoryIcon(icon, "w-5 h-5")}
              </div>
              <div>
                <p className="text-xs font-extrabold text-zinc-100">{name || "Nueva Categoría"}</p>
                <p className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
                  Tipo: {tipo === "variable" ? "Variable" : tipo === "fija" ? "Fija" : "Ahorro"}
                </p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[9px] text-zinc-500 uppercase font-bold tracking-wider">
                {tipo === "ahorro" ? "Meta de Ahorro" : "Límite Proyectado"}
              </p>
              <p className="text-xs font-extrabold text-emerald-400">
                {budget ? `${parseFloat(budget).toFixed(2)} BOB` : "Sin Límite"}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Nombre Categoría *</label>
              <input
                type="text"
                required
                placeholder="Ej. Alimentación"
                className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-xs transition-colors"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
                {tipo === "ahorro" ? "Meta de Ahorro BOB (Opcional)" : "Presupuesto BOB (Opcional)"}
              </label>
              <input
                type="number"
                step="any"
                placeholder={tipo === "ahorro" ? "Ej. 2000" : "Ej. 650"}
                className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-xs transition-colors"
                value={budget}
                onChange={(e) => setBudget(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Tipo de categoría</label>
              <select
                className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-600 transition-colors"
                value={tipo}
                onChange={(e) => setTipo(e.target.value as "variable" | "fija" | "ahorro")}
              >
                <option value="variable">Gasto Variable</option>
                <option value="fija">Gasto Fijo (Vivienda, agua, internet etc.)</option>
                <option value="ahorro">Ahorro y Metas de Ahorro (Progreso hacia meta)</option>
              </select>
            </div>

            <div className="flex items-center gap-2.5 mt-6.5 select-none text-xs">
              <input
                type="checkbox"
                id="catActivo"
                className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 shrink-0"
                checked={activo}
                onChange={(e) => setActivo(e.target.checked)}
              />
              <label htmlFor="catActivo" className="text-zinc-300 font-bold tracking-wide">¿Categoría Activa?</label>
            </div>
          </div>

          {/* Color palette options picker */}
          <div className="space-y-2">
            <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Color Identificador:</label>
            <div className="flex flex-wrap gap-2.5">
              {AVAILABLE_COLORS.map((c) => (
                <button
                  type="button"
                  key={c}
                  style={{ backgroundColor: c }}
                  onClick={() => setColor(c)}
                  className={`w-7 h-7 rounded-xl transition-all cursor-pointer border ${
                    color === c ? "border-white scale-110 shadow-lg shadow-white/20" : "border-transparent"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Icon picker */}
          <div className="space-y-2">
            <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Icono representativo:</label>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_ICONS.map((i) => {
                const IconComponent = i.component;
                const isSelected = icon === i.name;
                return (
                  <button
                    type="button"
                    key={i.name}
                    onClick={() => setIcon(i.name)}
                    className={`w-9 h-9 flex items-center justify-center rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? "bg-emerald-500/10 text-emerald-400 border-emerald-500 shadow-md shadow-emerald-500/10"
                        : "bg-zinc-950 text-zinc-400 border-zinc-850 hover:border-zinc-700"
                    }`}
                  >
                    <IconComponent className="w-4.5 h-4.5" />
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs transition-colors cursor-pointer shadow-md"
          >
            {editCategoryId ? "Confirmar Cambios" : "Guardar Categoría"}
          </button>
        </form>
      )}

      {/* Grid of Categories cards with budget monthly progression bar */}
      <div className="grid grid-cols-1 gap-4">
        {categories.map((cat) => {
          const spentThisMonth = getCategorySpendingThisMonth(cat.id);
          const hasBudget = cat.presupuesto !== undefined && cat.presupuesto > 0;
          const budgetVal = cat.presupuesto || 0;
          const percentage = hasBudget ? Math.min((spentThisMonth / budgetVal) * 100, 100) : 0;
          const overspent = hasBudget && spentThisMonth > budgetVal;

          if (editCategoryId === cat.id) {
            return (
              <form
                key={cat.id}
                onSubmit={handleSubmit}
                className="bg-zinc-900 border-2 border-emerald-500/50 rounded-2xl p-5 space-y-4 shadow-2xl relative overflow-hidden animate-fadeIn"
              >
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>

                <div className="flex justify-between items-center border-b border-zinc-800 pb-2">
                  <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-450 animate-pulse"></span>
                    Editar: {cat.nombre}
                  </h4>
                  <button
                    type="button"
                    onClick={() => {
                      setEditCategoryId(null);
                      setValidationError(null);
                    }}
                    className="text-zinc-500 hover:text-zinc-300 text-[10px] font-bold uppercase tracking-wider"
                  >
                    Cancelar
                  </button>
                </div>

                {/* Inline form error validation info */}
                {validationError && (
                  <div className="flex items-center gap-1.5 bg-rose-500/10 border border-rose-500/20 p-2 rounded-xl text-[10px] text-rose-400">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{validationError}</span>
                  </div>
                )}

                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[8px] text-zinc-500 uppercase font-black tracking-wider">Nombre *</label>
                      <input
                        type="text"
                        required
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-emerald-500 transition-colors font-semibold"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="block text-[8px] text-zinc-500 uppercase font-black tracking-wider">
                        {tipo === "ahorro" ? "Meta BOB" : "Límite BOB"}
                      </label>
                      <input
                        type="number"
                        step="any"
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-emerald-500 transition-colors font-semibold"
                        value={budget}
                        placeholder="Opcional"
                        onChange={(e) => setBudget(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="block text-[8px] text-zinc-500 uppercase font-black tracking-wider">Tipo</label>
                      <select
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-white text-xs focus:outline-none focus:border-emerald-500 transition-colors font-semibold"
                        value={tipo}
                        onChange={(e) => setTipo(e.target.value as "variable" | "fija" | "ahorro")}
                      >
                        <option value="variable">Gasto Variable</option>
                        <option value="fija">Gasto Fijo</option>
                        <option value="ahorro">Ahorro</option>
                      </select>
                    </div>

                    <div className="flex items-center gap-2 pt-4 pl-1">
                      <input
                        type="checkbox"
                        id={`inline-catActivo-${cat.id}`}
                        className="rounded bg-zinc-950 border-zinc-800 text-emerald-500 cursor-pointer"
                        checked={activo}
                        onChange={(e) => setActivo(e.target.checked)}
                      />
                      <label htmlFor={`inline-catActivo-${cat.id}`} className="text-zinc-300 text-[10px] font-bold cursor-pointer select-none">¿Activa?</label>
                    </div>
                  </div>

                  {/* Color selector */}
                  <div className="space-y-1.5">
                    <label className="block text-[8px] text-zinc-500 uppercase font-black tracking-wider">Color Identificador:</label>
                    <div className="flex flex-wrap gap-1.5 max-h-16 overflow-y-auto">
                      {AVAILABLE_COLORS.map((c) => (
                        <button
                          type="button"
                          key={c}
                          style={{ backgroundColor: c }}
                          onClick={() => setColor(c)}
                          className={`w-5.5 h-5.5 rounded-lg border transition-all cursor-pointer ${
                            color === c ? "border-white scale-110 shadow-md shadow-white/10" : "border-transparent"
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Icon selector with minimal blocks */}
                  <div className="space-y-1.5">
                    <label className="block text-[8px] text-zinc-500 uppercase font-black tracking-wider">Icono representativo:</label>
                    <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                      {AVAILABLE_ICONS.map((i) => {
                        const IconComp = i.component;
                        return (
                          <button
                            type="button"
                            key={i.name}
                            onClick={() => setIcon(i.name)}
                            className={`w-7 h-7 flex items-center justify-center rounded-lg border cursor-pointer transition-all ${
                              icon === i.name ? "bg-emerald-500/15 text-emerald-400 border-emerald-500" : "bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700"
                            }`}
                          >
                            <IconComp className="w-3.5 h-3.5" />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sub-gastos List and Manager inside editing form: "dentro desu edicion tambien se puede editar los gatos dentro de este por si se tiene que eliminar" */}
                  <div className="space-y-2 pt-2.5 border-t border-zinc-800/60">
                    <label className="block text-[8px] text-zinc-500 uppercase font-black tracking-wider">Detalles de Gasto / Sub-categorías:</label>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder="Agregar (ej. Cine, Luz, Karaoke)"
                        className="flex-1 bg-zinc-950 border border-zinc-800 rounded-lg px-2.5 py-1.5 text-white text-xs focus:outline-none focus:border-emerald-500 font-medium"
                        value={newSubGasto}
                        onChange={(e) => setNewSubGasto(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddSubGasto();
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={handleAddSubGasto}
                        className="px-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 rounded-lg text-xs font-bold border border-zinc-700/30 cursor-pointer"
                      >
                        + Agregar
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto pt-1">
                      {formGastos.map((g, idx) => (
                        <div key={idx} className="flex items-center gap-1 px-2 py-0.5 bg-zinc-950 border border-zinc-800 rounded-md text-[9px] font-bold text-zinc-200">
                          <span>{g}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveSubGasto(idx)}
                            className="text-zinc-500 hover:text-rose-400 font-extrabold focus:outline-none cursor-pointer p-0.5"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                      {formGastos.length === 0 && (
                        <span className="text-[9px] text-zinc-600 font-medium italic">No hay sub-gastos todavía. ¡Escríbelos arriba!</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs transition-colors cursor-pointer shadow-md"
                  >
                    Confirmar Cambios
                  </button>
                </div>
              </form>
            );
          }

          // Otherwise return standard category display card
          return (
            <div
              key={cat.id}
              onClick={(e) => {
                // Prevent detail modal opening if clicking interactive elements inside card
                if (
                  (e.target as HTMLElement).closest("button") ||
                  (e.target as HTMLElement).closest("a") ||
                  (e.target as HTMLElement).closest("input")
                ) {
                  return;
                }
                setActiveDetailCatId(cat.id);
                setSelectedDetailTab("history");
                setQuickAmount("");
                setQuickNota("");
                setQuickSubGasto("");
              }}
              className={`bg-zinc-900/60 border rounded-2xl p-5 flex flex-col justify-between hover:border-zinc-700/80 hover:bg-zinc-900/80 transition-all cursor-pointer overflow-hidden ${
                cat.activo ? "border-zinc-800/80" : "border-zinc-950 opacity-40"
              }`}
            >
              <div className="space-y-3.5">
                <div className="flex justify-between items-center gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center text-white shrink-0"
                      style={{ backgroundColor: cat.color }}
                    >
                      {renderCategoryIcon(cat.icono, "w-4.5 h-4.5")}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-xs font-extrabold text-zinc-100 truncate pr-1" title={cat.nombre}>
                        {cat.nombre}
                      </h4>
                      <span className="text-[8px] uppercase font-bold tracking-wider text-zinc-500 block">
                        {cat.tipo === "variable" ? "Variable" : cat.tipo === "fija" ? "Fijo" : "Ahorro"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0 bg-zinc-950/45 p-1 rounded-xl border border-zinc-800/40">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveDetailCatId(cat.id);
                        setSelectedDetailTab("add");
                        setQuickAmount("");
                        setQuickNota("");
                        setQuickSubGasto("");
                      }}
                      className="text-zinc-500 hover:text-emerald-400 p-1.5 transition-colors cursor-pointer rounded-lg hover:bg-zinc-900/60"
                      title={cat.tipo === "ahorro" ? "+ Registrar Aporte de Ahorro" : "+ Registrar Gasto Directo"}
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        startEditCategory(cat);
                      }}
                      className="text-zinc-500 hover:text-white p-1.5 transition-colors cursor-pointer rounded-lg hover:bg-zinc-900/60"
                      title="Editar Categoría"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCategory(cat.id);
                      }}
                      className="text-zinc-500 hover:text-rose-400 p-1.5 transition-colors cursor-pointer rounded-lg hover:bg-zinc-900/60"
                      title="Eliminar Categoría"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Spending numbers */}
                <div className="flex justify-between items-end bg-zinc-950/20 p-2.5 border border-zinc-850/30 rounded-xl">
                  <div>
                    <p className="text-[8px] text-zinc-500 uppercase font-bold tracking-wider">
                      {cat.tipo === "ahorro" ? "Ahorrado este mes" : "Gastado este mes"}
                    </p>
                    <p
                      className={`text-xs font-extrabold tracking-tight mt-0.5 ${
                        cat.tipo === "ahorro" 
                          ? percentage >= 100 ? "text-emerald-400 font-black glow-teal" : "text-white"
                          : overspent ? "text-rose-400" : "text-white"
                      }`}
                    >
                      {spentThisMonth.toFixed(2)} <span className="text-[9px] font-bold">BOB</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[8px] text-zinc-400 uppercase font-bold tracking-wider">
                      {cat.tipo === "ahorro" ? "Meta" : "Límite"}
                    </p>
                    <p className="text-xs font-bold text-zinc-550 mt-0.5">
                      {hasBudget ? `${budgetVal.toFixed(0)} BOB` : cat.tipo === "ahorro" ? "Sin Meta" : "✓ Sin Límite"}
                    </p>
                  </div>
                </div>

                {/* Sub-gastos items preview: Show configured options */}
                {cat.gastos && cat.gastos.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800/40">
                    <p className="text-[8px] text-zinc-500 uppercase font-bold tracking-wider mb-1">
                      {cat.tipo === "ahorro" ? "Detalles / Sub-metas:" : "Sub-gastos disponibles:"}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {cat.gastos.map((g, idx) => (
                        <span key={idx} className="px-1.5 py-0.5 bg-zinc-955 border border-zinc-805 text-zinc-400 text-[9px] rounded-md font-medium">
                          {g}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Monthly Progress Slider widget */}
                {hasBudget && (
                  <div className="space-y-1.5 pt-0.5">
                    <div className="flex justify-between items-center text-[9px] text-zinc-500">
                      <span className="font-bold">
                        {cat.tipo === "ahorro" ? "Progreso de Ahorro" : "Límite de Consumo"}
                      </span>
                      <span className={
                        cat.tipo === "ahorro"
                          ? "text-emerald-400 font-black"
                          : overspent ? "text-rose-400 font-extrabold" : "text-zinc-400 font-bold"
                      }>
                        {percentage.toFixed(0)}% {cat.tipo === "ahorro" ? "Meta Lograda" : "Utilizado"}
                      </span>
                    </div>
                    <div className="w-full h-2 bg-zinc-950 rounded-full overflow-hidden border border-zinc-800/40 relative">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          cat.tipo === "ahorro"
                            ? percentage >= 100 ? "bg-gradient-to-r from-emerald-500 to-teal-400" : "bg-emerald-500"
                            : overspent ? "bg-rose-500 shadow-md shadow-rose-500/20" : "bg-emerald-500"
                        }`}
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                    {cat.tipo === "ahorro" && percentage >= 100 && (
                      <span className="flex items-center gap-1 text-[9px] text-teal-400 font-bold mt-1">
                        <Check className="w-3.5 h-3.5 shrink-0" />
                        <span>¡Meta mensual de ahorro lograda! ¡Lindo esfuerzo!</span>
                      </span>
                    )}
                    {cat.tipo !== "ahorro" && overspent && (
                      <span className="flex items-center gap-1 text-[9px] text-rose-400 font-bold mt-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>¡Presupuesto excedido para el mes!</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Category Detail Modal Backdrop */}
      {activeDetailCatId && (() => {
        const cat = categories.find(c => c.id === activeDetailCatId);
        if (!cat) return null;
        
        const catSpent = getCategorySpendingThisMonth(cat.id);
        const catLimit = cat.presupuesto || 0;
        const hasLimit = catLimit > 0;

        // Filter transactions of this category
        const catTransactions = transactions
          .filter(t => t.category_id === cat.id && !t.deleted)
          .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime());

        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
            <div className="w-full max-w-xl bg-zinc-950 border border-zinc-800/80 rounded-3xl overflow-hidden shadow-2xl relative flex flex-col max-h-[90vh]">
              
              {/* Header decoration band with category color */}
              <div className="h-2 w-full" style={{ backgroundColor: cat.color }} />
              
              {/* Modal Header */}
              <div className="p-5 border-b border-zinc-900 flex justify-between items-start gap-4">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0 shadow-lg"
                    style={{ backgroundColor: cat.color }}
                  >
                    {renderCategoryIcon(cat.icono, "w-6 h-6")}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-extrabold text-white">{cat.nombre}</h3>
                      <span className="px-2 py-0.5 bg-zinc-900 border border-zinc-800 text-zinc-400 text-[8px] font-black rounded-full uppercase tracking-wider">
                        {cat.tipo === "variable" ? "Gasto Variable" : cat.tipo === "fija" ? "Gasto Fijo" : "Ahorro / Meta"}
                      </span>
                    </div>
                    <p className="text-[10px] text-zinc-500 mt-0.5">
                      {cat.tipo === "ahorro" ? "Total ahorrado este mes: " : "Total gastado este mes: "}
                      <span className="font-extrabold text-white">{catSpent.toFixed(2)} BOB</span>
                      {hasLimit ? ` / ${cat.tipo === "ahorro" ? "Meta de" : "Límite de"} ${catLimit.toFixed(0)} BOB` : " (Sin Límite)"}
                    </p>
                  </div>
                </div>
                
                <button 
                  type="button"
                  onClick={() => setActiveDetailCatId(null)}
                  className="p-1 text-zinc-500 hover:text-white hover:bg-zinc-900 rounded-xl transition-all cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Navigation Tabs */}
              <div className="flex border-b border-zinc-900 px-5 bg-zinc-900/10">
                <button 
                  type="button"
                  onClick={() => setSelectedDetailTab("history")}
                  className={`py-3.5 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedDetailTab === "history" 
                      ? "text-emerald-400 border-emerald-500" 
                      : "text-zinc-500 hover:text-zinc-300 border-transparent"
                  }`}
                >
                  <span>{cat.tipo === "ahorro" ? "Historial de Aportes" : "Historial de Gastos"}</span>
                  <span className="text-[9px] bg-zinc-900 px-1.5 py-0.5 rounded-md font-bold text-zinc-400">
                    {catTransactions.length}
                  </span>
                </button>
                
                <button 
                  type="button"
                  onClick={() => setSelectedDetailTab("add")}
                  className={`py-3.5 px-4 text-xs font-black uppercase tracking-wider border-b-2 transition-all cursor-pointer flex items-center gap-1.5 ${
                    selectedDetailTab === "add" 
                      ? "text-emerald-400 border-emerald-500" 
                      : "text-zinc-500 hover:text-zinc-300 border-transparent"
                  }`}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{cat.tipo === "ahorro" ? "Añadir Aporte" : "Añadir Gasto"}</span>
                </button>
              </div>

              {/* Scrollable Content Container */}
              <div className="p-5 overflow-y-auto flex-1 space-y-4">
                
                {selectedDetailTab === "history" && (
                  <div className="space-y-3 animate-fadeIn">
                    {catTransactions.length === 0 ? (
                      <div className="text-center py-10 space-y-3">
                        <div className="w-10 h-10 rounded-full bg-zinc-900 text-zinc-600 flex items-center justify-center mx-auto">
                          <TrendingDown className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-zinc-300">Sin gastos este mes</p>
                          <p className="text-[10px] text-zinc-500 mt-0.5">Empieza a registrar salidas para llevar el control</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedDetailTab("add")}
                          className="px-4 py-1.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 text-emerald-400 text-xs font-bold rounded-xl cursor-pointer"
                        >
                          + Registrar Primer Gasto
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2 max-h-[40vh] overflow-y-auto pr-1">
                        {catTransactions.map((tx) => (
                          <div 
                            key={tx.id}
                            className="p-3 bg-zinc-900/40 border border-zinc-900 hover:border-zinc-800 rounded-2xl flex justify-between items-center transition-all bg-zinc-950/20"
                          >
                            <div>
                              {/* Concept label with priority to sub-gasto item */}
                              <p className="text-xs font-extrabold text-zinc-100 flex items-center gap-1.5 flex-wrap">
                                {tx.gasto_item ? (
                                  <span className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-emerald-400 font-bold bg-emerald-500/10 px-1.5 py-0.5 rounded text-[10px]">{tx.gasto_item}</span>
                                    {tx.nota && tx.nota !== tx.gasto_item ? (
                                      <span className="text-zinc-405 font-medium font-sans text-[11px]">({tx.nota})</span>
                                    ) : null}
                                  </span>
                                ) : (
                                  tx.nota || "Gasto"
                                )}
                              </p>
                              
                              <div className="flex items-center gap-2 mt-1 text-[9px] text-zinc-500 font-medium">
                                <span className="bg-zinc-950 px-1.5 py-0.5 rounded text-zinc-405 border border-zinc-900">
                                  {new Date(tx.occurred_at).toLocaleDateString()}
                                </span>
                                {tx.account_id && (
                                  <span className="text-zinc-500 font-sans">
                                    Cuenta: {accounts.find(a => a.id === tx.account_id)?.nombre || "Local"}
                                  </span>
                                )}
                              </div>
                            </div>
                            
                            <div className="flex items-center gap-3 shrink-0">
                              <span className="text-xs font-extrabold text-zinc-100 bg-zinc-955 px-2.5 py-1 rounded-xl border border-zinc-900">
                                {Number(tx.monto).toFixed(2)} BOB
                              </span>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTxId(tx.id)}
                                className="p-1 text-zinc-550 hover:text-rose-400 transition-colors cursor-pointer hover:bg-zinc-900 rounded-lg"
                                title="Eliminar Gasto"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {selectedDetailTab === "add" && (
                  <form onSubmit={(e) => handleAddQuickTransaction(e, cat)} className="space-y-4 animate-fadeIn">
                    
                    {/* Form elements */}
                    <div className="space-y-1">
                      <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Monto Requerido (BOB) *</label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-500 text-xs font-black">BOB</span>
                        <input
                          type="number"
                          step="any"
                          required
                          placeholder="0.00"
                          className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl pl-12 pr-3.5 py-3 text-white text-xs focus:outline-none transition-colors font-black focus:ring-1 focus:ring-emerald-500/30"
                          value={quickAmount}
                          onChange={(e) => setQuickAmount(e.target.value)}
                        />
                      </div>
                    </div>

                    {/* Flex Date Pickers */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Fecha</label>
                        <input
                          type="date"
                          required
                          className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl px-3.5 py-3 text-white text-xs focus:outline-none transition-colors font-semibold"
                          value={quickDate}
                          onChange={(e) => setQuickDate(e.target.value)}
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Medio / Cuenta</label>
                        <select
                          className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl px-2.5 py-3 text-white text-xs focus:outline-none transition-colors font-semibold"
                          value={quickAccountId}
                          onChange={(e) => setQuickAccountId(e.target.value)}
                        >
                          <option value="">Efectivo / Ninguna</option>
                          {accounts.map(a => (
                            <option key={a.id} value={a.id}>{a.nombre} ({a.balance.toFixed(0)} BOB)</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Sub-gastos selections: input + click button badges autocomplete & live add on the fly */}
                    <div className="space-y-2.5 pb-2 bg-zinc-950/40 p-4 rounded-2xl border border-zinc-850/30 animate-fadeIn">
                      <div className="flex justify-between items-center bg-zinc-950/20 pb-1">
                        <label className="block text-[10px] text-zinc-400 uppercase font-black tracking-widest flex items-center gap-1">
                          <span>{cat.tipo === "ahorro" ? "Sub-meta / Detalle de ahorro:" : "Sub-gasto / Clase de Gasto:"}</span>
                        </label>
                        <span className="text-[8px] bg-zinc-900 border border-zinc-800 text-zinc-500 rounded px-1.5 font-bold">Autocompletado</span>
                      </div>

                      {/* Manual input + Save sub-gasto on the fly */}
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder={cat.tipo === "ahorro" ? "Escribe o agrega sub-meta..." : "Escribe o agrega sub-gasto..."}
                          className="flex-1 bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-white text-xs focus:outline-none transition-colors font-medium cursor-text"
                          value={quickSubGasto}
                          onChange={(e) => {
                            const val = e.target.value;
                            setQuickSubGasto(val);
                            if (!quickNota.trim() || (cat.gastos || []).includes(quickNota)) {
                              setQuickNota(val);
                            }
                          }}
                        />
                        {quickSubGasto.trim() && !(cat.gastos || []).includes(quickSubGasto.trim()) && (
                          <button
                            type="button"
                            onClick={() => {
                              const cleanItem = quickSubGasto.trim();
                              const updatedCat = {
                                ...cat,
                                gastos: [...(cat.gastos || []), cleanItem],
                                updated_at: new Date().toISOString()
                              };
                              saveCategoryLocal(updatedCat);
                              loadData();
                            }}
                            className="px-2.5 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 hover:text-emerald-300 border border-zinc-800 rounded-xl text-[10px] font-black cursor-pointer transition-all shrink-0"
                            title="Guardar como permanente"
                          >
                            + Guardar
                          </button>
                        )}
                      </div>

                      {/* Display existing tags */}
                      {cat.gastos && cat.gastos.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1 max-h-24 overflow-y-auto">
                          {cat.gastos.map((g) => {
                            const isSelected = quickSubGasto === g;
                            return (
                              <div
                                key={g}
                                onClick={() => {
                                  if (isSelected) {
                                    setQuickSubGasto("");
                                    if (quickNota === g) setQuickNota("");
                                  } else {
                                    setQuickSubGasto(g);
                                    if (!quickNota.trim() || (cat.gastos || []).includes(quickNota)) {
                                      setQuickNota(g);
                                    }
                                  }
                                }}
                                className={`px-2.5 py-1 border text-[10px] font-bold rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0 ${
                                  isSelected 
                                    ? "bg-emerald-500/10 border-emerald-500 text-emerald-300 font-extrabold"
                                    : "bg-zinc-950 border-zinc-850/60 text-zinc-400 hover:border-zinc-750 hover:text-zinc-200"
                                }`}
                              >
                                <span>{g}</span>
                                <span
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    // Remove this subgasto from the category
                                    const updatedGastos = (cat.gastos || []).filter(item => item !== g);
                                    const updatedCat = {
                                      ...cat,
                                      gastos: updatedGastos,
                                      updated_at: new Date().toISOString()
                                    };
                                    saveCategoryLocal(updatedCat);
                                    if (quickSubGasto === g) {
                                      setQuickSubGasto("");
                                    }
                                    loadData();
                                  }}
                                  className="text-zinc-500 hover:text-rose-400 p-0.5 ml-1 font-extrabold select-none cursor-pointer"
                                  title="Eliminar este subgasto"
                                >
                                  ×
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Concept Note Input */}
                    <div className="space-y-1">
                      <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Concepto / Nota (Opcional)</label>
                      <input
                        type="text"
                        placeholder={cat.tipo === "ahorro" ? "Ej. Ahorro de emergencia, aporte semanal" : "Ej. Almuerzo casual, suscripción mensual"}
                        className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl px-3.5 py-3 text-white text-xs focus:outline-none transition-colors font-medium cursor-text"
                        value={quickNota}
                        onChange={(e) => setQuickNota(e.target.value)}
                      />
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-2xl text-xs transition-colors cursor-pointer shadow-lg"
                      >
                        {cat.tipo === "ahorro" ? "Confirmar y Guardar Aporte" : "Confirmar y Guardar Gasto"}
                      </button>
                    </div>
                  </form>
                )}

              </div>

              {/* Modal Footer helper */}
              <div className="p-4 bg-zinc-950 border-t border-zinc-900/60 flex justify-between items-center text-[10px] text-zinc-500 font-semibold px-5">
                <span>Control inteligente de Categorías</span>
                <span className="text-zinc-650">GastosApp v2.1</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Category Confirmation Dialog Options Overlay */}
      {deleteCatId && (() => {
        const cat = categories.find(c => c.id === deleteCatId);
        if (!cat) return null;
        const countTx = transactions.filter(t => t.category_id === cat.id && !t.deleted).length;
        
        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-55 flex items-center justify-center p-4 animate-fadeIn">
            <div className="w-full max-w-md bg-zinc-950 border border-zinc-800/80 rounded-3xl p-6 space-y-6 shadow-2xl relative animate-scaleUp">
              <button 
                onClick={() => {
                  setDeleteCatId(null);
                  setConfirmOption3(false);
                }}
                className="absolute top-4 right-4 text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              {countTx === 0 ? (
                // Simple deletion for categories with 0 expenses
                <div className="space-y-6">
                  <div className="space-y-2 text-center">
                    <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-2">
                      <AlertTriangle className="w-6 h-6 animate-pulse" />
                    </div>
                    <h3 className="text-base font-black text-white tracking-wide">¿Eliminar categoría?</h3>
                    <p className="text-xs text-zinc-400 max-w-xs mx-auto leading-relaxed">
                      ¿Estás seguro de que deseas eliminar permanentemente la categoría <span className="text-zinc-100 font-bold">"{cat.nombre}"</span>? No tiene transacciones registradas actualmente.
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setDeleteCatId(null)}
                      className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold border border-zinc-800 transition-colors cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDeleteCategoryAndAllExpenses(cat);
                        setDeleteCatId(null);
                      }}
                      className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                    >
                      Sí, Eliminar
                    </button>
                  </div>
                </div>
              ) : confirmOption3 ? (
                // Secondary visual confirmation for Option 3 instead of window.confirm
                <div className="space-y-6">
                  <div className="space-y-2 text-center">
                    <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/30 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-2">
                      <AlertTriangle className="w-6 h-6 animate-bounce" />
                    </div>
                    <h3 className="text-base font-black text-rose-400 tracking-wide">⚠️ ALERTA CRÍTICA</h3>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                      ¿Estás completamente seguro de eliminar permanentemente la categoría <span className="text-zinc-100 font-bold">"{cat.nombre}"</span> y sus <span className="text-rose-400 font-bold bg-rose-500/5 px-1.5 py-0.5 rounded">{countTx} transacciones</span>? Esta acción es irreversible y borrará todo su historial.
                    </p>
                  </div>

                  <div className="flex gap-3">
                    <button
                      type="button"
                      onClick={() => setConfirmOption3(false)}
                      className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold border border-zinc-800 transition-colors cursor-pointer"
                    >
                      Regresar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleDeleteCategoryAndAllExpenses(cat);
                        setConfirmOption3(false);
                        setDeleteCatId(null);
                      }}
                      className="flex-1 py-3 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer shadow-lg shadow-rose-950/40"
                    >
                      Sí, Eliminar Todo
                    </button>
                  </div>
                </div>
              ) : (
                // Standard 3 options menu
                <div className="space-y-6">
                  <div className="space-y-2 text-center">
                    <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-2">
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <h3 className="text-base font-black text-white tracking-wide">¿Cómo deseas eliminar "{cat.nombre}"?</h3>
                    <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                      Esta categoría tiene <span className="text-rose-400 font-bold bg-rose-500/5 px-1.5 py-0.5 rounded">{countTx} transacciones</span> registradas. Elige una opción segura:
                    </p>
                  </div>

                  <div className="space-y-3.5">
                     {/* Option 1: Desactivar (Recomendado) */}
                    <button
                      type="button"
                      onClick={() => handleDisableCategory(cat)}
                      className="w-full text-left p-3.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-700/80 rounded-2xl transition-all cursor-pointer group"
                    >
                      <p className="text-xs font-black text-zinc-100 flex items-center justify-between">
                        <span>1. Desactivar Categoría</span>
                        <span className="text-[8px] bg-emerald-500/15 text-emerald-400 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">Recomendado</span>
                      </p>
                      <p className="text-[10px] text-zinc-400 mt-1 font-medium select-none group-hover:text-zinc-300">
                        Preserva todo tu historial de gastos y reportes, pero oculta la categoría de las listas de selección al añadir nuevas transacciones.
                      </p>
                    </button>

                    {/* Option 2: Reasignar a "Otros / Sin Categoría" */}
                    <button
                      type="button"
                      onClick={() => handleDeleteCategoryAndKeepExpenses(cat)}
                      className="w-full text-left p-3.5 bg-zinc-900 hover:bg-zinc-850 border border-zinc-800 hover:border-zinc-700/80 rounded-2xl transition-all cursor-pointer group"
                    >
                      <p className="text-xs font-black text-zinc-100">2. Eliminar y reasignar gastos</p>
                      <p className="text-[10px] text-zinc-400 mt-1 font-medium select-none group-hover:text-zinc-300">
                        Elimina la categoría permanentemente. Los {countTx} gastos se reasignarán automáticamente a la sección <span className="text-zinc-300 font-bold">"Sin Categoría" / "Otros"</span>.
                      </p>
                    </button>

                    {/* Option 3: Eliminar Todo (Cascading delete) */}
                    <button
                      type="button"
                      onClick={() => setConfirmOption3(true)}
                      className="w-full text-left p-3.5 bg-zinc-900 hover:bg-rose-950/20 hover:border-rose-900/50 border border-zinc-800 rounded-2xl transition-all cursor-pointer group"
                    >
                      <p className="text-xs font-black text-rose-455">3. Eliminar todo (Categoría + Gastos)</p>
                      <p className="text-[10px] text-zinc-500 mt-1 font-medium select-none group-hover:text-rose-400/80">
                        Elimina permanentemente la categoría y borra todos los {countTx} registros de gastos asociados. Perderás el historial mensual de este concepto.
                      </p>
                    </button>
                  </div>

                  <div className="flex justify-end pt-2 border-t border-zinc-900">
                    <button
                      type="button"
                      onClick={() => setDeleteCatId(null)}
                      className="px-4 py-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold border border-zinc-800 transition-colors cursor-pointer"
                    >
                      Regresar
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Delete Transaction Confirmation Overlay */}
      {confirmDeleteTxId && (() => {
        const tx = transactions.find(t => t.id === confirmDeleteTxId);
        if (!tx) return null;
        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-55 flex items-center justify-center p-4 animate-fadeIn">
            <div className="w-full max-w-sm bg-zinc-950 border border-zinc-800/80 rounded-3xl p-6 space-y-6 shadow-2xl relative animate-scaleUp">
              <button 
                onClick={() => setConfirmDeleteTxId(null)}
                className="absolute top-4 right-4 text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-2">
                  <AlertTriangle className="w-6 h-6 animate-pulse" />
                </div>
                <h3 className="text-base font-black text-white tracking-wide">¿Eliminar gasto?</h3>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  ¿Estás seguro de que deseas eliminar permanentemente este gasto de <span className="text-rose-400 font-bold">{Number(tx.monto).toFixed(2)} BOB</span>? El saldo y presupuestos se recalcularán al instante.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteTxId(null)}
                  className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold border border-zinc-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleRemoveTxAndRefresh(tx.id, true);
                    setConfirmDeleteTxId(null);
                  }}
                  className="flex-1 py-3 bg-rose-500 hover:bg-rose-600 text-white rounded-xl text-xs font-bold transition-colors cursor-pointer"
                >
                  Sí, Eliminar
                </button>
              </div>
            </div>
          </div>
        );
      })()}

    </div>
  );
}
