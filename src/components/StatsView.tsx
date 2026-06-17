/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend
} from "recharts";
import { TrendingUp, TrendingDown, Award, PieChartIcon, Activity } from "lucide-react";
import { getTransactions, getCategories, subscribeToSyncChanges } from "../db.ts";
import { Transaction, Category } from "../types.ts";

interface StatsViewProps {
  userId: string;
}

export default function StatsView({ userId }: StatsViewProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    const loadData = () => {
      setTransactions(getTransactions(userId));
      setCategories(getCategories(userId));
    };
    loadData();
    const unsubscribe = subscribeToSyncChanges(loadData);
    const interval = setInterval(loadData, 2000);
    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, [userId]);

  // Calculations
  const savingsCategoryIds = new Set(categories.filter(c => c.tipo === "ahorro").map(c => c.id));

  const expenses = transactions.filter((t) => t.tipo === "expense");
  const income = transactions.filter((t) => t.tipo === "income");

  const regularExpenses = expenses.filter(t => !t.category_id || !savingsCategoryIds.has(t.category_id));
  const savingsContributions = expenses.filter(t => t.category_id && savingsCategoryIds.has(t.category_id));

  const totalExpense = regularExpenses.reduce((sum, t) => sum + Number(t.monto || 0), 0);
  const totalSavingsAportes = savingsContributions.reduce((sum, t) => sum + Number(t.monto || 0), 0);
  const totalIncome = income.reduce((sum, t) => sum + Number(t.monto || 0), 0);
  const savings = totalIncome - totalExpense;
  const savingsPercent = totalIncome > 0 ? Math.max((savings / totalIncome) * 100, 0) : 0;

  // Chart 1: Income, Savings and Expenses Summary
  const summaryChartData = [
    { name: "Ingresos", monto: totalIncome, fill: "#10b981" },
    { name: "Ahorros Realizados", monto: totalSavingsAportes, fill: "#22d3ee" }, // cyan-400
    { name: "Gastos de Consumo", monto: totalExpense, fill: "#f43f5e" }
  ];

  // Chart 2: Category Spending Breakdown (excluding savings categories)
  const categorySpendingData = categories
    .filter(cat => cat.tipo !== "ahorro")
    .map((cat) => {
      const sum = expenses
        .filter((t) => t.category_id === cat.id)
        .reduce((s, t) => s + Number(t.monto || 0), 0);
      return {
        name: cat.nombre,
        value: sum,
        color: cat.color
      };
    })
    .filter((item) => item.value > 0);

  // Highest category of spending
  const topSpentCategoryItem = categorySpendingData.slice().sort((a, b) => b.value - a.value)[0];

  return (
    <div className="space-y-6 pb-20 font-sans">
      
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white">Estadísticas</h2>
        <p className="text-xs text-gray-400 font-medium">Inspecciona y optimiza tu hábito de gastos e ingresos con relieve del ahorro</p>
      </div>

      {/* Counter summary cards with elevated savings visibility */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
        
        <div className="bg-[#18181b] border border-gray-800/80 rounded-2xl p-4 shadow-md">
          <span className="text-[9px] text-gray-500 uppercase font-black tracking-wider block">Ingresos Totales</span>
          <p className="text-base font-extrabold text-emerald-400 tracking-tight mt-1 font-mono">
            + {totalIncome.toFixed(2)}
          </p>
          <span className="flex items-center text-[8px] text-gray-500 mt-1 font-medium">
            <TrendingUp className="w-3 h-3 text-emerald-500 mr-1 shrink-0" /> Total registrado
          </span>
        </div>

        <div className="bg-[#18181b] border border-gray-800/80 rounded-2xl p-4 shadow-md">
          <span className="text-[9px] text-gray-500 uppercase font-black tracking-wider block">Ahorro en Metas</span>
          <p className="text-base font-black text-cyan-400 tracking-tight mt-1 font-mono">
             {totalSavingsAportes.toFixed(2)}
          </p>
          <span className="flex items-center text-[8px] text-cyan-500/85 mt-1 font-medium">
            <Activity className="w-3 h-3 text-cyan-400 mr-1 shrink-0" /> ¡Capital guardado!
          </span>
        </div>

        <div className="bg-[#18181b] border border-gray-800/80 rounded-2xl p-4 shadow-md">
          <span className="text-[9px] text-gray-500 uppercase font-black tracking-wider block">Gastos de Consumo</span>
          <p className="text-base font-extrabold text-red-400 tracking-tight mt-1 font-mono">
            - {totalExpense.toFixed(2)}
          </p>
          <span className="flex items-center text-[8px] text-gray-500 mt-1 font-medium">
            <TrendingDown className="w-3 h-3 text-red-500 mr-1 shrink-0" /> Sin contar ahorros
          </span>
        </div>

        <div className="bg-[#18181b] border border-gray-800/80 rounded-2xl p-4 shadow-md">
          <span className="text-[9px] text-gray-500 uppercase font-black tracking-wider block">Tasa de Ahorros</span>
          <p className="text-base font-black text-[#3b82f6] tracking-tight mt-1 font-mono">
            {savingsPercent.toFixed(1)}%
          </p>
          <span className="flex items-center text-[8px] text-gray-500 mt-1 font-medium">
            <Activity className="w-3 h-3 text-[#3b82f6] mr-1 shrink-0" /> De tus ingresos totales
          </span>
        </div>

        <div className="bg-[#18181b] border border-gray-800/80 rounded-2xl p-4 shadow-md col-span-2 sm:col-span-1">
          <span className="text-[9px] text-gray-500 uppercase font-black tracking-wider block">Mayor Gasto de Consumo</span>
          <p className="text-sm font-black text-white tracking-tight mt-1 truncate">
            {topSpentCategoryItem ? topSpentCategoryItem.name : "N/A"}
          </p>
          <span className="flex items-center text-[8px] text-gray-500 mt-1 font-medium">
            <Award className="w-3 h-3 text-amber-500 mr-1 shrink-0" />
            {topSpentCategoryItem ? `${topSpentCategoryItem.value.toFixed(0)} BOB gastados` : "Ninguno registrado"}
          </span>
        </div>

      </div>

      {/* Recharts Displays */}
      <div className="grid grid-cols-1 gap-6">

        {/* Chart 1 Card */}
        <div className="bg-[#18181b] border border-gray-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-900 pb-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-gray-200 uppercase tracking-widest">Flujo de Dinero (Monto Total)</span>
          </div>

          <div className="h-64 w-full">
            {totalIncome === 0 && totalExpense === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-500 italic">
                No hay datos suficientes para graficar.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summaryChartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#6b7280" fontSize={11} tickLine={false} />
                  <YAxis stroke="#6b7280" fontSize={11} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: "rgba(255,255,255,0.02)" }}
                    contentStyle={{ backgroundColor: "#1e1e24", borderColor: "#374151" }}
                    itemStyle={{ color: "#fff", fontSize: 11 }}
                  />
                  <Bar dataKey="monto" radius={[8, 8, 0, 0]}>
                    {summaryChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Chart 2 Card */}
        <div className="bg-[#18181b] border border-gray-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 border-b border-gray-900 pb-2">
            <PieChartIcon className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-bold text-gray-200 uppercase tracking-widest">Distribución por Categorías Gastadas</span>
          </div>

          <div className="h-64 w-full">
            {categorySpendingData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-gray-500 italic">
                No hay gastos registrados este mes para distribuir.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categorySpendingData}
                    cx="50%"
                    cy="45%"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {categorySpendingData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{ backgroundColor: "#1e1e24", borderColor: "#374151" }}
                    itemStyle={{ color: "#fff", fontSize: 11 }}
                  />
                  <Legend
                    iconType="circle"
                    layout="horizontal"
                    verticalAlign="bottom"
                    align="center"
                    wrapperStyle={{ fontSize: 10, color: "#9ca3af" }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
