/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  Home,
  Calendar,
  Grid,
  BarChart3,
  Settings,
  Wifi,
  WifiOff,
  AlertOctagon,
  Lock,
  Loader2,
  Wallet
} from "lucide-react";
import {
  getAuthSession,
  isSessionExpired,
  setSessionExpired,
  setAuthSession,
  subscribeToSyncChanges,
  isDeviceOnline,
  getSyncQueue,
  triggerBackgroundSync,
  logout,
  downloadServerState
} from "./db.ts";

// View Components
import LoginView from "./components/LoginView.tsx";
import DashboardView from "./components/DashboardView.tsx";
import TrackingView from "./components/TrackingView.tsx";
import CategoriesView from "./components/CategoriesView.tsx";
import StatsView from "./components/StatsView.tsx";
import SettingsView from "./components/SettingsView.tsx";

type Tab = "inicio" | "tracking" | "categorias" | "stats" | "settings";

export default function App() {
  const [session, setSession] = useState(getAuthSession());
  const [sessionExpired, setExpired] = useState(isSessionExpired());
  const [activeTab, setActiveTab] = useState<Tab>("inicio");
  const [isOnline, setIsOnline] = useState(isDeviceOnline());
  const [currentQueueSize, setCurrentQueueSize] = useState(0);

  // Relogin state variables
  const [reauthPassword, setReauthPassword] = useState("");
  const [reauthLoading, setReauthLoading] = useState(false);
  const [reauthError, setReauthError] = useState<string | null>(null);

  const syncDataState = () => {
    setSession(getAuthSession());
    setExpired(isSessionExpired());
    setIsOnline(isDeviceOnline());
    setCurrentQueueSize(getSyncQueue().length);
  };

  useEffect(() => {
    syncDataState();
    // Subscripción reactiva a cambios de BD local, cola y red
    const unsubscribe = subscribeToSyncChanges(syncDataState);

    // Registrar observadores nativos de red
    const handleOnline = () => {
      setIsOnline(isDeviceOnline());
      syncDataState();
      triggerBackgroundSync();
      if (session.token && !isSessionExpired()) {
        downloadServerState(session.user.id, session.token);
      }
    };
    const handleOffline = () => {
      setIsOnline(isDeviceOnline());
      syncDataState();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    // Ejecutar sincronización de fondo al inicio si hay sesión
    if (session.token) {
      triggerBackgroundSync();
      if (!isSessionExpired()) {
        downloadServerState(session.user.id, session.token);
      }
    }

    // Intervalo de subida automática (cada 4 segundos si hay cola)
    const uploadInterval = setInterval(() => {
      if (session.token && isDeviceOnline() && !isSessionExpired()) {
        triggerBackgroundSync();
      }
    }, 4000);

    // Intervalo de bajada (pulling) automático para mezclar cambios de otros dispositivos/procesos (cada 10 segundos)
    const downloadInterval = setInterval(() => {
      if (session.token && isDeviceOnline() && !isSessionExpired()) {
        downloadServerState(session.user.id, session.token);
      }
    }, 10000);

    return () => {
      unsubscribe();
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      clearInterval(uploadInterval);
      clearInterval(downloadInterval);
    };
  }, [session.token]);

  // Handle successful registration & initial login
  const handleLoginSuccess = () => {
    syncDataState();
    setActiveTab("inicio");
  };

  // Re-authentication handler for session expiration
  const handleReauth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session.user || !reauthPassword) return;

    setReauthLoading(true);
    setReauthError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: session.user.username,
          password: reauthPassword
        })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Fallo del servidor");
      }

      // Reiniciar sesión de token
      setAuthSession({
        token: data.token,
        user: data.user
      });
      setReauthPassword("");
      setExpired(false);
      setSessionExpired(false);

      // Lanzar sincronización de cola retenida
      triggerBackgroundSync();
    } catch (err: any) {
      setReauthError(err.message || "Contraseña inválida. Inténtalo de nuevo.");
    } finally {
      setReauthLoading(false);
    }
  };

  // Redirect to register/login frame if session missing entirely
  if (!session.token || !session.user) {
    return <LoginView onLoginSuccess={handleLoginSuccess} />;
  }

  // Active view router
  const renderActiveView = () => {
    switch (activeTab) {
      case "inicio":
        return <DashboardView userId={session.user.id} username={session.user.username} />;
      case "tracking":
        return <TrackingView userId={session.user.id} />;
      case "categorias":
        return <CategoriesView userId={session.user.id} />;
      case "stats":
        return <StatsView userId={session.user.id} />;
      case "settings":
        return <SettingsView userId={session.user.id} onLogout={reloadAll} />;
      default:
        return <DashboardView userId={session.user.id} username={session.user.username} />;
    }
  };

  function reloadAll() {
    setSession(getAuthSession());
    setExpired(isSessionExpired());
  }

  return (
    <div id="main-mobile-viewport" className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col items-center font-sans selection:bg-emerald-500/30 selection:text-white">
      
      {/* Simulation layout: a beautifully centered smartphone frame container on large screens, max-w-lg on default */}
      <div className="w-full max-w-md md:border-x md:border-zinc-800/60 min-h-screen flex flex-col bg-[#09090b] shadow-2xl relative overflow-hidden">
        
        {/* Dynamic App Status Header bar */}
        <header id="status-header-bar" className="sticky top-0 z-40 bg-[#09090b]/90 backdrop-blur-md border-b border-zinc-800/40 px-6 py-4.5 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-emerald-600 flex items-center justify-center shadow-lg shadow-emerald-900/25">
              <svg className="w-4.5 h-4.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white">GastosApp</h1>
              <div className="flex items-center gap-1 mt-0.5">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-[8px] text-zinc-500 uppercase tracking-widest font-bold">Resiliente Sincronizado</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Real-time background sync activity queue status display */}
            {currentQueueSize > 0 && (
              <span className="text-[8px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-2 py-0.5 rounded-full font-bold animate-pulse flex items-center gap-1">
                <span>Sync x{currentQueueSize}</span>
              </span>
            )}

            {/* Simulated Connectivity pills */}
            {isOnline ? (
              <span className="inline-flex items-center gap-1.5 text-[9px] text-emerald-400 font-extrabold bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-lg select-none">
                <Wifi className="w-3 h-3" />
                <span>Online</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[9px] text-rose-400 font-extrabold bg-rose-500/10 border border-rose-500/20 px-2.5 py-0.5 rounded-lg animate-pulse select-none">
                <WifiOff className="w-3 h-3" />
                <span>Offline</span>
              </span>
            )}
          </div>
        </header>

        {/* Scrollable primary body viewport */}
        <main className="flex-1 overflow-x-hidden p-6 relative">
          {renderActiveView()}
        </main>

        {/* BOTTOM FIXED INTERACTIVE NAVIGATION (5 items) */}
        <nav id="bottom-nav-bar" className="sticky bottom-0 z-45 bg-zinc-950 border-t border-zinc-800/80 px-4 py-3 flex justify-around items-center h-20 pb-safe shrink-0">
          
          <button
            id="nav-btn-inicio"
            onClick={() => setActiveTab("inicio")}
            className={`flex flex-col items-center justify-center flex-1 h-full relative cursor-pointer transition-colors ${
              activeTab === "inicio" ? "text-emerald-500" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Home className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold">Inicio</span>
            {activeTab === "inicio" && (
              <span className="absolute bottom-[-4px] w-1 h-1 bg-emerald-500 rounded-full shadow-[0_0_8px_#10b981]"></span>
            )}
          </button>

          <button
            id="nav-btn-tracking"
            onClick={() => setActiveTab("tracking")}
            className={`flex flex-col items-center justify-center flex-1 h-full relative cursor-pointer transition-colors ${
              activeTab === "tracking" ? "text-emerald-500" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Calendar className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold">Tracking</span>
            {activeTab === "tracking" && (
              <span className="absolute bottom-[-4px] w-1 h-1 bg-emerald-500 rounded-full shadow-[0_0_8px_#10b981]"></span>
            )}
          </button>

          <button
            id="nav-btn-categorias"
            onClick={() => setActiveTab("categorias")}
            className={`flex flex-col items-center justify-center flex-1 h-full relative cursor-pointer transition-colors ${
              activeTab === "categorias" ? "text-emerald-500" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Grid className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold">Categorías</span>
            {activeTab === "categorias" && (
              <span className="absolute bottom-[-4px] w-1 h-1 bg-emerald-500 rounded-full shadow-[0_0_8px_#10b981]"></span>
            )}
          </button>

          <button
            id="nav-btn-stats"
            onClick={() => setActiveTab("stats")}
            className={`flex flex-col items-center justify-center flex-1 h-full relative cursor-pointer transition-colors ${
              activeTab === "stats" ? "text-emerald-500" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <BarChart3 className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold">Estadísticas</span>
            {activeTab === "stats" && (
              <span className="absolute bottom-[-4px] w-1 h-1 bg-emerald-500 rounded-full shadow-[0_0_8px_#10b981]"></span>
            )}
          </button>

          <button
            id="nav-btn-settings"
            onClick={() => setActiveTab("settings")}
            className={`flex flex-col items-center justify-center flex-1 h-full relative cursor-pointer transition-colors ${
              activeTab === "settings" ? "text-emerald-500" : "text-zinc-500 hover:text-zinc-300"
            }`}
          >
            <Settings className="w-5 h-5 mb-1" />
            <span className="text-[10px] font-bold">Ajustes</span>
            {activeTab === "settings" && (
              <span className="absolute bottom-[-4px] w-1 h-1 bg-emerald-500 rounded-full shadow-[0_0_8px_#10b981]"></span>
            )}
          </button>

        </nav>

        {/* ELEGANT MODAL RE-LOGIN FOR SUDDEN SINK EXPIRATIONS */}
        {sessionExpired && (
          <div id="reauth-modal-screen" className="absolute inset-0 bg-[#09090b]/90 backdrop-blur-md z-50 flex items-center justify-center p-6 animate-fadeIn">
            <div className="bg-zinc-900 border border-zinc-800/80 rounded-3xl p-6 w-full max-w-sm space-y-5 shadow-2xl relative">
              
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-2xl flex items-center justify-center mb-3">
                  <AlertOctagon className="w-6 h-6 animate-pulse" />
                </div>
                <h4 className="text-sm font-bold text-zinc-100 tracking-wide">Sesión Temporal Expirada</h4>
                <p className="text-xs text-zinc-500 mt-1.5 leading-relaxed">
                  La sincronización en la nube se ha pausado por seguridad. Tus transacciones locales están seguras y se subirán de inmediato en cuanto verifiques tu contraseña.
                </p>
              </div>

              <form onSubmit={handleReauth} className="space-y-4">
                <div className="space-y-1.5">
                  <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Usuario</span>
                  <div className="bg-zinc-800/40 py-2.5 px-4 rounded-xl text-xs text-zinc-300 border border-zinc-800/50 font-bold flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                    <span>{session.user?.username}</span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Contraseña</span>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-zinc-500 pointer-events-none">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type="password"
                      required
                      placeholder="Contraseña de acceso"
                      className="w-full pl-9 pr-4 py-2.5 bg-zinc-850 border border-zinc-800 rounded-xl focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 text-xs text-white"
                      value={reauthPassword}
                      onChange={(e) => setReauthPassword(e.target.value)}
                    />
                  </div>
                </div>

                {reauthError && (
                  <p className="text-[10px] text-rose-400 font-semibold">{reauthError}</p>
                )}

                <button
                  type="submit"
                  disabled={reauthLoading}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center shadow-lg shadow-emerald-950/20"
                >
                  {reauthLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Verificar Acceso & Sincronizar</span>
                  )}
                </button>

                <div className="flex flex-col gap-1.5 pt-2 border-t border-zinc-800/60">
                  <button
                    type="button"
                    onClick={() => {
                      setExpired(false);
                      setSessionExpired(false);
                    }}
                    className="w-full py-2 bg-zinc-800/80 hover:bg-zinc-850 text-zinc-300 text-[10px] font-bold rounded-xl border border-zinc-700/30 transition-all cursor-pointer flex items-center justify-center"
                  >
                    Permitir Modo Solo Local (Bypass)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      reloadAll();
                    }}
                    className="w-full py-2 text-rose-400 hover:text-rose-300 hover:bg-rose-500/5 text-[10px] font-bold rounded-xl transition-colors cursor-pointer flex items-center justify-center"
                  >
                    Cerrar Sesión (Cambiar de cuenta)
                  </button>
                </div>
              </form>

            </div>
          </div>
        )}

      </div>

    </div>
  );
}
