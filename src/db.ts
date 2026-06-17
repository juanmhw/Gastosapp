/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Category,
  Account,
  Transaction,
  RecurrentMovement,
  MesadaLog,
  SyncQueueItem,
  AuthSession
} from "./types.ts";
import { db, auth, OperationType, handleFirestoreError } from "./firebase.ts";
import { onAuthStateChanged } from "firebase/auth";
import {
  doc,
  setDoc,
  deleteDoc,
  getDocs,
  collection,
  query,
  where,
  writeBatch
} from "firebase/firestore";

// A robust helper to wait for Firebase Auth to initialize before querying Firestore
export function waitForAuthInit(): Promise<any> {
  return new Promise((resolve) => {
    if (auth.currentUser) {
      resolve(auth.currentUser);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      unsubscribe();
      resolve(user);
    });
    // Timeout of 2.5 seconds to avoid hanging if the user is unauthenticated
    setTimeout(() => {
      unsubscribe();
      resolve(auth.currentUser);
    }, 2500);
  });
}

// ID generator for avoiding collisions
export function generateUUID(prefix: string = "id"): string {
  return `${prefix}_${Math.random().toString(36).substr(2, 9)}_${Date.now()}`;
}

// React subscriber list for data updates
let syncListeners: (() => void)[] = [];

export function subscribeToSyncChanges(listener: () => void) {
  syncListeners.push(listener);
  return () => {
    syncListeners = syncListeners.filter((l) => l !== listener);
  };
}

export function notifySyncUpdate() {
  syncListeners.forEach((l) => l());
}

// Connectivity wrappers (Dummy states preserved for UI component alignment)
export function setOfflineSimulation(offline: boolean) {
  localStorage.setItem("gastosapp_offline_sim", offline ? "true" : "false");
  notifySyncUpdate();
}

export function getOfflineSimulation(): boolean {
  return localStorage.getItem("gastosapp_offline_sim") === "true";
}

export function isDeviceOnline(): boolean {
  if (getOfflineSimulation()) return false;
  return typeof navigator !== "undefined" ? navigator.onLine : true;
}

function isGoogleLogin(): boolean {
  const session = getAuthSession();
  return !!session.token && (session.token.startsWith("google_fb_") || !!auth.currentUser);
}

