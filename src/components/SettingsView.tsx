/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import * as XLSX from "xlsx";
import {
  Settings,
  Wifi,
  WifiOff,
  LogOut,
  RefreshCw,
  Trash2,
  Download,
  Upload,
  AlertCircle,
  CheckCircle2,
  User,
  Info,
  Table,
  Flame,
  Loader2
} from "lucide-react";
import {
  getAuthSession,
  logout,
  getCategories,
  getTransactions,
  getMesadaLogs,
  saveTransactionLocal,
  generateUUID,
  resetAllData
} from "../db.ts";
import { Category, Transaction, MesadaLog } from "../types.ts";

interface SettingsViewProps {
  userId: string;
  onLogout: () => void;
}

export default function SettingsView({ userId, onLogout }: SettingsViewProps) {
  const session = getAuthSession();
  const [isResetting, setIsResetting] = useState(false);
  const [online, setOnline] = useState(typeof navigator !== "undefined" ? navigator.onLine : true);

  // Import states
  const [importRows, setImportRows] = useState<any[]>([]);
  const [availableColumns, setAvailableColumns] = useState<string[]>([]);
  const [mapping, setMapping] = useState({
    nota: "",
    monto: "",
    fecha: "",
    categoryName: ""
  });
  const [showMappingConfig, setShowMappingConfig] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);

  useEffect(() => {
    const handleStatus = () => setOnline(navigator.onLine);
    window.addEventListener("online", handleStatus);
    window.addEventListener("offline", handleStatus);
    return () => {
      window.removeEventListener("online", handleStatus);
      window.removeEventListener("offline", handleStatus);
    };
  }, []);

  // Clears database to start from 0
  const handleResetDataClick = async () => {
    const confirmFirst = confirm(
      "¿ESTÁS SEGURO? Esta acción es irreversible.\nSe eliminarán todas tus categorías, cuentas, transacciones y mesadas de la nube de Firebase y de este cliente local para empezar completamente DESDE CERO."
    );
    if (!confirmFirst) return;

    const confirmSecond = confirm(
      "CONFIRMAR ACCIÓN: ¿Realmente quieres vaciar tu base de datos y reiniciar tu contabilidad de GastosApp?"
    );
    if (!confirmSecond) return;

    setIsResetting(true);
    setImportMessage("Reiniciando base de datos Firestore y caché local...");
    try {
      await resetAllData(userId);
      setImportMessage("Excelente. Datos vaciados con éxito. Tu GastosApp ha vuelto a empezar desde 0.");
    } catch (e: any) {
      alert("Error al vaciar datos: " + (e.message || e));
    } finally {
      setIsResetting(false);
    }
  };

  // Logout handler
  const handleLogoutClick = () => {
    if (confirm("¿Estás seguro de cerrar sesión? Tus datos locales se limpiarán de esta sesión de navegador.")) {
      logout();
      onLogout();
    }
  };

  // Export to Excel / Multi-sheet spreadsheet tool
  const handleExportAll = () => {
    try {
      const categories = getCategories(userId);
      const transactions = getTransactions(userId);
      const mesadaLogs = getMesadaLogs(userId);

      const wb = XLSX.utils.book_new();

      // Table 1: Categorias
      const catsData = categories.map((c) => ({
        ID: c.id,
        Nombre: c.nombre,
        Tipo: c.tipo,
        Color: c.color,
        Icono: c.icono,
        Presupuesto: c.presupuesto || 0,
        Activo: c.activo ? "SÍ" : "NO",
        Creado: c.created_at
      }));
      const wsCats = XLSX.utils.json_to_sheet(catsData);
      XLSX.utils.book_append_sheet(wb, wsCats, "Categorías");

      // Table 2: Transacciones
      const txsData = transactions.map((t) => {
        const cat = categories.find((c) => c.id === t.category_id);
        return {
          ID: t.id,
          Tipo: t.tipo === "expense" ? "GASTO" : "INGRESO",
          Monto: t.monto,
          Moneda: t.moneda,
          Concepto: t.nota || "Sin Nota",
          Categoría: cat ? cat.nombre : "Sin Categoría",
          Fecha: new Date(t.occurred_at).toLocaleDateString(),
          Creado: t.created_at
        };
      });
      const wsTxs = XLSX.utils.json_to_sheet(txsData);
      XLSX.utils.book_append_sheet(wb, wsTxs, "Transacciones");

      // Table 3: Mesadas Log
      const logsData = mesadaLogs.map((l) => ({
        ID: l.id,
        Fecha: l.date,
        Estado: l.status.toUpperCase(),
        "Monto Recibido": l.monto,
        Nota: l.nota || "",
        Registro: l.created_at
      }));
      const wsLogs = XLSX.utils.json_to_sheet(logsData);
      XLSX.utils.book_append_sheet(wb, wsLogs, "Histórico Mesadas");

      XLSX.writeFile(wb, "GastosApp_Export_Finanzas.xlsx");
    } catch (e: any) {
      alert("Error al exportar a Excel: " + e.message);
    }
  };

  // Import file processing flow
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const reader = new FileReader();

    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: "binary" });
        const firstSheetName = workbook.SheetNames[0];
        const rows = XLSX.utils.sheet_to_json<any>(workbook.Sheets[firstSheetName]);

        if (rows.length === 0) {
          setImportMessage("El archivo de excel está vacío o sin formato legible.");
          return;
        }

        const columns = Object.keys(rows[0]);
        setAvailableColumns(columns);

        const autoMap = {
          nota: columns.find(c => /note|nota|concepto|descripcion|desc/i.test(c)) || columns[0] || "",
          monto: columns.find(c => /monto|amount|valor|mou/i.test(c)) || columns[1] || "",
          fecha: columns.find(c => /date|fecha|ocurrido|dia/i.test(c)) || columns[2] || "",
          categoryName: columns.find(c => /cat|category|tipo_gasto/i.test(c)) || ""
        };

        setMapping(autoMap);
        setImportRows(rows);
        setShowMappingConfig(true);
        setImportMessage(null);
      } catch (err: any) {
        setImportMessage("Fallo al decodificar Excel: " + err.message);
      }
    };

    reader.readAsBinaryString(file);
  };

  const handleExecuteImport = () => {
    let successCount = 0;
    const categories = getCategories(userId);

    importRows.forEach((row) => {
      const notaVal = row[mapping.nota] ? String(row[mapping.nota]) : "Importado";
      const montoVal = parseFloat(row[mapping.monto]);
      const dateVal = row[mapping.fecha] ? new Date(row[mapping.fecha]) : new Date();

      if (isNaN(montoVal) || montoVal <= 0) return;

      let matchedCatId: string | null = null;
      if (mapping.categoryName && row[mapping.categoryName]) {
        const catName = String(row[mapping.categoryName]).trim().toLowerCase();
        const found = categories.find((c) => c.nombre.toLowerCase() === catName);
        if (found) {
          matchedCatId = found.id;
        }
      }

      const tx: Transaction = {
        id: generateUUID("tx"),
        user_id: userId,
        category_id: matchedCatId,
        tipo: "expense",
        monto: montoVal,
        moneda: "BOB",
        occurred_at: isNaN(dateVal.getTime()) ? new Date().toISOString() : dateVal.toISOString(),
        nota: notaVal,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      saveTransactionLocal(tx);
      successCount++;
    });

    setImportMessage(`Soberbio. Se han importado ${successCount} transacciones correctamente.`);
    setShowMappingConfig(false);
    setImportRows([]);
  };

  return (
    <div className="space-y-6 pb-20 font-sans">
      
      {/* Title */}
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-white">Ajustes & Configuración</h2>
        <p className="text-xs text-gray-400 font-medium">Controla e importa tus datos integrados con la nube de Firebase</p>
      </div>

      {/* FIREBASE SYNC MANAGEMENT BOARD */}
      <div className="bg-[#18181b]/50 border border-gray-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-gray-200 flex items-center gap-2">
          <Wifi className="w-4.5 h-4.5 text-emerald-500 animate-pulse" />
          <span>Gestión de Base de Datos Firebase</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-[#121214] p-4 rounded-xl border border-gray-900 flex flex-col justify-between">
            <div>
              <span className="text-[9px] text-[#3b82f6] font-bold block uppercase tracking-wider">Estado de Conectividad</span>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                Tus datos financieros se guardan localmente para rendimiento instantáneo y en la nube de Firebase para máxima seguridad.
              </p>
            </div>
            <div className={`mt-3 py-1.5 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 self-start ${online ? "bg-emerald-950/40 text-emerald-400 border border-emerald-900" : "bg-orange-950/40 text-orange-400 border border-orange-900"}`}>
              <div className={`w-1.5 h-1.5 rounded-full ${online ? "bg-emerald-500 animate-ping" : "bg-orange-500"}`}></div>
              <span>{online ? "ONLINE (Sincronizado con Firestore)" : "OFFLINE (Modo Local Seguro)"}</span>
            </div>
          </div>

          {/* HAZARD DATA FLUSHING AREA */}
          <div className="bg-[#1c1212] p-4 rounded-xl border border-red-950/60 flex flex-col justify-between">
            <div>
              <span className="text-[9px] text-red-400 font-bold block uppercase tracking-wider">Peligro / Reiniciar Datos</span>
              <p className="text-xs text-gray-400 mt-1 leading-relaxed">
                Vacía completamente tu libreta contable, eliminando transacciones, mesadas y cuentas para volver a empezar a probar la app limpia.
              </p>
            </div>
            <button
              onClick={handleResetDataClick}
              disabled={isResetting}
              className="mt-3 flex items-center justify-center gap-1.5 py-2 px-4 bg-red-650 hover:bg-red-500 text-white font-extrabold text-xs tracking-wider uppercase rounded-xl transition-all cursor-pointer shadow-md disabled:bg-red-900/30"
            >
              {isResetting ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Flame className="w-4 h-4 text-red-200" />
              )}
              <span>Reiniciar Todo desde 0</span>
            </button>
          </div>
        </div>
      </div>

      {/* IMPORT / EXPORT UTILITY */}
      <div className="bg-[#18181b]/50 border border-gray-800 rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-gray-200 flex items-center gap-2">
          <Table className="w-4.5 h-4.5 text-emerald-500" />
          <span>Importación & Exportación de Datos</span>
        </h3>

        {importMessage && (
          <div className="flex items-start gap-2 bg-indigo-950/40 border border-indigo-900/40 p-4 rounded-xl text-xs text-indigo-300 shadow-md">
            <Info className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{importMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {/* Export card */}
          <div className="bg-[#18181b] p-4 rounded-xl border border-gray-900 flex flex-col justify-between">
            <div>
              <p className="text-xs font-bold text-gray-200">Exportar Contabilidad Completa</p>
              <p className="text-[10px] text-gray-500 mt-1">
                Descarga tus Categorías, Transacciones e Historiales en un libro de Excel (.xlsx) estructurado en hojas independientes.
              </p>
            </div>
            <button
              onClick={handleExportAll}
              className="mt-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Exportar XLS completo</span>
            </button>
          </div>

          {/* Import card */}
          <div className="bg-[#18181b] p-4 rounded-xl border border-gray-900 flex flex-col justify-between">
            <div>
              <p className="text-xs font-bold text-gray-200">Importar Transacciones Excel</p>
              <p className="text-[10px] text-gray-500 mt-1">
                Puedes cargar transacciones masivamente. Sube un archivo de Excel y mapea las columnas.
              </p>
            </div>
            <div className="mt-4 relative">
              <input
                type="file"
                accept=".xlsx, .xls, .csv"
                onChange={handleFileChange}
                className="hidden"
                id="excel-file-uploader"
              />
              <label
                htmlFor="excel-file-uploader"
                className="w-full py-2 bg-gray-900 hover:bg-gray-800 border border-gray-800 text-xs text-center text-gray-300 rounded-xl font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>Subir archivo Excel</span>
              </label>
            </div>
          </div>

        </div>

        {/* Dynamic Mapping column selectors */}
        {showMappingConfig && (
          <div id="mapping-panel" className="bg-[#1a1a20] border border-gray-800 p-4 rounded-xl space-y-4 shadow-xl">
            <h4 className="text-xs font-bold text-gray-300 uppercase tracking-wider">Mapear Datos de Excel</h4>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Nombre / Nota</label>
                <select
                  className="w-full bg-[#121214] border border-gray-800 rounded-lg p-1.5 text-[11px] text-white focus:outline-none"
                  value={mapping.nota}
                  onChange={(e) => setMapping({ ...mapping, nota: e.target.value })}
                >
                  {availableColumns.map((col) => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Importe / Monto</label>
                <select
                  className="w-full bg-[#121214] border border-gray-800 rounded-lg p-1.5 text-[11px] text-white focus:outline-none"
                  value={mapping.monto}
                  onChange={(e) => setMapping({ ...mapping, monto: e.target.value })}
                >
                  {availableColumns.map((col) => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Fecha Ocurrido</label>
                <select
                  className="w-full bg-[#121214] border border-gray-800 rounded-lg p-1.5 text-[11px] text-white focus:outline-none"
                  value={mapping.fecha}
                  onChange={(e) => setMapping({ ...mapping, fecha: e.target.value })}
                >
                  {availableColumns.map((col) => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] text-gray-500 mb-1">Categoría</label>
                <select
                  className="w-full bg-[#121214] border border-gray-800 rounded-lg p-1.5 text-[11px] text-white focus:outline-none"
                  value={mapping.categoryName}
                  onChange={(e) => setMapping({ ...mapping, categoryName: e.target.value })}
                >
                  <option value="">-- No mapear --</option>
                  {availableColumns.map((col) => (
                    <option key={col} value={col}>{col}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={handleExecuteImport}
                className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-lg text-[10px] cursor-pointer"
              >
                Ejecutar Mapeo & Registrar
              </button>
              <button
                onClick={() => setShowMappingConfig(false)}
                className="px-3 py-2 bg-gray-900 hover:bg-gray-800 text-gray-400 rounded-lg text-[10px] cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

      </div>

      {/* SESSION & AUDIT */}
      <div className="bg-[#18181b]/50 border border-gray-800 rounded-2xl p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gray-900 border border-gray-800 flex items-center justify-center text-gray-400">
            <User className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <p className="text-xs font-bold text-gray-200">Usuario Activo: {session.user?.username || "N/A"}</p>
            <p className="text-[9px] text-gray-500 mt-0.5">Identificador Cuenta: {session.user?.id || "N/A"}</p>
          </div>
        </div>
        <button
          onClick={handleLogoutClick}
          className="flex items-center gap-1 px-4 py-2 bg-red-950/30 hover:bg-red-900/10 border border-red-900/30 text-xs font-bold text-red-400 rounded-xl cursor-pointer self-start sm:self-center transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Cerrar Sesión</span>
        </button>
      </div>

    </div>
  );
}
