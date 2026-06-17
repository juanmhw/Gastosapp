/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import {
  Calendar,
  Wallet,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  CreditCard,
  Briefcase,
  Layers,
  Clock,
  ChevronRight,
  AlertCircle,
  AlertTriangle,
  FileText
} from "lucide-react";
import { useTracking } from "../hooks/useTracking.ts";
import { Account, RecurrentMovement, MesadaLog, Transaction } from "../types.ts";
import { calculateMonthlyEquivalent } from "../db.ts";

const DAYS_OF_WEEK = [
  { value: 0, label: "Dom" },
  { value: 1, label: "Lun" },
  { value: 2, label: "Mar" },
  { value: 3, label: "Mié" },
  { value: 4, label: "Jue" },
  { value: 5, label: "Vie" },
  { value: 6, label: "Sáb" }
];

interface TrackingViewProps {
  userId: string;
}

export default function TrackingView({ userId }: TrackingViewProps) {
  const {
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
    handleCreateOrUpdateLog: handleLogSubmit,
    handleDeleteLog,
    handleDayOfWeekToggle
  } = useTracking({ userId });

  // Custom visual confirm states to avoid window.confirm
  const [confirmDeleteRecurrentId, setConfirmDeleteRecurrentId] = useState<string | null>(null);
  const [confirmDeleteAccountId, setConfirmDeleteAccountId] = useState<string | null>(null);

  return (
    <div className="space-y-6 pb-24">
      
      {/* View Title */}
      <div>
        <h2 className="text-xl font-extrabold tracking-tight text-white font-sans">Tracking & Capital</h2>
        <p className="text-xs text-zinc-400">Administra tus fuentes de ingreso de dinero y planifica flujos recurrentes</p>
      </div>

      {/* Tabs */}
      <div id="tabs-bar" className="grid grid-cols-2 gap-2 bg-zinc-900 p-1 rounded-2xl border border-zinc-800/60">
        <button
          onClick={() => setActiveTab("recurrent")}
          className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeTab === "recurrent" ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/20" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Mesadas y Recurrentes</span>
        </button>
        <button
          onClick={() => setActiveTab("accounts")}
          className={`py-2 text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer ${
            activeTab === "accounts" ? "bg-emerald-600 text-white shadow-lg shadow-emerald-950/20" : "text-zinc-400 hover:text-zinc-200"
          }`}
        >
          <Wallet className="w-4 h-4" />
          <span>Fuentes de Capital ({accounts.length})</span>
        </button>
      </div>

      {/* TAB 1: MESADAS Y RECURRENTES */}
      {activeTab === "recurrent" && (
        <div id="recurrent-tab-panel" className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Reglas de Dinero Recurrente (Mesadas)</h3>
            <button
              onClick={() => {
                setEditRecurrentId(null);
                setShowRecurrentForm(!showRecurrentForm);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Regla</span>
            </button>
          </div>

          {/* Recurrent entry Form */}
          {showRecurrentForm && (
            <form
              onSubmit={handleRecurrentSubmit}
              className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 space-y-4 shadow-2xl animate-fadeIn relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>

              <div className="flex justify-between items-center border-b border-zinc-805 pb-3">
                <span className="text-xs font-bold text-zinc-100 uppercase tracking-widest">
                  {editRecurrentId ? "Editar Regla Recurrente" : "Registrar Nueva Regla Mesada"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowRecurrentForm(false)}
                  className="text-zinc-500 hover:text-zinc-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Nombre descriptivo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Mesada de mis padres"
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-xs transition-colors"
                    value={recName}
                    onChange={(e) => setRecName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Monto por ocurrencia *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-xs transition-colors"
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Frecuencia</label>
                  <select
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-600 transition-colors"
                    value={recFreq}
                    onChange={(e) => setRecFreq(e.target.value as any)}
                  >
                    <option value="daily">Diaria</option>
                    <option value="weekly">Semanal</option>
                    <option value="monthly">Mensual</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Fuente de Capital Asignada</label>
                  <select
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-600 transition-colors"
                    value={recAccountId}
                    onChange={(e) => setRecAccountId(e.target.value)}
                  >
                    <option value="">Ninguna</option>
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre} ({a.kind})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Conditional parameters based on frequency selection */}
              {recFreq === "weekly" && (
                <div className="space-y-2">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">
                    Días de la semana esperados (Selecciona los días)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {DAYS_OF_WEEK.map((day) => {
                      const isSelected = recDaysOfWeek.includes(day.value);
                      return (
                        <button
                          type="button"
                          key={day.value}
                          onClick={() => handleDayOfWeekToggle(day.value)}
                          className={`w-11 h-10 flex items-center justify-center rounded-xl text-xs font-extrabold cursor-pointer transition-all border ${
                            isSelected
                              ? "bg-emerald-500/10 text-emerald-400 border-emerald-500 shadow-md shadow-emerald-500/10"
                              : "bg-zinc-950 text-zinc-400 border-zinc-850 hover:border-zinc-700"
                          }`}
                        >
                          {day.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {recFreq === "monthly" && (
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Día del mes esperado</label>
                  <select
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-600 transition-colors"
                    value={recDayOfMonth}
                    onChange={(e) => setRecDayOfMonth(parseInt(e.target.value, 10))}
                  >
                    {Array.from({ length: 31 }).map((_, i) => (
                      <option key={i + 1} value={i + 1}>
                        Día {i + 1} del mes
                      </option>
                    ))}
                    <option value={32}>Fin de mes / Último día</option>
                  </select>
                </div>
              )}

              {/* Active/Inactive option */}
              <div className="flex items-center gap-2.5 mt-2 select-none text-xs">
                <input
                  type="checkbox"
                  id="recActive"
                  className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 shrink-0"
                  checked={recActivo}
                  onChange={(e) => setRecActivo(e.target.checked)}
                />
                <label htmlFor="recActive" className="text-zinc-300 font-bold tracking-wide">Marcar esta regla como activa para el calendario.</label>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white rounded-xl text-xs transition-colors cursor-pointer shadow-md"
              >
                {editRecurrentId ? "Confirmar Cambios" : "Guardar Regla de Mesada"}
              </button>
            </form>
          )}

          {/* Recurrents Rules list */}
          <div className="space-y-3">
            {recurrents.length === 0 ? (
              <div className="text-center py-8 text-xs text-zinc-500 bg-zinc-900/10 rounded-2xl border border-zinc-850">
                No tienes ninguna regla de mesada registrada. Añade una para empezar el tracking en el calendario!
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {recurrents.map((rec) => {
                  const account = accounts.find((a) => a.id === rec.account_id);
                  return (
                    <div
                      key={rec.id}
                      className={`bg-zinc-900/60 border rounded-2xl p-4.5 flex flex-col justify-between transition-all ${
                        rec.activo ? "border-zinc-800/80" : "border-zinc-950 opacity-40"
                      }`}
                    >
                      <div>
                        <div className="flex justify-between items-start gap-4">
                          <div>
                            <h4 className="text-xs font-extrabold text-zinc-100">{rec.nombre}</h4>
                            <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
                              {rec.frequency === "daily"
                                ? "Diario"
                                : rec.frequency === "weekly"
                                ? `Semanal (Días: ${rec.days_of_week.map((d) => DAYS_OF_WEEK.find((x) => x.value === d)?.label).join(", ")})`
                                : `Mensual (Día: ${rec.day_of_month === 32 ? "Fin de mes" : rec.day_of_month})`}
                            </p>
                          </div>
                          <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold leading-normal ${
                            rec.activo ? "bg-emerald-500/10 text-emerald-400" : "bg-zinc-800 text-zinc-400"
                          }`}>
                            {rec.activo ? "Activo" : "Inactivo"}
                          </span>
                        </div>

                        <div className="mt-3 flex items-baseline gap-1.5 text-xs font-extrabold text-emerald-400">
                          <span className="text-sm">{rec.monto.toFixed(2)} BOB</span>
                          <span className="text-[9px] text-zinc-500 font-normal">por ocurrencia</span>
                        </div>

                        {account && (
                          <div className="mt-2 text-[10px] text-zinc-400 font-medium flex items-center gap-1.5 bg-zinc-950/40 border border-zinc-850/40 px-2 py-1 rounded-lg w-max">
                            <Layers className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Fuente: {account.nombre} ({account.kind})</span>
                          </div>
                        )}
                      </div>

                      <div className="mt-4 pt-3.5 border-t border-zinc-850/60 flex justify-between items-center gap-2">
                        <button
                          onClick={() => setSelectedRecurrentForLogs(rec)}
                          className="flex items-center gap-1 text-[10px] font-extrabold text-sky-400 hover:text-sky-305 transition-colors cursor-pointer"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          <span>Historial & Notas Retroactivas</span>
                        </button>

                        <div className="flex gap-1.5 shrink-0">
                          <button
                            onClick={() => startEditRecurrent(rec)}
                            className="p-1 text-zinc-500 hover:text-white transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteRecurrentId(rec.id)}
                            className="p-1 text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* RETROACTIVE LOGGER PANEL FOR SELECTED RECURRENT RULES */}
          {selectedRecurrentForLogs && (
            <div id="retroactive-log-panel" className="bg-zinc-900 border border-zinc-850 p-5 rounded-3xl space-y-4 shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 w-24 h-24 bg-sky-500/5 rounded-full blur-2xl pointer-events-none"></div>

              <div className="flex justify-between items-center border-b border-zinc-805 pb-3">
                <div>
                  <h4 className="text-[10px] font-bold text-sky-400 uppercase tracking-widest">Logs Retroactivos</h4>
                  <h3 className="text-xs font-extrabold text-white mt-0.5">{selectedRecurrentForLogs.nombre}</h3>
                </div>
                <button
                  onClick={() => setSelectedRecurrentForLogs(null)}
                  className="bg-zinc-950 border border-zinc-850 hover:bg-zinc-800 text-zinc-400 hover:text-white p-1.5 rounded-xl cursor-pointer transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Log Creator Form */}
              <form onSubmit={handleLogSubmit} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end bg-zinc-950 p-4.5 rounded-2xl border border-zinc-850 shadow-inner">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Fecha</label>
                  <input
                    type="date"
                    required
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-sky-500 transition-colors"
                    value={logDate}
                    onChange={(e) => setLogDate(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Estado</label>
                  <select
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-sky-500 transition-colors"
                    value={logStatus}
                    onChange={(e) => setLogStatus(e.target.value as any)}
                  >
                    <option value="received">Recibido (Received)</option>
                    <option value="missed">Omitido / No cobrado (Missed)</option>
                    <option value="expected">Pendiente (Expected)</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Monto Real</label>
                  <input
                    type="number"
                    step="any"
                    placeholder={selectedRecurrentForLogs.monto.toString()}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-sky-500 transition-colors"
                    value={logAmount}
                    onChange={(e) => setLogAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Nota / Glosa</label>
                  <input
                    type="text"
                    placeholder="Ej. Pagado atrasado"
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-white text-xs focus:outline-none focus:border-sky-500 transition-colors"
                    value={logNote}
                    onChange={(e) => setLogNote(e.target.value)}
                  />
                </div>
                <button
                  type="submit"
                  className="md:col-span-4 w-full py-2.5 bg-sky-600 hover:bg-sky-500 text-white font-extrabold rounded-xl text-xs transition-colors cursor-pointer shadow-md"
                >
                  Registrar / Guardar Log
                </button>
              </form>

              {/* Logs history matching selection */}
              <div className="space-y-2">
                <span className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Eventos de Control Registrados:</span>
                {mesadaLogs.filter((l) => l.recurrent_id === selectedRecurrentForLogs.id).length === 0 ? (
                  <div className="text-center py-5 text-xs text-zinc-500 font-medium italic">No hay logs guardados para esta mesada aún.</div>
                ) : (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {mesadaLogs
                      .filter((l) => l.recurrent_id === selectedRecurrentForLogs.id)
                      .sort((a, b) => b.date.localeCompare(a.date))
                      .map((log) => (
                        <div key={log.id} className="flex justify-between items-center bg-zinc-950 border border-zinc-850/60 py-2.5 px-3.5 rounded-xl">
                          <div className="flex items-center gap-2">
                            {log.status === "received" ? (
                              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : log.status === "missed" ? (
                              <X className="w-4 h-4 text-rose-400 shrink-0" />
                            ) : (
                              <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                            )}
                            <div>
                              <p className="text-xs font-mono font-bold text-zinc-200">{log.date}</p>
                              {log.nota && <p className="text-[10px] text-zinc-550 font-medium italic mt-0.5">Nota: {log.nota}</p>}
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-bold text-zinc-300 font-mono">{log.monto} BOB</span>
                            <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase ${
                              log.status === "received" 
                                ? "bg-emerald-500/15 text-emerald-400" 
                                : log.status === "missed" 
                                ? "bg-rose-500/15 text-rose-400" 
                                : "bg-amber-500/15 text-amber-400"
                            }`}>
                              {log.status === "received" ? "PAGADO" : log.status === "missed" ? "OMITIDO" : "PENDIENTE"}
                            </span>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}

        </div>
      )}

      {/* TAB 2: FUENTES DE CAPITAL (ACCOUNTS) */}
      {activeTab === "accounts" && (
        <div id="accounts-tab-panel" className="space-y-6">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-bold text-zinc-300 uppercase tracking-wider">Fuentes de Capital de Ingresos</h3>
            <button
              onClick={() => {
                setEditAccountId(null);
                setShowAccountForm(!showAccountForm);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 font-bold text-xs text-white rounded-xl cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Fuente</span>
            </button>
          </div>

          {/* Account CRUD Form */}
          {showAccountForm && (
            <form
              onSubmit={handleAccountSubmit}
              className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-5 space-y-4 shadow-2xl animate-fadeIn relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>

              <div className="flex justify-between items-center border-b border-zinc-805 pb-3">
                <span className="text-xs font-bold text-zinc-100 uppercase tracking-widest">
                  {editAccountId ? "Editar Fuente de Capital" : "Registrar Nueva Fuente de Capital"}
                </span>
                <button
                  type="button"
                  onClick={() => setShowAccountForm(false)}
                  className="text-zinc-500 hover:text-zinc-300 text-xs font-bold transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Nombre de Fuente *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Salario Mensual, Mesada"
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-xs transition-colors"
                    value={accName}
                    onChange={(e) => setAccName(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Tipo de Capital</label>
                  <select
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-600 transition-colors"
                    value={accKind}
                    onChange={(e) => setAccKind(e.target.value as any)}
                  >
                    <option value="mesada">Mesada</option>
                    <option value="salario">Salario</option>
                    <option value="otro">Otro / Trabajo Extra</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Monto Base *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    placeholder="0.00"
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 text-xs transition-colors"
                    value={accAmount}
                    onChange={(e) => setAccAmount(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Frecuencia Esperada</label>
                  <select
                    className="w-full bg-zinc-950 border border-zinc-805 rounded-xl px-3.5 py-2.5 text-white text-xs focus:outline-none focus:border-emerald-600 transition-colors"
                    value={accFreq}
                    onChange={(e) => setAccFreq(e.target.value as any)}
                  >
                    <option value="daily">Diaria / Recurrente diario</option>
                    <option value="weekly">Semanal</option>
                    <option value="monthly">Mensual</option>
                    <option value="once">Única vez / Puntual</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2.5 mt-2 select-none text-xs">
                <input
                  type="checkbox"
                  id="accActive"
                  className="rounded bg-zinc-950 border-zinc-800 text-emerald-600 shrink-0"
                  checked={accActivo}
                  onChange={(e) => setAccActivo(e.target.checked)}
                />
                <label htmlFor="accActive" className="text-zinc-300 font-bold tracking-wide">Fuente de Capital activa.</label>
              </div>

              <button
                type="submit"
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 font-extrabold text-white rounded-xl text-xs transition-colors cursor-pointer shadow-md"
              >
                {editAccountId ? "Confirmar Cambios" : "Guardar Fuente"}
              </button>
            </form>
          )}

          {/* Accounts list with monthly equivalent calculations display */}
          <div className="space-y-3">
            {accounts.length === 0 ? (
              <div className="text-center py-8 text-xs text-zinc-500 bg-zinc-900/10 rounded-2xl border border-zinc-850">
                No tienes ninguna fuente de capital registrada. Añade tu salario o mesada para calcular tu proyección.
              </div>
            ) : (
              <div className="space-y-3">
                {accounts.map((acc) => {
                  // Find days count of its recurrent movement (weekly)
                  const matchingRec = recurrents.find((r) => r.account_id === acc.id);
                  const daysCount = matchingRec?.days_of_week.length || 0;
                  const monthlyEquivalent = calculateMonthlyEquivalent(acc.frequency, acc.monto, daysCount);

                  return (
                    <div
                      key={acc.id}
                      className={`bg-zinc-900/60 border rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all ${
                        acc.activo ? "border-zinc-800/80" : "border-zinc-950 opacity-40"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="w-10 h-10 rounded-xl bg-zinc-950 border border-zinc-850 flex items-center justify-center text-zinc-400 shrink-0 shadow-md">
                          {acc.kind === "mesada" ? (
                            <Clock className="w-5 h-5 text-indigo-400" />
                          ) : acc.kind === "salario" ? (
                            <Briefcase className="w-5 h-5 text-emerald-400" />
                          ) : (
                            <CreditCard className="w-5 h-5 text-amber-400" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-extrabold text-zinc-100">{acc.nombre}</h4>
                            <span className="text-[8px] uppercase font-bold px-1.5 py-0.5 rounded bg-zinc-950 border border-zinc-850 text-zinc-405 tracking-wider font-mono">
                              {acc.kind}
                            </span>
                          </div>
                          <p className="text-[10px] text-zinc-500 font-medium mt-1">
                            Monto base: <span className="font-bold text-zinc-400">{acc.monto.toFixed(2)} BOB</span> • Frecuencia:{" "}
                            <span className="font-bold text-zinc-400">
                              {acc.frequency === "daily"
                                ? "Diario"
                                : acc.frequency === "weekly"
                                ? "Semanal"
                                : acc.frequency === "monthly"
                                ? "Mensual"
                                : "Puntual / Único"}
                            </span>
                          </p>
                        </div>
                      </div>

                      {/* Monthly calculations display */}
                      <div className="flex md:flex-col items-end justify-between md:justify-center border-t md:border-t-0 border-zinc-850/60 pt-3 md:pt-0">
                        <div className="text-right">
                          <p className="text-[8px] text-zinc-500 uppercase font-bold tracking-wider">Proyección Mensual Equivalente</p>
                          <p className="text-xs font-extrabold text-emerald-400 mt-0.5 font-mono">
                            {monthlyEquivalent.toFixed(2)} BOB
                          </p>
                        </div>

                        <div className="flex items-center gap-3 mt-2.5 shrink-0">
                          <button
                            onClick={() => startEditAccount(acc)}
                            className="text-zinc-500 hover:text-white p-1 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setConfirmDeleteAccountId(acc.id)}
                            className="text-zinc-500 hover:text-rose-400 p-1 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Custom Recurrent Deletion Confirm Modal */}
      {confirmDeleteRecurrentId && (() => {
        const rec = recurrents.find((r) => r.id === confirmDeleteRecurrentId);
        if (!rec) return null;
        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-55 flex items-center justify-center p-4 animate-fadeIn">
            <div className="w-full max-w-sm bg-zinc-950 border border-zinc-800/80 rounded-3xl p-6 space-y-6 shadow-2xl relative animate-scaleUp">
              <button 
                onClick={() => setConfirmDeleteRecurrentId(null)}
                className="absolute top-4 right-4 text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-2">
                  <AlertTriangle className="w-6 h-6 animate-pulse" />
                </div>
                <h3 className="text-base font-black text-white tracking-wide">¿Eliminar regla de mesada?</h3>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  ¿Estás seguro de que deseas eliminar permanentemente la regla de mesada <span className="text-zinc-100 font-bold">"{rec.nombre}"</span>? El historial de logs no se perderá pero ya no se trackeará en el calendario.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteRecurrentId(null)}
                  className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold border border-zinc-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteRecurrent(rec.id, true);
                    setConfirmDeleteRecurrentId(null);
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

      {/* Custom Account Deletion Confirm Modal */}
      {confirmDeleteAccountId && (() => {
        const acc = accounts.find((a) => a.id === confirmDeleteAccountId);
        if (!acc) return null;
        return (
          <div className="fixed inset-0 bg-black/85 backdrop-blur-md z-55 flex items-center justify-center p-4 animate-fadeIn">
            <div className="w-full max-w-sm bg-zinc-950 border border-zinc-800/80 rounded-3xl p-6 space-y-6 shadow-2xl relative animate-scaleUp">
              <button 
                onClick={() => setConfirmDeleteAccountId(null)}
                className="absolute top-4 right-4 text-zinc-500 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
              
              <div className="space-y-2 text-center">
                <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-full flex items-center justify-center mx-auto mb-2">
                  <AlertTriangle className="w-6 h-6 animate-pulse" />
                </div>
                <h3 className="text-base font-black text-white tracking-wide">¿Eliminar fuente de capital?</h3>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto leading-relaxed">
                  ¿Estás seguro de que deseas desactivar o eliminar la fuente de capital <span className="text-zinc-100 font-bold">"{acc.nombre}"</span>? Esto removerá la proyección de ingresos recurrentes asociada.
                </p>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteAccountId(null)}
                  className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-white rounded-xl text-xs font-bold border border-zinc-800 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteAccount(acc.id, true);
                    setConfirmDeleteAccountId(null);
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