async function pushToExpressAPI(entity: string, action: "insert" | "update" | "delete", payload: any) {
  const session = getAuthSession();
  if (!session.token) return;

  try {
    const response = await fetch("/api/sync", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${session.token}`
      },
      body: JSON.stringify({
        batch: [
          {
            id: payload.id || payload,
            entity,
            action,
            payload: action === "delete" ? {} : payload
          }
        ]
      })
    });
    
    if (!response.ok) {
      if (response.status === 401) {
        logout();
        return;
      }
      console.error(`Fallo de sincronización Express API (${entity}):`, await response.text());
    }
  } catch (error) {
    console.error(`Error al conectar con Express API de sincronización:`, error);
  }
}

async function writeDocHelper(collectionName: string, id: string, docData: any, pushToFirestore: boolean = true) {
  if (!pushToFirestore) return;
  if (isGoogleLogin()) {
    setDoc(doc(db, collectionName, id), docData).catch((err) => {
      handleFirestoreError(err, OperationType.WRITE, `${collectionName}/${id}`);
    });
  } else {
    await pushToExpressAPI(collectionName, "insert", docData);
  }
}

async function deleteDocHelper(collectionName: string, id: string) {
  if (isGoogleLogin()) {
    deleteDoc(doc(db, collectionName, id)).catch((err) => {
      handleFirestoreError(err, OperationType.DELETE, `${collectionName}/${id}`);
    });
  } else {
    await pushToExpressAPI(collectionName, "delete", id);
  }
}

// Default seeding categories
const DEFAULT_CATEGORIES = (userId: string): Category[] => [
  {
    id: generateUUID("cat"),
    user_id: userId,
    nombre: "Alimentos",
    icono: "Utensils",
    color: "#10b981", // Emerald
    presupuesto: 500,
    activo: true,
    tipo: "variable",
    gastos: ["Supermercado", "Restaurante", "Delivery", "Meriendas"],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: generateUUID("cat"),
    user_id: userId,
    nombre: "Vivienda",
    icono: "Home",
    color: "#3b82f6", // Blue
    presupuesto: 1200,
    activo: true,
    tipo: "fija",
    gastos: ["Alquiler", "Luz", "Agua", "Internet", "Gas"],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: generateUUID("cat"),
    user_id: userId,
    nombre: "Transporte",
    icono: "Car",
    color: "#f59e0b", // Amber
    presupuesto: 200,
    activo: true,
    tipo: "variable",
    gastos: ["Taxi / Uber", "Gasolina", "Pasajes", "Mantenimiento"],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: generateUUID("cat"),
    user_id: userId,
    nombre: "Entretenimiento",
    icono: "Sparkles",
    color: "#ec4899", // Pink
    presupuesto: 150,
    activo: true,
    tipo: "variable",
    gastos: ["Cine", "Cena / Salidas", "Karaoke", "Suscripciones"],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

// Localstorage local cache keys
const STORAGE_KEYS = {
  SESSION: "gastosapp_session",
  CATEGORIES: "gastosapp_categories",
  ACCOUNTS: "gastosapp_accounts",
  TRANSACTIONS: "gastosapp_transactions",
  RECURRENT: "gastosapp_recurrent_movements",
  MESADA_LOG: "gastosapp_mesada_log"
};

// --- AUTH & PORTABLE SESSION ENGINE ---
export function getAuthSession(): AuthSession {
  const data = localStorage.getItem(STORAGE_KEYS.SESSION);
  if (!data) return { token: null, user: null };
  try {
    return JSON.parse(data);
  } catch {
    return { token: null, user: null };
  }
}

export function setAuthSession(session: AuthSession) {
  localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
  if (session.user) {
    const cats = getLocalCategoriesRaw(session.user.id);
    if (cats.length === 0) {
      const seeded = DEFAULT_CATEGORIES(session.user.id);
      seeded.forEach(c => saveCategoryLocal(c, false));
    }
  }
  notifySyncUpdate();
}

export function isSessionExpired(): boolean {
  return false; // No more mock session locks
}

export function setSessionExpired(expired: boolean) {}

export function logout() {
  localStorage.removeItem(STORAGE_KEYS.SESSION);
  notifySyncUpdate();
}

// --- LOCAL ADAPTERS (WITH SYNCED ASYNC BACKENDS TO FIRESTORE) ---
function getLocalData<T>(key: string): T[] {
  const data = localStorage.getItem(key);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
}

function saveLocalData<T>(key: string, data: T[]) {
  localStorage.setItem(key, JSON.stringify(data));
}

// CATEGORIES
function getLocalCategoriesRaw(userId: string): Category[] {
  return getLocalData<Category>(STORAGE_KEYS.CATEGORIES).filter(c => c.user_id === userId);
}

export function getCategories(userId: string): Category[] {
  return getLocalCategoriesRaw(userId).filter(c => !c.deleted);
}

export function saveCategoryLocal(category: Category, pushToFirestore: boolean = true) {
  const all = getLocalData<Category>(STORAGE_KEYS.CATEGORIES);
  const index = all.findIndex(c => c.id === category.id);

  const updatedCategory = {
    ...category,
    updated_at: new Date().toISOString()
  };

  if (index >= 0) {
    all[index] = updatedCategory;
  } else {
    all.push(updatedCategory);
  }

  saveLocalData(STORAGE_KEYS.CATEGORIES, all);

  if (pushToFirestore) {
    writeDocHelper("categories", category.id, updatedCategory, pushToFirestore);
  }
  notifySyncUpdate();
}

export function deleteCategoryLocal(id: string, userId: string) {
  const all = getLocalData<Category>(STORAGE_KEYS.CATEGORIES);
  const index = all.findIndex(c => c.id === id && c.user_id === userId);
  if (index >= 0) {
    all.splice(index, 1);
    saveLocalData(STORAGE_KEYS.CATEGORIES, all);
    
    deleteDocHelper("categories", id);
    notifySyncUpdate();
  }
}

// ACCOUNTS
export function getAccounts(userId: string): Account[] {
  return getLocalData<Account>(STORAGE_KEYS.ACCOUNTS).filter(a => a.user_id === userId && !a.deleted);
}

export function saveAccountLocal(account: Account, pushToFirestore: boolean = true) {
  const all = getLocalData<Account>(STORAGE_KEYS.ACCOUNTS);
  const index = all.findIndex(a => a.id === account.id);
  const oldAccount = index >= 0 ? all[index] : null;

  const updatedAccount = {
    ...account,
    updated_at: new Date().toISOString()
  };

  if (index >= 0) {
    all[index] = updatedAccount;
  } else {
    all.push(updatedAccount);
  }

  saveLocalData(STORAGE_KEYS.ACCOUNTS, all);

  // Sync related transactions if edited
  if (oldAccount) {
    const txs = getLocalData<Transaction>(STORAGE_KEYS.TRANSACTIONS);
    let txsChanged = false;

    txs.forEach((tx) => {
      if (!tx.deleted && tx.account_id === account.id && tx.tipo === "income") {
        let txUpdated = false;

        // If transaction amount matched the old account amount, update to the new amount
        if (tx.monto === oldAccount.monto) {
          tx.monto = account.monto;
          txUpdated = true;
        }

        // Keep labels synced perfectly
        const autoOldLabel = `Cobro automático: ${oldAccount.nombre}`;
        const autoOldLabelAlt = `Cobro fuente de capital: ${oldAccount.nombre}`;
        
        if (tx.nota === autoOldLabel) {
          tx.nota = `Cobro automático: ${account.nombre}`;
          txUpdated = true;
        } else if (tx.nota === autoOldLabelAlt) {
          tx.nota = `Cobro fuente de capital: ${account.nombre}`;
          txUpdated = true;
        } else if (tx.nota && tx.nota.includes(oldAccount.nombre)) {
          tx.nota = tx.nota.replace(oldAccount.nombre, account.nombre);
          txUpdated = true;
        }

        if (txUpdated) {
          tx.updated_at = new Date().toISOString();
          txsChanged = true;
          if (pushToFirestore) {
            writeDocHelper("transactions", tx.id, tx, pushToFirestore);
          }
        }
      }
    });

    if (txsChanged) {
      saveLocalData(STORAGE_KEYS.TRANSACTIONS, txs);
    }
  }

  if (pushToFirestore) {
    writeDocHelper("accounts", account.id, updatedAccount, pushToFirestore);
  }
  notifySyncUpdate();
}

export function deleteAccountLocal(id: string, userId: string) {
  const all = getLocalData<Account>(STORAGE_KEYS.ACCOUNTS);
  const index = all.findIndex(a => a.id === id && a.user_id === userId);
  if (index >= 0) {
    all.splice(index, 1);
    saveLocalData(STORAGE_KEYS.ACCOUNTS, all);

    deleteDocHelper("accounts", id);
    notifySyncUpdate();
  }
}

// TRANSACTIONS
export function getTransactions(userId: string): Transaction[] {
  const all = getLocalData<Transaction>(STORAGE_KEYS.TRANSACTIONS);
  let changed = false;

  // Sanitize double entries
  const seenMesadas = new Set<string>();
  const seenAutoAccounts = new Set<string>();

  for (let i = all.length - 1; i >= 0; i--) {
    const t = all[i];
    if (t.user_id !== userId || t.deleted) continue;

    if (t.tipo === "income" && t.metadata) {
      if (t.metadata.recurrent_id && t.metadata.date) {
        const key = `${t.metadata.recurrent_id}_${t.metadata.date}`;
        if (seenMesadas.has(key)) {
          all.splice(i, 1);
          changed = true;
        } else {
          seenMesadas.add(key);
        }
      } else if (t.metadata.auto_account && t.metadata.account_id && t.occurred_at) {
        const yearMonth = new Date(t.occurred_at).toISOString().substring(0, 7);
        const key = `${t.metadata.account_id}_${yearMonth}`;
        if (seenAutoAccounts.has(key)) {
          all.splice(i, 1);
          changed = true;
        } else {
          seenAutoAccounts.add(key);
        }
      }
    }
  }

  // Auto-collect months budget/capital source
  const accounts = getAccounts(userId).filter(a => a.activo);
  const currentYearMonth = new Date().toISOString().substring(0, 7);

  accounts.forEach((account) => {
    // Only auto-collect monthly capital sources to avoid flooding for daily/weekly which are manually toggled
    if (account.frequency !== "monthly") return;

    const hasAnyRecord = all.some((t) => {
      if (t.deleted || t.user_id !== userId || t.account_id !== account.id) return false;
      const tYearMonth = t.occurred_at ? new Date(t.occurred_at).toISOString().substring(0, 7) : "";
      return tYearMonth === currentYearMonth;
    });

    if (!hasAnyRecord) {
      const newTx: Transaction = {
        id: generateUUID("tx"),
        user_id: userId,
        category_id: null,
        account_id: account.id,
        tipo: "income",
        monto: account.monto,
        moneda: "BOB",
        occurred_at: new Date().toISOString(),
        nota: `Cobro automático: ${account.nombre}`,
        metadata: {
          auto_account: true,
          account_id: account.id
        },
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };
      all.push(newTx);
      changed = true;
      
      // Async set
      writeDocHelper("transactions", newTx.id, newTx);
    }
  });

  if (changed) {
    saveLocalData(STORAGE_KEYS.TRANSACTIONS, all);
  }

  return all.filter((t) => t.user_id === userId && !t.deleted);
}

export function saveTransactionLocal(transaction: Transaction, pushToFirestore: boolean = true) {
  const all = getLocalData<Transaction>(STORAGE_KEYS.TRANSACTIONS);
  let index = all.findIndex((t) => t.id === transaction.id);

  if (
    index < 0 &&
    transaction.metadata &&
    transaction.metadata.recurrent_id &&
    transaction.metadata.date
  ) {
    index = all.findIndex(
      (t) =>
        !t.deleted &&
        t.tipo === "income" &&
        t.metadata &&
        t.metadata.recurrent_id === transaction.metadata?.recurrent_id &&
        t.metadata.date === transaction.metadata?.date
    );
  }

  if (
    index < 0 &&
    transaction.metadata &&
    transaction.metadata.auto_account &&
    transaction.metadata.account_id
  ) {
    const txYearMonth = transaction.occurred_at
      ? new Date(transaction.occurred_at).toISOString().substring(0, 7)
      : "";
    index = all.findIndex((t) => {
      if (
        t.deleted ||
        t.tipo !== "income" ||
        !t.metadata ||
        !t.metadata.auto_account ||
        t.metadata.account_id !== transaction.metadata?.account_id
      ) {
        return false;
      }
      const existingYearMonth = t.occurred_at
        ? new Date(t.occurred_at).toISOString().substring(0, 7)
        : "";
      return existingYearMonth === txYearMonth;
    });
  }

  const updatedTransaction = {
    ...transaction,
    updated_at: new Date().toISOString()
  };

  if (index >= 0) {
    updatedTransaction.id = all[index].id;
    all[index] = updatedTransaction;
  } else {
    all.push(updatedTransaction);
  }

  saveLocalData(STORAGE_KEYS.TRANSACTIONS, all);

  if (pushToFirestore) {
    writeDocHelper("transactions", updatedTransaction.id, updatedTransaction, pushToFirestore);
  }
  notifySyncUpdate();
}

export function deleteTransactionLocal(id: string, userId: string) {
  const all = getLocalData<Transaction>(STORAGE_KEYS.TRANSACTIONS);
  const index = all.findIndex((t) => t.id === id && t.user_id === userId);
  if (index >= 0) {
    all.splice(index, 1);
    saveLocalData(STORAGE_KEYS.TRANSACTIONS, all);

    deleteDocHelper("transactions", id);
    notifySyncUpdate();
  }
}

// RECURRENT MOVEMENTS
export function getRecurrentMovements(userId: string): RecurrentMovement[] {
  return getLocalData<RecurrentMovement>(STORAGE_KEYS.RECURRENT).filter(
    (r) => r.user_id === userId && !r.deleted
  );
}

export function saveRecurrentMovementLocal(movement: RecurrentMovement, pushToFirestore: boolean = true) {
  const all = getLocalData<RecurrentMovement>(STORAGE_KEYS.RECURRENT);
  const index = all.findIndex((r) => r.id === movement.id);
  const oldRecurrent = index >= 0 ? all[index ] : null;

  const updatedMovement = {
    ...movement,
    updated_at: new Date().toISOString()
  };

  if (index >= 0) {
    all[index] = updatedMovement;
  } else {
    all.push(updatedMovement);
  }

  saveLocalData(STORAGE_KEYS.RECURRENT, all);

  // Sync related logs and transactions if edited
  if (oldRecurrent) {
    // 1. Sync recurrent logs (mesadas)
    const logs = getLocalData<MesadaLog>(STORAGE_KEYS.MESADA_LOG);
    let logsChanged = false;

    logs.forEach((log) => {
      if (!log.deleted && log.recurrent_id === movement.id) {
        let logUpdated = false;
        if (log.status === "received" && log.monto === oldRecurrent.monto) {
          log.monto = movement.monto;
          logUpdated = true;
        }
        if (logUpdated) {
          log.updated_at = new Date().toISOString();
          logsChanged = true;
          if (pushToFirestore) {
            writeDocHelper("mesada_log", log.id, log, pushToFirestore);
          }
        }
      }
    });

    if (logsChanged) {
      saveLocalData(STORAGE_KEYS.MESADA_LOG, logs);
    }

    // 2. Sync associated transactions
    const txs = getLocalData<Transaction>(STORAGE_KEYS.TRANSACTIONS);
    let txsChanged = false;

    txs.forEach((tx) => {
      if (!tx.deleted && tx.tipo === "income" && tx.metadata && tx.metadata.recurrent_id === movement.id) {
        let txUpdated = false;
        
        if (tx.monto === oldRecurrent.monto) {
          tx.monto = movement.monto;
          txUpdated = true;
        }

        const oldPrefix = `Cobro mesada: ${oldRecurrent.nombre}`;
        if (tx.nota === oldPrefix || tx.nota.startsWith(`Cobro mesada: ${oldRecurrent.nombre}`)) {
          const suffixIndex = tx.nota.indexOf("(");
          const suffix = suffixIndex !== -1 ? " " + tx.nota.slice(suffixIndex) : "";
          tx.nota = `Cobro mesada: ${movement.nombre.trim()}${suffix}`;
          txUpdated = true;
        }

        if (txUpdated) {
          tx.updated_at = new Date().toISOString();
          txsChanged = true;
          if (pushToFirestore) {
            writeDocHelper("transactions", tx.id, tx, pushToFirestore);
          }
        }
      }
    });

    if (txsChanged) {
      saveLocalData(STORAGE_KEYS.TRANSACTIONS, txs);
    }
  }

  if (pushToFirestore) {
    writeDocHelper("recurrent_movements", movement.id, updatedMovement, pushToFirestore);
  }
  notifySyncUpdate();
}

export function deleteRecurrentMovementLocal(id: string, userId: string) {
  const all = getLocalData<RecurrentMovement>(STORAGE_KEYS.RECURRENT);
  const index = all.findIndex((r) => r.id === id && r.user_id === userId);
  if (index >= 0) {
    all.splice(index, 1);
    saveLocalData(STORAGE_KEYS.RECURRENT, all);

    deleteDocHelper("recurrent_movements", id);
    notifySyncUpdate();
  }
}

// MESADA LOGS
export function getMesadaLogs(userId: string): MesadaLog[] {
  const all = getLocalData<MesadaLog>(STORAGE_KEYS.MESADA_LOG);
  let changed = false;

  const seenLogs = new Set<string>();
  for (let i = all.length - 1; i >= 0; i--) {
    const l = all[i];
    if (l.user_id !== userId || l.deleted) continue;

    const key = `${l.recurrent_id}_${l.date}`;
    if (seenLogs.has(key)) {
      all.splice(i, 1);
      changed = true;
    } else {
      seenLogs.add(key);
    }
  }

  if (changed) {
    saveLocalData(STORAGE_KEYS.MESADA_LOG, all);
  }

  return all.filter((l) => l.user_id === userId && !l.deleted);
}

export function saveMesadaLogLocal(log: MesadaLog, pushToFirestore: boolean = true) {
  const all = getLocalData<MesadaLog>(STORAGE_KEYS.MESADA_LOG);
  let index = all.findIndex((l) => l.id === log.id);

  if (index < 0) {
    index = all.findIndex(
      (l) => l.recurrent_id === log.recurrent_id && l.date === log.date && !l.deleted
    );
  }

  const updatedLog = {
    ...log,
    updated_at: new Date().toISOString()
  };

  if (index >= 0) {
    updatedLog.id = all[index].id;
    all[index] = updatedLog;
  } else {
    all.push(updatedLog);
  }

  saveLocalData(STORAGE_KEYS.MESADA_LOG, all);

  if (pushToFirestore) {
    writeDocHelper("mesada_log", updatedLog.id, updatedLog, pushToFirestore);
  }
  notifySyncUpdate();
}

// --- SYNC QUEUE SHIMS (To maintain compatibility with view scripts and linting) ---
export function getSyncQueue(): SyncQueueItem[] {
  return [];
}
export function retryDeadQueueItems() {}
export function clearDeadQueueItems() {}
export function deleteQueueItem(queueId: string) {}
export function triggerBackgroundSync() {}
export function getDeviceId(): string {
  return "firebase-device";
}

// --- CORE FINANCIAL STAT OPERATIONS ---
export function getDaysInCurrentMonth(): number {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
}

export function calculateMonthlyEquivalent(
  frequency: "daily" | "weekly" | "monthly" | "once",
  monto: number,
  daysOfWeekCount: number = 0
): number {
  const normalizedMonto = Number(monto) || 0;
  switch (frequency) {
    case "daily":
      return normalizedMonto * getDaysInCurrentMonth();
    case "weekly": {
      const multiplier = daysOfWeekCount > 0 ? daysOfWeekCount : 1;
      return normalizedMonto * (52 / 12) * multiplier;
    }
    case "monthly":
      return normalizedMonto;
    case "once":
    default:
      return normalizedMonto;
  }
}

// --- DOWNSTREAMING REAL CORES ENGINE ---
export async function downloadServerState(userId: string, token?: string): Promise<boolean> {
  const sessionToken = token || getAuthSession().token;
  
  if (sessionToken && !sessionToken.startsWith("google_fb_")) {
    try {
      const response = await fetch("/api/sync/fetch", {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${sessionToken}`
        }
      });
      if (!response.ok) {
        if (response.status === 401) {
          logout();
          return false;
        }
        throw new Error(await response.text());
      }
      const data = await response.json();
      
      saveLocalData(STORAGE_KEYS.CATEGORIES, data.categories || []);
      saveLocalData(STORAGE_KEYS.ACCOUNTS, data.accounts || []);
      saveLocalData(STORAGE_KEYS.TRANSACTIONS, data.transactions || []);
      saveLocalData(STORAGE_KEYS.RECURRENT, data.recurrent_movements || []);
      saveLocalData(STORAGE_KEYS.MESADA_LOG, data.mesada_log || []);
      
      // Default Seeding if we pulled absolutely nothing
      if ((data.categories || []).length === 0) {
        const seeded = DEFAULT_CATEGORIES(userId);
        saveLocalData(STORAGE_KEYS.CATEGORIES, seeded);
        for (const cat of seeded) {
          await writeDocHelper("categories", cat.id, cat);
        }
      }
      
      notifySyncUpdate();
      return true;
    } catch (e) {
      console.error("Fallo al descargar el estado de Express API:", e);
      return false;
    }
  }

  try {
    // Wait for the Firebase Auth system to initialize if we need to load from Firestore.
    // If auth is still null, we wait for it to be set by Firebase Auth.
    if (!auth.currentUser) {
      const user = await waitForAuthInit();
      if (!user) {
        console.warn("Retrying state download later: Firebase Auth is not yet initialized or authenticated.");
        return false;
      }
    }

    // 1. Fetch Categories
    const catsSnap = await getDocs(query(collection(db, "categories"), where("user_id", "==", userId)));
    const cats = catsSnap.docs.map(doc => doc.data() as Category);
    saveLocalData(STORAGE_KEYS.CATEGORIES, cats);

    // 2. Fetch Accounts
    const accsSnap = await getDocs(query(collection(db, "accounts"), where("user_id", "==", userId)));
    const accs = accsSnap.docs.map(doc => doc.data() as Account);
    saveLocalData(STORAGE_KEYS.ACCOUNTS, accs);

    // 3. Fetch Transactions
    const txsSnap = await getDocs(query(collection(db, "transactions"), where("user_id", "==", userId)));
    const txs = txsSnap.docs.map(doc => doc.data() as Transaction);
    saveLocalData(STORAGE_KEYS.TRANSACTIONS, txs);

    // 4. Fetch Recurrent Movements
    const recsSnap = await getDocs(query(collection(db, "recurrent_movements"), where("user_id", "==", userId)));
    const recs = recsSnap.docs.map(doc => doc.data() as RecurrentMovement);
    saveLocalData(STORAGE_KEYS.RECURRENT, recs);

    // 5. Fetch Mesada Logs
    const logsSnap = await getDocs(query(collection(db, "mesada_log"), where("user_id", "==", userId)));
    const logs = logsSnap.docs.map(doc => doc.data() as MesadaLog);
    saveLocalData(STORAGE_KEYS.MESADA_LOG, logs);

    // Seeding if we pulled absolutely nothing
    if (cats.length === 0) {
      const seeded = DEFAULT_CATEGORIES(userId);
      for (const cat of seeded) {
        await setDoc(doc(db, "categories", cat.id), cat);
      }
      saveLocalData(STORAGE_KEYS.CATEGORIES, seeded);
    }

    notifySyncUpdate();
    return true;
  } catch (e) {
    console.error("Fallo al descargar el estado de Firestore:", e);
    return false;
  }
}

