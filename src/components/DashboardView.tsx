/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  PlusCircle,
  Coins,
  Calendar,
  CheckCircle2,
  XCircle,
  X,
  AlertTriangle,
  Lightbulb,
  Check,
  ChevronRight,
  Briefcase,
  Clock,
  CreditCard
} from "lucide-react";
import { useDashboard } from "../hooks/useDashboard.ts";
import { Transaction, Category, Account, RecurrentMovement, MesadaLog } from "../types.ts";
import { getAccountCollectionTxForCurrentPeriod } from "../utils/periodHelpers.ts";
import { saveCategoryLocal } from "../db.ts";

interface DashboardViewProps {
  userId: string;
  username?: string;
}

export default function DashboardView({ userId, username = "Lucas" }: DashboardViewProps) {
  const {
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
  } = useDashboard({ userId });

  const formattedDate = getSpanishDateString();
  const firstLetter = username.charAt(0).toUpperCase();

  // Ahorro Calculations for Progress Panel
  const savingsCategories = categories.filter(c => c.activo && c.tipo === 'ahorro');
  const totalSavingsSaved = savingsCategories.reduce((acc, c) => {
    const spentInCat = transactions
      .filter((t) => t.tipo === "expense" && t.category_id === c.id)
      .reduce((sum, t) => sum + Number(t.monto || 0), 0);
    return acc + spentInCat;
  }, 0);
  const totalSavingsGoal = savingsCategories.reduce((acc, c) => acc + (c.presupuesto || 0), 0);
  const totalSavingsPercentage = totalSavingsGoal > 0 ? (totalSavingsSaved / totalSavingsGoal) * 105 / 1.05 : 0; // standard mathematical translation
  const actualSavingsPercentage = totalSavingsGoal > 0 ? (totalSavingsSaved / totalSavingsGoal) * 100 : 0;

  return (
    <div className="space-y-6 pb-24">
      
      {/* Header and greeting like mockup */}
      <div className="flex justify-between items-center bg-transparent pt-2">
        <div className="space-y-0.5">
          <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block leading-none">
            {formattedDate}
          </span>
          <h2 id="welcome-msg" className="text-xl font-black text-white tracking-tight flex items-center gap-1.5 leading-tight">
            Hola, {username} <span className="animate-pulse">👋</span>
          </h2>
        </div>
        
        <div className="flex items-center gap-2">
          <button
            id="btn-quick-add"
            onClick={() => setShowQuickAdd(!showQuickAdd)}
            className="flex items-center gap-1 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 text-xs font-bold rounded-xl transition-all border border-emerald-500/20 cursor-pointer"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>Transacción</span>
          </button>
          
          <div className="w-8 h-8 rounded-full bg-emerald-600/25 border border-emerald-500/30 flex items-center justify-center font-extrabold text-emerald-400 text-xs shadow-md">
            {firstLetter}
          </div>
        </div>
      </div>

      {/* Quick Add Forms Box - Elegant Pop up overlay */}
      {showQuickAdd && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md z-50 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleAddTransaction}
            className="w-full max-w-md bg-zinc-900 border border-zinc-800/85 rounded-3xl p-6 space-y-4 shadow-2xl relative overflow-hidden animate-scaleIn my-auto"
          >
            <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
            
            <div className="flex justify-between items-center border-b border-zinc-800/60 pb-3">
              <h3 className="text-xs font-black text-zinc-100 uppercase tracking-widest flex items-center gap-2">
                <span className="w-1.5 h-3 bg-emerald-500 rounded-full inline-block"></span>
                Añadir transacción rápida
              </h3>
              <button
                type="button"
                className="text-zinc-500 hover:text-zinc-300 transition-all cursor-pointer w-8 h-8 flex items-center justify-center rounded-xl bg-zinc-950/40 hover:bg-zinc-800 border border-zinc-800/80"
                onClick={() => setShowQuickAdd(false)}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-[10px] text-zinc-500 uppercase font-black tracking-wider">Monto (BOB)</label>
                <input
                  type="number"
                  step="any"
                  required
                  placeholder="0.00"
                  className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 rounded-xl px-3.5 py-3 text-white text-xs font-semibold focus:outline-none transition-colors"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] text-zinc-500 uppercase font-black tracking-wider">Tipo</label>
                <div className="grid grid-cols-2 gap-1 bg-zinc-950 p-1 rounded-xl border border-zinc-850">
                  <button
                    type="button"
                    className={`py-2 text-center text-xs font-extrabold rounded-lg transition-colors cursor-pointer ${
                      type === "expense" ? "bg-rose-500/10 text-rose-400 border border-rose-500/15" : "text-zinc-400 hover:text-zinc-200"
                    }`}
                    onClick={() => setType("expense")}
                  >
                    Gasto
                  </button>
                  <button
                    type="button"
                    className={`py-2 text-center text-xs font-extrabold rounded-lg transition-colors cursor-pointer ${
                      type === "income" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/15" : "text-zinc-400 hover:text-zinc-200"
                    }`}
                    onClick={() => setType("income")}
                  >
                    Ingreso
                  </button>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="block text-[10px] text-zinc-500 uppercase font-black tracking-wider">Categoría</label>
                <select
                  className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl px-3 py-3 text-white text-xs focus:outline-none transition-colors font-semibold"
                  value={catId}
                  onChange={(e) => { setCatId(e.target.value); setGastoItem(""); }}
                >
                  <option value="">Ninguna</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-[10px] text-zinc-500 uppercase font-black tracking-wider">Fuente / Cuenta</label>
                <select
                  className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl px-3 py-3 text-white text-xs focus:outline-none transition-colors font-semibold"
                  value={accId}
                  onChange={(e) => setAccId(e.target.value)}
                >
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} ({a.kind})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sub-gasto on the fly manager + Concept note */}
            {(() => {
              const selectedCat = categories.find(c => c.id === catId);
              if (selectedCat) {
                return (
                  <div className="space-y-3.5 bg-zinc-950/40 p-4 rounded-2xl border border-zinc-850/30 animate-fadeIn block w-full">
                    <div className="flex justify-between items-center bg-zinc-950/20 pb-0.5">
                      <label className="block text-[10px] text-zinc-400 uppercase font-black tracking-widest flex items-center gap-1">
                        <span>{selectedCat.tipo === "ahorro" ? "Sub-meta / Detalle de ahorro:" : "Sub-gasto / Clase de Gasto:"}</span>
                      </label>
                      <span className="text-[8px] bg-zinc-900 border border-zinc-800 text-zinc-500 rounded px-1.5 font-bold">Autocompletado</span>
                    </div>

                    {/* Quick text input + Guardar as custom sub-gasto */}
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        placeholder={selectedCat.tipo === "ahorro" ? "Escribe o agrega sub-meta..." : "Escribe o agrega sub-gasto..."}
                        className="flex-1 bg-zinc-950 border border-zinc-800 focus:border-emerald-500 rounded-xl px-3 py-2 text-white text-xs focus:outline-none transition-colors font-medium cursor-text"
                        value={gastoItem}
                        onChange={(e) => {
                          const val = e.target.value;
                          setGastoItem(val);
                          if (!note.trim() || (selectedCat.gastos || []).includes(note)) {
                            setNote(val);
                          }
                        }}
                      />
                      {gastoItem.trim() && !(selectedCat.gastos || []).includes(gastoItem.trim()) && (
                        <button
                          type="button"
                          onClick={() => {
                            const cleanItem = gastoItem.trim();
                            const updatedCat = {
                              ...selectedCat,
                              gastos: [...(selectedCat.gastos || []), cleanItem],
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

                    {/* Quick check list array of badges */}
                    {selectedCat.gastos && selectedCat.gastos.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 max-h-24 overflow-y-auto w-full">
                        {selectedCat.gastos.map((g) => {
                          const isSelected = gastoItem === g;
                          return (
                            <div
                              key={g}
                              onClick={() => {
                                if (isSelected) {
                                  setGastoItem("");
                                  if (note === g) setNote("");
                                } else {
                                  setGastoItem(g);
                                  if (!note.trim() || (selectedCat.gastos || []).includes(note)) {
                                    setNote(g);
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
                                  // Remove subgasto item from standard list
                                  const updatedGastos = (selectedCat.gastos || []).filter(item => item !== g);
                                  const updatedCat = {
                                    ...selectedCat,
                                    gastos: updatedGastos,
                                    updated_at: new Date().toISOString()
                                  };
                                  saveCategoryLocal(updatedCat);
                                  if (gastoItem === g) {
                                    setGastoItem("");
                                  }
                                  loadData();
                                }}
                                className="text-zinc-500 hover:text-rose-400 p-0.5 ml-1 font-extrabold select-none cursor-pointer"
                                title="Eliminar subgasto"
                              >
                                ×
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              return null;
            })()}

            {/* Concept text field */}
            <div className="space-y-1">
              <label className="block text-[10px] text-zinc-500 uppercase font-black tracking-wider">Nota adicional (Opcional)</label>
              <input
                type="text"
                placeholder="Ej. Almuerzo familiar, gasolina, compras extras..."
                className="w-full bg-zinc-950 border border-zinc-850 focus:border-emerald-500 rounded-xl px-3.5 py-3 text-white text-xs focus:outline-none transition-colors font-medium cursor-text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white rounded-2xl text-xs transition-colors cursor-pointer shadow-lg tracking-wider"
            >
              Registrar Transacción
            </button>
          </form>
        </div>
      )}

      {/* Main Stats Cards Grid - Cohesive Horizontal 3-Column Layout */}
      <div id="stats-dashboard-grid" className="grid grid-cols-3 gap-2 sm:gap-3">
        
        {/* Card 1: Saldo Disponible (Hero Emerald Theme) */}
        <div className="bg-gradient-to-b from-emerald-500/10 to-zinc-950/90 border border-emerald-500/15 rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-between text-center relative overflow-hidden h-28 sm:h-30 shadow-lg">
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
          
          <div className="space-y-1 flex flex-col items-center w-full">
            <div className="flex items-center gap-1">
              <Wallet className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-[8px] sm:text-[9px] font-bold text-zinc-400 uppercase tracking-wider leading-none">Saldo</span>
            </div>
            <h3 className="text-xs sm:text-sm md:text-base font-black text-white tracking-tight leading-none mt-1">
              {currentBalance.toFixed(0)} <span className="text-[7px] sm:text-[8px] font-bold text-emerald-500">BOB</span>
            </h3>
          </div>

          <div className="w-full flex items-center justify-between text-[7px] sm:text-[8px] font-bold pt-1.5 border-t border-zinc-800/40 text-zinc-500">
            <span className="text-emerald-400">+{totalIncome.toFixed(0)}</span>
            <div className="h-2 w-px bg-zinc-800/60"></div>
            <span className="text-rose-450">-{totalExpense.toFixed(0)}</span>
          </div>
        </div>

        {/* Card 2: Equivalente Mensual */}
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-between text-center relative overflow-hidden h-28 sm:h-30 shadow-lg group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/[0.01] rounded-full blur-2xl pointer-events-none"></div>
          
          <div className="space-y-1 flex flex-col items-center w-full">
            <div className="flex items-center gap-1">
              <Coins className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="text-[8px] sm:text-[9px] font-bold text-zinc-400 uppercase tracking-wider leading-none">Ingresos</span>
            </div>
            <h3 className="text-xs sm:text-sm md:text-base font-black text-white tracking-tight leading-none mt-1 group-hover:text-emerald-400 transition-colors">
              {accountsMonthlyEquivalent.toFixed(0)} <span className="text-[7px] sm:text-[8px] font-bold text-emerald-500">BOB</span>
            </h3>
          </div>

          <span className="text-[7px] sm:text-[8px] text-zinc-500 font-bold uppercase tracking-wider leading-normal pb-0.5">
            Mensual
          </span>
        </div>

        {/* Card 3: Presupuesto de Gastos */}
        <div className="bg-zinc-900/60 border border-zinc-800/80 rounded-2xl p-2.5 sm:p-3 flex flex-col items-center justify-between text-center relative overflow-hidden h-28 sm:h-30 shadow-lg group">
          <div className="absolute top-0 right-0 w-16 h-16 bg-rose-500/[0.01] rounded-full blur-2xl pointer-events-none"></div>
          
          <div className="space-y-1 flex flex-col items-center w-full">
            <div className="flex items-center gap-1">
              <TrendingDown className="w-3 h-3 text-rose-450 shrink-0" />
              <span className="text-[8px] sm:text-[9px] font-bold text-zinc-400 uppercase tracking-wider leading-none">Límite</span>
            </div>
            <h3 className="text-xs sm:text-sm md:text-base font-black text-white tracking-tight leading-none mt-1">
              {projectedExpenses.toFixed(0)} <span className="text-[7px] sm:text-[8px] font-bold text-rose-450">BOB</span>
            </h3>
          </div>

          <span className="text-[7px] sm:text-[8px] text-zinc-500 font-bold uppercase tracking-wider leading-normal pb-0.5">
            Límites
          </span>
        </div>
      </div>

      {/* Balance del Mes segment with progress donut */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-4 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/[0.01] rounded-full blur-2xl pointer-events-none"></div>
        
        <div className="flex justify-between items-center pb-1">
          <span className="text-xs font-bold text-white uppercase tracking-wider">Balance del Mes</span>
          <span className="text-[9px] bg-zinc-800/50 border border-zinc-700/30 text-zinc-400 font-extrabold px-2 py-0.5 rounded-md uppercase tracking-wider">
            {(() => {
              const months = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
              return `${months[new Date().getMonth()]} ${new Date().getFullYear()}`;
            })()}
          </span>
        </div>

        <div className="flex items-center gap-6">
          {/* SVG Donut Progress */}
          <div className="relative flex items-center justify-center shrink-0">
            <svg className="w-24 h-24 transform -rotate-90">
              {/* Background circle */}
              <circle
                cx="48"
                cy="48"
                r="36"
                stroke="#1f2937"
                strokeWidth="7"
                fill="transparent"
              />
              {/* Progress circle */}
              <circle
                cx="48"
                cy="48"
                r="36"
                stroke={spentPercentage > 85 ? "#ef4444" : spentPercentage > 50 ? "#f59e0b" : "#10b981"}
                strokeWidth="7"
                fill="transparent"
                strokeDasharray={2 * Math.PI * 36}
                strokeDashoffset={2 * Math.PI * 36 * (1 - spentPercentage / 100)}
                strokeLinecap="round"
                className="transition-all duration-500"
              />
            </svg>
            {/* Inner Content overlay */}
            <div className="absolute flex flex-col items-center justify-center text-center">
              <span className="text-base font-black text-white leading-none">
                {spentPercentage}%
              </span>
              <span className="text-[7px] text-zinc-500 uppercase font-bold tracking-widest mt-0.5">
                gastado
              </span>
            </div>
          </div>

          {/* Legends column matching Mockup 1 */}
          <div className="flex-1 space-y-2">
            
            {/* Capital */}
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block"></span>
                <span className="font-medium">Capital de Ingreso</span>
              </div>
              <span className="font-extrabold text-white text-right">
                {totalIncome.toFixed(0)} <span className="text-[8px] text-zinc-500">BOB</span>
              </span>
            </div>

            {/* Gastos Fijos */}
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <span className="w-2 h-2 rounded-full bg-rose-550 inline-block"></span>
                <span className="font-medium">Gastos Fijos</span>
              </div>
              <span className="font-extrabold text-white text-right">
                {fixedSpent.toFixed(0)} <span className="text-[8px] text-zinc-500">BOB</span>
              </span>
            </div>

            {/* Gastos Variables */}
            <div className="flex items-center justify-between text-[10px] sm:text-xs">
              <div className="flex items-center gap-1.5 text-zinc-400">
                <span className="w-2 h-2 rounded-full bg-amber-500 inline-block"></span>
                <span className="font-medium">Gastos Variables</span>
              </div>
              <span className="font-extrabold text-white text-right">
                {variableSpent.toFixed(0)} <span className="text-[8px] text-zinc-500">BOB</span>
              </span>
            </div>

            {/* Disponible */}
            <div className="flex items-center justify-between text-[10px] sm:text-xs pt-1 border-t border-zinc-800/60">
              <div className="flex items-center gap-1.5 text-zinc-300">
                <span className="w-2 h-2 rounded-full bg-emerald-450 inline-block animate-pulse"></span>
                <span className="font-bold">Saldo Disponible</span>
              </div>
              <span className="font-black text-emerald-450 text-right">
                {currentBalance.toFixed(0)} <span className="text-[8px] text-emerald-500">BOB</span>
              </span>
            </div>

          </div>
        </div>
      </div>

      {/* Recurrent movements logs tracking (Mesadas) with compact calendar */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-4">
        <div className="flex justify-between items-center pb-1 border-b border-zinc-850/30">
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5 text-emerald-500" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Tracking Diario de Mesadas</span>
          </div>
          <span className="text-[8px] bg-zinc-800/60 border border-zinc-700/40 text-zinc-400 font-bold px-2 py-0.5 rounded-md uppercase tracking-widest">Mes Actual</span>
        </div>

        {recurrents.length === 0 ? (
          <div className="text-center py-8 text-xs text-zinc-500 bg-zinc-900 border border-zinc-800/40 rounded-2xl">
            No hay reglas de mesada activas. Regístralas en la pestaña de <span className="text-emerald-500 font-bold">Tracking</span>.
          </div>
        ) : (
          <div className="space-y-4">
            {recurrents.map((recurrent) => {
              const expectedDates = getExpectedDaysForMonth(recurrent);
              const todayStr = new Date().toISOString().split("T")[0];
              const loggedToday = mesadaLogs.find(
                (l) => l.recurrent_id === recurrent.id && l.date === todayStr
              );

              const completedDaysList = expectedDates.filter(dStr => {
                const log = mesadaLogs.find(l => l.recurrent_id === recurrent.id && l.date === dStr);
                return log && log.status === 'received';
              });
              const completedCount = completedDaysList.length;
              const totalCount = expectedDates.length;
              const pct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

              return (
                <div key={recurrent.id} className="bg-zinc-950 border border-zinc-800/50 rounded-2xl p-4.5 space-y-4 shadow-[0_4px_20px_rgba(0,0,0,0.15)]">
                  <div className="flex justify-between items-start gap-4">
                    <div>
                      <h4 className="text-xs font-extrabold text-white">{recurrent.nombre}</h4>
                      <p className="text-[10px] text-emerald-400 font-bold mt-0.5">
                        {recurrent.monto.toFixed(2)} BOB • {recurrent.frequency === "daily" ? "Diario" : recurrent.frequency === "weekly" ? "Semanal" : "Mensual"}
                      </p>
                      <p className="text-[9px] text-zinc-500 font-extrabold mt-1">
                        {completedCount} / {totalCount} días cumplidos • {pct}%
                      </p>
                    </div>

                    {/* Quick Trigger Buttons */}
                    <div className="flex gap-2 shrink-0 select-none">
                      <button
                        title={loggedToday && loggedToday.status === "received" ? "Ya registrado hoy" : "Marcar como recibido hoy"}
                        disabled={loggedToday && loggedToday.status === "received"}
                        onClick={() => toggleTodayStatus(recurrent, "received")}
                        className={`p-1.5 px-2.5 rounded-lg border text-xs flex items-center justify-center gap-1 transition-all font-bold ${
                          loggedToday && loggedToday.status === "received"
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/80 shadow-md shadow-emerald-500/5 cursor-default opacity-90"
                            : "bg-zinc-900 text-zinc-500 border-zinc-850 hover:border-zinc-700 cursor-pointer"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-[9px]">
                          {loggedToday && loggedToday.status === "received"
                            ? `Pago ${recurrent.frequency === "daily" ? "diario" : recurrent.frequency === "weekly" ? "semanal" : "mensual"} recibido ✓`
                            : "Recibido"}
                        </span>
                      </button>

                      <button
                        title="Marcar como omitido hoy"
                        onClick={() => toggleTodayStatus(recurrent, "missed")}
                        className={`p-1.5 px-2.5 rounded-lg border text-xs flex items-center justify-center gap-1 transition-all cursor-pointer font-bold ${
                          loggedToday && loggedToday.status === "missed"
                            ? "bg-rose-500/10 text-rose-400 border-rose-500/40 shadow-md"
                            : "bg-zinc-900 text-zinc-500 border-zinc-850 hover:border-zinc-700"
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span className="text-[9px]">Omitido</span>
                      </button>
                    </div>
                  </div>

                  {/* Compact mini-calendar display */}
                  <div className="space-y-2">
                    <span className="block text-[9px] text-zinc-500 uppercase font-bold tracking-wider">Mini-Calendario de Días Esperados:</span>
                    {expectedDates.length === 0 ? (
                      <span className="text-[9px] text-zinc-600 block italic">Sin ocurrencias este mes</span>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {expectedDates.map((dateStr) => {
                          const dateObj = new Date(dateStr + "T12:00:00Z");
                          const dayNum = dateObj.getUTCDate();
                          const todayStr = new Date().toISOString().split("T")[0];
                          const isFuture = dateStr > todayStr;
                          const isPast = dateStr < todayStr;

                          // Left Join con mesada_log
                          const dayLog = mesadaLogs.find(
                            (l) => l.recurrent_id === recurrent.id && l.date === dateStr
                          );

                          let bgColor = "border border-zinc-850 bg-transparent text-zinc-600 hover:border-zinc-700";
                          let titleText = `Día ${dayNum}: No Registrado`;

                          if (dayLog) {
                            if (dayLog.status === "received") {
                              bgColor = "bg-emerald-600 text-white border border-emerald-500 shadow-md shadow-emerald-600/20";
                              titleText = `Día ${dayNum}: Recibido (${dayLog.monto} BOB)`;
                            } else if (dayLog.status === "missed") {
                              bgColor = "bg-rose-550/10 text-rose-400 border border-rose-500/30";
                              titleText = `Día ${dayNum}: Omitido`;
                            }
                          } else {
                            if (isFuture) {
                              // expected future: bordes verde pálido
                              bgColor = "border border-emerald-950/80 bg-emerald-950/5 text-emerald-500/50";
                              titleText = `Día ${dayNum}: Esperado (Futuro)`;
                            } else if (isPast) {
                              // missed past: rojo suave
                              bgColor = "bg-rose-950/10 text-rose-400/40 border border-rose-950/20";
                              titleText = `Día ${dayNum}: Omitido (Pasado sin marcar)`;
                            } else {
                              // hoy esperado
                              bgColor = "border-2 border-amber-500 animate-pulse text-amber-400 font-bold bg-zinc-900";
                              titleText = `Día ${dayNum}: Hoy Esperado (Pendiente)`;
                            }
                          }

                          return (
                            <div
                              key={dateStr}
                              title={titleText}
                              className={`w-7 h-7 rounded-lg flex items-center justify-center text-[10px] font-mono leading-none select-none transition-all ${bgColor}`}
                            >
                              {dayNum}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Cobro de Fuentes de Capital Section */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-4">
        <div className="flex justify-between items-center pb-1 border-b border-zinc-850/30">
          <div className="flex items-center gap-2.5">
            <Coins className="w-5 h-5 text-emerald-500" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Cobro de Fuentes de Capital</span>
          </div>
          <span className="text-[8px] bg-zinc-800/60 border border-zinc-700/40 text-zinc-400 font-bold px-2 py-0.5 rounded-md uppercase tracking-widest">
            Capital Mensual
          </span>
        </div>

        {accounts.length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-500 bg-zinc-950/40 border border-dashed border-zinc-800 rounded-2xl">
            No tienes fuentes de capital activas. Agrégalas en la pestaña de <span className="text-emerald-500 font-bold">Tracking & Capital</span>.
          </div>
        ) : (
          <div className="space-y-2">
            {accounts
              .filter((a) => a.activo)
              .map((account) => {
                const isCollected = !!getAccountCollectionTxForCurrentPeriod(account, transactions);

                return (
                  <div
                    key={account.id}
                    className="flex justify-between items-center py-2.5 px-3.5 bg-zinc-950 border border-zinc-850/40 rounded-xl hover:border-zinc-700/65 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-zinc-900/60 border border-zinc-800 flex items-center justify-center text-zinc-400 shrink-0">
                        {account.kind === "mesada" ? (
                          <Clock className="w-4 h-4 text-indigo-400" />
                        ) : account.kind === "salario" ? (
                          <Briefcase className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <CreditCard className="w-4 h-4 text-amber-400" />
                        )}
                      </div>

                      <div>
                        <p className="text-xs font-extrabold text-zinc-100">{account.nombre}</p>
                        <p className="text-[9px] text-zinc-500 font-medium mt-0.5">
                          {account.monto.toFixed(2)} BOB •{" "}
                          {account.frequency === "daily"
                            ? "Diario"
                            : account.frequency === "weekly"
                            ? "Semanal"
                            : account.frequency === "monthly"
                            ? "Mensual"
                            : "Único"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 select-none">
                      <button
                        disabled={isCollected}
                        onClick={() => toggleAccountCollection(account)}
                        className={`p-1.5 px-2.5 rounded-lg border text-xs flex items-center justify-center gap-1.5 transition-all font-bold ${
                          isCollected
                            ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/80 shadow-md shadow-emerald-500/5 cursor-default opacity-90"
                            : "bg-zinc-900 text-zinc-500 border-zinc-850 hover:border-zinc-700 cursor-pointer"
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span className="text-[9px]">{isCollected ? "Cobrado ✓" : "Cobrar"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Gastos Fijos Section */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-4">
        <div className="flex justify-between items-center pb-1 border-b border-zinc-850/30">
          <div className="flex items-center gap-2.5">
            <TrendingDown className="w-5 h-5 text-rose-450" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Gastos Fijos</span>
          </div>
          <span className="text-[10px] font-extrabold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2 py-0.5 rounded-md">
            {fixedSpent.toFixed(0)} / {categories.filter(c => c.activo && c.tipo === 'fija').reduce((acc, c) => acc + (c.presupuesto || 0), 0)} BOB
          </span>
        </div>

        {categories.filter(c => c.activo && c.tipo === 'fija').length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-500 bg-zinc-950/40 border border-dashed border-zinc-800 rounded-2xl">
            No tienes gastos fijos activos. Agrégalos en la pestaña de <span className="text-emerald-500 font-bold">Categorías</span>.
          </div>
        ) : (
          <div className="space-y-2">
            {categories
              .filter(c => c.activo && c.tipo === "fija")
              .map((c) => {
                const spentInCat = transactions
                  .filter((t) => t.tipo === "expense" && t.category_id === c.id)
                  .reduce((sum, t) => sum + Number(t.monto || 0), 0);
                const budgetVal = c.presupuesto || 0;
                const isPaid = spentInCat >= budgetVal;

                return (
                  <div key={c.id} className="flex justify-between items-center py-2.5 px-3.5 bg-zinc-950 border border-zinc-850/40 rounded-xl hover:border-zinc-700/65 transition-colors">
                    <div className="flex items-center gap-3">
                      {/* Left: Check status indicator like Mockup 1 */}
                      <button
                        onClick={() => {
                          // Quick toggle transaction to mark as paid if not already paid
                          if (!isPaid) {
                            handlePayFixedCategory(c, budgetVal - spentInCat);
                          }
                        }}
                        className={`w-5 h-5 rounded-md flex items-center justify-center border transition-all ${
                          isPaid
                            ? "bg-emerald-500/10 border-emerald-500/40 text-emerald-400"
                            : "bg-zinc-900 border-zinc-800 hover:border-zinc-700 text-zinc-600"
                        }`}
                      >
                        <Check className="w-3 h-3" strokeWidth={3} />
                      </button>
                      
                      <div>
                        <p className="text-xs font-extrabold text-zinc-100">{c.nombre}</p>
                        <p className="text-[9px] text-zinc-500 font-medium mt-0.5">
                          Mensual • {spentInCat >= budgetVal ? "Pagado" : `Restan ${(budgetVal - spentInCat).toFixed(0)} BOB`}
                        </p>
                      </div>
                    </div>
                    
                    <div className="text-right">
                      <p className="text-xs font-bold text-zinc-100 font-mono">
                        {budgetVal.toFixed(0)} <span className="text-[8px] text-zinc-500">BOB</span>
                      </p>
                      <div className="w-16 bg-zinc-900 h-1 rounded-full overflow-hidden mt-1">
                        <div
                          className={`h-full ${isPaid ? "bg-emerald-500" : "bg-rose-500"}`}
                          style={{ width: `${Math.min(100, (spentInCat / (budgetVal || 1)) * 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Gastos Variables Section (Grid Cards) */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-4">
        <div className="flex justify-between items-center pb-1 border-b border-zinc-850/30">
          <div className="flex items-center gap-2.5">
            <Coins className="w-5 h-5 text-emerald-500" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Gastos Variables</span>
          </div>
          <span className="text-[10px] font-extrabold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
            {variableSpent.toFixed(0)} BOB total
          </span>
        </div>

        {categories.filter(c => c.activo && c.tipo === 'variable').length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-500 bg-zinc-950/40 border border-dashed border-zinc-800 rounded-2xl">
            No tienes gastos variables activos. Agrégalos en la pestaña de <span className="text-emerald-500 font-bold">Categorías</span>.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {categories
              .filter(c => c.activo && c.tipo === "variable")
              .map((c) => {
                const spentInCat = transactions
                  .filter((t) => t.tipo === "expense" && t.category_id === c.id)
                  .reduce((sum, t) => sum + Number(t.monto || 0), 0);
                const budgetVal = c.presupuesto || 0;

                return (
                  <div key={c.id} className="bg-zinc-950 border border-zinc-850/40 rounded-2xl p-3.5 flex flex-col justify-between relative overflow-hidden shadow-sm group">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-zinc-100 truncate pr-2">{c.nombre}</span>
                        {/* Interactive Plus Button to open form prefilled */}
                        <button
                          onClick={() => {
                            setCatId(c.id);
                            setType("expense");
                            setShowQuickAdd(true);
                            setNote(`Gasto en ${c.nombre}`);
                          }}
                          className="w-5 h-5 rounded-full bg-zinc-900 border border-zinc-800 group-hover:bg-emerald-600 group-hover:border-emerald-500 flex items-center justify-center text-zinc-505 hover:text-white transition-all cursor-pointer"
                        >
                          <PlusCircle className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white" />
                        </button>
                      </div>
                      <p className="text-[15px] font-black text-white font-mono mt-1">
                        {spentInCat.toFixed(0)} <span className="text-[8px] text-zinc-500">BOB</span>
                      </p>
                    </div>

                    <div className="mt-2.5">
                      {budgetVal > 0 ? (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[8px] text-zinc-500 font-bold">
                            <span>LÍMITE</span>
                            <span>{budgetVal.toFixed(0)} BOB</span>
                          </div>
                          <div className="w-full bg-zinc-900 h-1 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${spentInCat > budgetVal ? "bg-rose-500" : "bg-emerald-500"}`}
                              style={{ width: `${Math.min(100, (spentInCat / budgetVal) * 100)}%` }}
                            ></div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider block">Gasto libre</span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Metas de Ahorro Section */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-4">
        <div className="flex justify-between items-center pb-1 border-b border-zinc-850/30">
          <div className="flex items-center gap-2.5">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">Metas de Ahorro</span>
          </div>
          <span className="text-[10px] font-extrabold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-md">
            {categories.filter(c => c.activo && c.tipo === 'ahorro').reduce((acc, c) => {
              const spentInCat = transactions
                .filter((t) => t.tipo === "expense" && t.category_id === c.id)
                .reduce((sum, t) => sum + Number(t.monto || 0), 0);
              return acc + spentInCat;
            }, 0).toFixed(0)} / {categories.filter(c => c.activo && c.tipo === 'ahorro').reduce((acc, c) => acc + (c.presupuesto || 0), 0)} BOB
          </span>
        </div>

        {/* PROGRESO GENERAL DE AHORROS CON BARRA */}
        {categories.filter(c => c.activo && c.tipo === 'ahorro').length > 0 && (
          <div className="bg-zinc-950/60 border border-zinc-800/40 rounded-2xl p-4.5 space-y-3 shadow-inner relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/[0.03] rounded-full blur-3xl pointer-events-none"></div>
            <div className="flex justify-between items-center">
              <div>
                <p className="text-[9px] text-zinc-500 uppercase font-black tracking-widest">Global de este mes</p>
                <p className="text-lg font-black text-white mt-0.5">
                  {totalSavingsSaved.toFixed(0)} <span className="text-xs text-zinc-400 font-bold">de {totalSavingsGoal.toFixed(0)} BOB</span>
                </p>
              </div>
              <div className="text-right">
                <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full uppercase tracking-wider border ${
                  actualSavingsPercentage >= 100 
                    ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30" 
                    : "bg-zinc-900 text-zinc-400 border-zinc-800"
                }`}>
                  {actualSavingsPercentage.toFixed(0)}% Completado
                </span>
              </div>
            </div>

            {/* Custom progress bar */}
            <div className="space-y-1">
              <div className="w-full h-3 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800/50 relative">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    actualSavingsPercentage >= 100 
                      ? "bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 shadow-[0_0_12px_rgba(16,185,129,0.25)] animate-pulse" 
                      : "bg-gradient-to-r from-emerald-600 to-teal-500"
                  }`}
                  style={{ width: `${Math.min(100, actualSavingsPercentage)}%` }}
                ></div>
              </div>
              <div className="flex justify-between items-center text-[9px] text-zinc-500 font-bold">
                <span>0 BOB</span>
                <span>{actualSavingsPercentage >= 100 ? "¡Excelente! Has logrado tu meta general de ahorros 🎉" : "Progreso de Ahorro Colectivo"}</span>
                <span>{totalSavingsGoal.toFixed(0)} BOB</span>
              </div>
            </div>
          </div>
        )}

        {categories.filter(c => c.activo && c.tipo === 'ahorro').length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-550 bg-zinc-950/40 border border-dashed border-zinc-805 rounded-2xl">
            No tienes metas de ahorro activas. Agrégalas en la pestaña de <span className="text-emerald-500 font-bold">Categorías</span> eligiendo tipo "Ahorro".
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {categories
              .filter(c => c.activo && c.tipo === "ahorro")
              .map((c) => {
                const spentInCat = transactions
                  .filter((t) => t.tipo === "expense" && t.category_id === c.id)
                  .reduce((sum, t) => sum + Number(t.monto || 0), 0);
                const budgetVal = c.presupuesto || 0;
                const percentage = budgetVal > 0 ? (spentInCat / budgetVal) * 100 : 0;

                return (
                  <div key={c.id} className="bg-zinc-950 border border-zinc-850/40 rounded-2xl p-3.5 flex flex-col justify-between relative overflow-hidden shadow-sm group">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black text-zinc-100 truncate pr-2">{c.nombre}</span>
                        <button
                          onClick={() => {
                            setCatId(c.id);
                            setType("expense");
                            setShowQuickAdd(true);
                            setNote(`Aporte para ${c.nombre}`);
                          }}
                          className="w-5 h-5 rounded-full bg-zinc-900 border border-zinc-800 group-hover:bg-emerald-600 group-hover:border-emerald-500 flex items-center justify-center text-zinc-505 hover:text-white transition-all cursor-pointer"
                          title="Registrar aporte"
                        >
                          <PlusCircle className="w-3.5 h-3.5 text-zinc-400 group-hover:text-white" />
                        </button>
                      </div>
                      <p className="text-[15px] font-black text-zinc-100 font-mono mt-1">
                        {spentInCat.toFixed(0)} <span className="text-[8px] text-zinc-500">de {budgetVal.toFixed(0)} BOB</span>
                      </p>
                    </div>

                    <div className="mt-2.5">
                      {budgetVal > 0 ? (
                        <div className="space-y-1">
                          <div className="flex justify-between text-[8px] text-zinc-500 font-bold">
                            <span>PROGRESO</span>
                            <span className={percentage >= 100 ? "text-emerald-400" : "text-zinc-550"}>{percentage.toFixed(0)}%</span>
                          </div>
                          <div className="w-full bg-zinc-900 h-1 rounded-full overflow-hidden">
                            <div
                              className={`h-full ${percentage >= 100 ? "bg-gradient-to-r from-emerald-500 to-teal-400" : "bg-emerald-500"}`}
                              style={{ width: `${Math.min(100, percentage)}%` }}
                            ></div>
                          </div>
                        </div>
                      ) : (
                        <span className="text-[8px] text-zinc-500 font-bold uppercase tracking-wider block">Sin meta límite</span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Recents list */}
      <div className="bg-zinc-900/40 border border-zinc-800/60 rounded-3xl p-5 space-y-3 shadow-md">
        <div className="flex justify-between items-center border-b border-zinc-800/40 pb-3">
          <span className="text-xs font-bold text-white uppercase tracking-wider">Historial Reciente</span>
          <span className="text-[10px] text-zinc-500 font-medium">Últimos 4 registros</span>
        </div>

        {transactions.length === 0 ? (
          <div className="text-center py-6 text-xs text-zinc-500 font-medium">Sin transacciones registradas</div>
        ) : (
          <div className="space-y-2.5">
            {transactions
              .slice()
              .sort((a, b) => new Date(b.occurred_at).getTime() - new Date(a.occurred_at).getTime())
              .slice(0, 4)
              .map((tx) => {
                const category = categories.find((c) => c.id === tx.category_id);
                const leftColor = tx.tipo === "income" ? "#10b981" : (category?.color || "#71717a");
                return (
                  <div
                    key={tx.id}
                    className="flex justify-between items-center py-2.5 px-4 bg-zinc-950 border border-zinc-900 rounded-xl hover:border-zinc-800 transition-all duration-200 shadow-[2px_2px_10px_rgba(0,0,0,0.1)]"
                    style={{ borderLeft: `3.5px solid ${leftColor}` }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: leftColor }}
                      ></div>
                      <div>
                        <p className="text-xs font-extrabold text-zinc-100">
                          {tx.gasto_item ? (
                            <span>
                              {tx.gasto_item}
                              {tx.nota && tx.nota !== tx.gasto_item ? (
                                <span className="text-zinc-500 font-normal text-[10px] ml-1.5 font-sans">({tx.nota})</span>
                              ) : null}
                            </span>
                          ) : (
                            tx.nota || "Transacción"
                          )}
                        </p>
                        <p className="text-[9px] text-zinc-500 font-medium mt-0.5">
                          {tx.tipo === "income" ? "Ingreso de Capital" : (category?.nombre || "Sin Categoría")}{tx.gasto_item ? ` • ${tx.gasto_item}` : ""} • {new Date(tx.occurred_at).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <div>
                      <p className={`text-xs font-bold font-mono ${tx.tipo === "income" ? "text-emerald-400 font-black" : "text-rose-400"}`}>
                        {tx.tipo === "income" ? "+" : "-"}{tx.monto.toFixed(2)}
                      </p>
                    </div>
                  </div>
                );
              })}
          </div>
        )}
      </div>

      {/* Tips and Advice Box */}
      <div className="bg-emerald-950/10 border border-emerald-950/40 p-4.5 rounded-3xl flex items-start gap-3.5 shadow-sm">
        <Lightbulb className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
        <div>
          <h4 className="text-xs font-bold text-zinc-200">Consejo de Ahorro Resiliente</h4>
          <p className="text-[10px] text-zinc-400 leading-relaxed mt-1">
            Marca diariamente las mesadas logueadas. El sistema recalcula la proyección de ingresos recurrentes ajustada al fin de mes, aislándola de los gastos fijos de forma transparente.
          </p>
        </div>
      </div>

    </div>
  );
}
