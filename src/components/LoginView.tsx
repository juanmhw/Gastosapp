/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from "react";
import { Lock, User, Wallet, Loader2, UserPlus, AlertCircle, Sparkles } from "lucide-react";
import { setAuthSession, downloadServerState } from "../db.ts";
import { loginWithGoogle } from "../firebase.ts";

interface LoginViewProps {
  onLoginSuccess: () => void;
}

export default function LoginView({ onLoginSuccess }: LoginViewProps) {
  const [isRegister, setIsRegister] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googling, setGoogling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Google Authentication handler
  const handleGoogleLogin = async () => {
    setError(null);
    setGoogling(true);
    try {
      const fbUser = await loginWithGoogle();
      if (!fbUser) throw new Error("Fallo al autenticar con Google.");

      const userId = fbUser.uid;
      const userName = fbUser.displayName || fbUser.email?.split("@")[0] || "Usuario G";

      setAuthSession({
        token: `google_fb_${userId}`,
        user: {
          id: userId,
          username: userName
        }
      });

      // Downstream existing records
      await downloadServerState(userId);
      onLoginSuccess();
    } catch (err: any) {
      console.error(err);
      setError(err.message || "Fallo al iniciar sesión con Google");
    } finally {
      setGoogling(false);
    }
  };

  // Traditional registration/login fallback code
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError("Por favor completa todos los campos");
      return;
    }

    setError(null);
    setSuccess(null);
    setLoading(true);

    const url = isRegister ? "/api/auth/register" : "/api/auth/login";

    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Algo salió mal durante la operación");
      }

      if (isRegister) {
        setSuccess("Cuenta registrada con éxito. Iniciando sesión...");
        setTimeout(() => {
          setIsRegister(false);
          setError(null);
          setLoading(false);
        }, 1500);
      } else {
        setAuthSession({
          token: data.token,
          user: data.user
        });

        // Pull any client-side records for this profile
        await downloadServerState(data.user.id);
        onLoginSuccess();
      }
    } catch (err: any) {
      setError(err.message || "Fallo al autenticar con el servidor");
    } finally {
      if (!isRegister) {
        setLoading(false);
      }
    }
  };

  return (
    <div id="login-container" className="min-h-screen bg-[#09090b] text-zinc-100 flex flex-col justify-center items-center px-4 font-sans">
      <div className="w-full max-w-sm bg-zinc-900 border border-zinc-800/85 rounded-3xl shadow-2xl overflow-hidden p-8 relative">
        
        {/* Decorative dynamic background glow */}
        <div className="absolute -top-16 -left-16 w-32 h-32 bg-emerald-500/5 opacity-40 rounded-full blur-3xl pointer-events-none"></div>
        <div className="absolute -bottom-16 -right-16 w-32 h-32 bg-emerald-700/5 opacity-40 rounded-full blur-3xl pointer-events-none"></div>

        <div className="flex flex-col items-center mb-6 relative">
          <div className="w-14 h-14 bg-zinc-950 border border-zinc-800 flex items-center justify-center mb-4 rounded-2xl shadow-lg shadow-emerald-950/10">
            <Wallet id="wallet-icon" className="w-6.5 h-6.5 text-emerald-500" />
          </div>
          <h1 id="app-title" className="text-2xl font-extrabold tracking-tight text-white mb-2">
            GastosApp
          </h1>
          <p id="app-subtitle" className="text-xs text-zinc-400 text-center px-2 leading-relaxed">
            Gestión inteligente de finanzas personales conectada en tiempo real con Firebase
          </p>
        </div>

        {/* GOOGLE CONNECTOR BUTTON - ENHANCED */}
        <div className="mb-6">
          <button
            id="google-connect-button"
            type="button"
            disabled={loading || googling}
            onClick={handleGoogleLogin}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-white hover:bg-neutral-100 text-neutral-900 font-extrabold text-xs tracking-wider uppercase rounded-xl transition-all cursor-pointer shadow-lg shadow-black/20 disabled:opacity-50"
          >
            {googling ? (
              <Loader2 className="w-4.5 h-4.5 animate-spin text-neutral-800" />
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#EA4335"
                    d="M12 5.04c1.66 0 3.2.57 4.38 1.69l3.27-3.27C17.67 1.48 14.98 1 12 1 7.23 1 3.23 3.73 1.34 7.69l3.86 3C6.15 7.69 8.85 5.04 12 5.04z"
                  />
                  <path
                    fill="#4285F4"
                    d="M23.45 12.3c0-.82-.07-1.61-.21-2.3H12v4.35h6.43c-.28 1.44-1.1 2.66-2.33 3.49l3.61 2.8c2.11-1.94 3.74-4.8 3.74-8.34z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.2 14.39c-.23-.69-.36-1.42-.36-2.19c0-.77.13-1.5.36-2.19l-3.86-3C.48 8.68 0 10.29 0 12c0 1.71.48 3.32 1.34 4.79l3.86-2.8z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c3.24 0 5.96-1.07 7.95-2.91l-3.61-2.8c-1.2.8-2.73 1.28-4.34 1.28c-3.15 0-5.85-2.65-6.8-5.65l-3.86 3C3.23 20.27 7.23 23 12 23z"
                  />
                </svg>
                <span className="flex items-center gap-1">Conectar con Google <Sparkles className="w-3.5 h-3.5 text-amber-500 animate-pulse" /></span>
              </>
            )}
          </button>
        </div>

        {/* Separator */}
        <div className="flex items-center gap-3 my-5">
          <div className="w-full h-px bg-zinc-800"></div>
          <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">o</span>
          <div className="w-full h-px bg-zinc-800"></div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-widest">
              Nombre de Usuario
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-500 pointer-events-none">
                <User className="w-4 h-4" />
              </span>
              <input
                id="username-input"
                type="text"
                className="w-full pl-10 pr-4 py-3 bg-zinc-950 border border-zinc-850 rounded-xl focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 text-zinc-100 text-xs transition-colors placeholder:text-zinc-700"
                placeholder="Ej. juan123"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading || googling}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-[9px] font-bold text-zinc-500 uppercase tracking-widest">
              Contraseña
            </label>
            <div className="relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-zinc-500 pointer-events-none">
                <Lock className="w-4 h-4" />
              </span>
              <input
                id="password-input"
                type="password"
                className="w-full pl-10 pr-4 py-3 bg-zinc-950 border border-zinc-850 rounded-xl focus:border-emerald-600 focus:outline-none focus:ring-1 focus:ring-emerald-600 text-zinc-100 text-xs transition-colors placeholder:text-zinc-700"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading || googling}
              />
            </div>
          </div>

          {error && (
            <div id="login-error" className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 p-3.5 rounded-xl text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{error}</span>
            </div>
          )}

          {success && (
            <div id="login-success" className="flex items-start gap-2 bg-emerald-500/15 border border-emerald-500/20 text-emerald-300 p-3.5 rounded-xl text-xs">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="font-medium">{success}</span>
            </div>
          )}

          <button
            id="submit-auth-btn"
            type="submit"
            disabled={loading || googling}
            className="w-full flex items-center justify-center py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs tracking-wider uppercase rounded-xl transition-all cursor-pointer shadow-lg shadow-emerald-950/15 disabled:opacity-50"
          >
            {loading ? (
              <Loader2 className="w-4.5 h-4.5 animate-spin mr-1.5" />
            ) : isRegister ? (
              <span className="flex items-center gap-1"><UserPlus className="w-4 h-4" /> Crear Cuenta</span>
            ) : (
              <span>Iniciar Sesión</span>
            )}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-zinc-850 text-center">
          <button
            id="toggle-auth-mode"
            type="button"
            className="text-[10px] text-emerald-500 hover:text-emerald-400 tracking-wider uppercase font-extrabold cursor-pointer transition-colors"
            onClick={() => {
              setIsRegister(!isRegister);
              setError(null);
              setSuccess(null);
            }}
            disabled={loading || googling}
          >
            {isRegister ? "¿Ya tienes una cuenta? Inicia Sesión" : "¿No tienes cuenta? Regístrate Aquí"}
          </button>
        </div>
      </div>
    </div>
  );
}