// --- RESET ALL DATA (START FROM Scratch) ---
export async function resetAllData(userId: string) {
  // Wipe locally first
  localStorage.removeItem(STORAGE_KEYS.CATEGORIES);
  localStorage.removeItem(STORAGE_KEYS.ACCOUNTS);
  localStorage.removeItem(STORAGE_KEYS.TRANSACTIONS);
  localStorage.removeItem(STORAGE_KEYS.RECURRENT);
  localStorage.removeItem(STORAGE_KEYS.MESADA_LOG);

  const sessionToken = getAuthSession().token;
  if (sessionToken && !sessionToken.startsWith("google_fb_")) {
    try {
      const response = await fetch("/api/sync/fetch", {
        method: "GET",
        headers: { "Authorization": `Bearer ${sessionToken}` }
      });
      if (response.ok) {
        const data = await response.json();
        const batch: any[] = [];
        const entities = ["categories", "accounts", "transactions", "recurrent_movements", "mesada_log"];
        for (const ent of entities) {
          const items = data[ent] || [];
          for (const item of items) {
            batch.push({ id: item.id, entity: ent, action: "delete" });
          }
        }
        if (batch.length > 0) {
          await fetch("/api/sync", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${sessionToken}`
            },
            body: JSON.stringify({ batch })
          });
        }
      }
    } catch (e) {
      console.error("Fallo al reiniciar el estado en Express API:", e);
    }

    const seeded = DEFAULT_CATEGORIES(userId);
    saveLocalData(STORAGE_KEYS.CATEGORIES, seeded);
    for (const cat of seeded) {
      await writeDocHelper("categories", cat.id, cat);
    }
    notifySyncUpdate();
    return;
  }

  try {
    const list = ["categories", "accounts", "transactions", "recurrent_movements", "mesada_log"];
    for (const coll of list) {
      const q = query(collection(db, coll), where("user_id", "==", userId));
      const snap = await getDocs(q);
      const batch = writeBatch(db);
      snap.docs.forEach((doc) => {
        batch.delete(doc.ref);
      });
      await batch.commit();
    }
  } catch (err) {
    console.error("Fallo eliminando de Firestore:", err);
  }

  // Seed default categories for a beautiful beginning
  const seeded = DEFAULT_CATEGORIES(userId);
  saveLocalData(STORAGE_KEYS.CATEGORIES, seeded);
  for (const cat of seeded) {
    await setDoc(doc(db, "categories", cat.id), cat);
  }

  notifySyncUpdate();
}
