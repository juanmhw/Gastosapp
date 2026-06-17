import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";

const app = express();
const PORT = 3000;
const DB_FILE = path.join(process.cwd(), "server_db.json");

app.use(express.json({ limit: "50mb" }));

// Helper to load/save server-side database
interface ServerUserData {
  id: string;
  username: string;
  passwordHash: string;
}

interface ServerDB {
  users: Record<string, ServerUserData>; // userId -> data
  categories: Record<string, Record<string, any>>; // userId -> (id -> data)
  accounts: Record<string, Record<string, any>>; // userId -> (id -> data)
  transactions: Record<string, Record<string, any>>; // userId -> (id -> data)
  recurrent_movements: Record<string, Record<string, any>>; // userId -> (id -> data)
  mesada_log: Record<string, Record<string, any>>; // userId -> (id -> data)
  client_sync_logs: any[];
}

function initDB(): ServerDB {
  if (fs.existsSync(DB_FILE)) {
    try {
      return JSON.parse(fs.readFileSync(DB_FILE, "utf-8"));
    } catch (e) {
      console.error("Error reading database file, resetting:", e);
    }
  }
  const defaultDB: ServerDB = {
    users: {},
    categories: {},
    accounts: {},
    transactions: {},
    recurrent_movements: {},
    mesada_log: {},
    client_sync_logs: []
  };
  fs.writeFileSync(DB_FILE, JSON.stringify(defaultDB, null, 2), "utf-8");
  return defaultDB;
}

function saveDB(db: ServerDB) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), "utf-8");
}

let db = initDB();

// Route: User registration
app.post("/api/auth/register", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Nombre de usuario y contraseña son requeridos" });
  }

  const existingUser = Object.values(db.users).find((u) => u.username.toLowerCase() === username.toLowerCase());
  if (existingUser) {
    return res.status(400).json({ error: "El nombre de usuario ya está registrado" });
  }

  const userId = "user_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now();
  const newUser: ServerUserData = {
    id: userId,
    username,
    passwordHash: password // In real app, hash it, but here simple plain text or simple encoding is fine
  };

  db.users[userId] = newUser;
  db.categories[userId] = {};
  db.accounts[userId] = {};
  db.transactions[userId] = {};
  db.recurrent_movements[userId] = {};
  db.mesada_log[userId] = {};

  saveDB(db);
  res.json({ message: "Usuario registrado con éxito", user: { id: userId, username } });
});

// Route: User login
app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: "Nombre de usuario y contraseña son requeridos" });
  }

  const user = Object.values(db.users).find(
    (u) => u.username.toLowerCase() === username.toLowerCase() && u.passwordHash === password
  );

  if (!user) {
    return res.status(401).json({ error: "Credenciales incorrectas" });
  }

  // Create a simple token with a cleaner delimiter to avoid conflicts with user IDs containing underscores
  const token = `token:::${user.id}:::${Date.now()}`;
  res.json({
    message: "Sesión iniciada con éxito",
    token,
    user: { id: user.id, username: user.username }
  });
});

// Row-level Auth Middleware
function requireAuth(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "No autorizado. Token faltante." });
  }
  const token = authHeader.split(" ")[1];
  
  let userId = "";

  // Support both the new delimiter (:::) and old delimiter (_) to prevent active user logouts
  if (token.startsWith("token:::")) {
    const parts = token.split(":::");
    if (parts.length >= 3) {
      userId = parts[1];
    }
  } else if (token.startsWith("token_")) {
    const withoutPrefix = token.substring(6); // remove "token_"
    const lastUnderscoreIndex = withoutPrefix.lastIndexOf("_");
    if (lastUnderscoreIndex !== -1) {
      userId = withoutPrefix.substring(0, lastUnderscoreIndex);
    }
  }

  if (!userId || !db.users[userId]) {
    return res.status(401).json({ error: "Usuario de token no existe" });
  }
  req.userId = userId;
  next();
}

// Route: Synchronize custom batch of mutations
app.post("/api/sync", requireAuth, (req: any, res: any) => {
  const { batch } = req.body;
  const userId = req.userId;

  if (!batch || !Array.isArray(batch)) {
    return res.status(400).json({ error: "El lote (batch) es requerido y debe ser un array" });
  }

  const syncedIds: string[] = [];
  const errors: { id: string; error: string }[] = [];

  // Ensure the user sub-objects are initialized
  if (!db.categories[userId]) db.categories[userId] = {};
  if (!db.accounts[userId]) db.accounts[userId] = {};
  if (!db.transactions[userId]) db.transactions[userId] = {};
  if (!db.recurrent_movements[userId]) db.recurrent_movements[userId] = {};
  if (!db.mesada_log[userId]) db.mesada_log[userId] = {};

  for (const item of batch) {
    const { id, entity, action, payload } = item;

    if (!id || !entity || !action) {
      errors.push({ id: id || "unknown", error: "Campos requeridos faltantes: id, entity, action" });
      continue;
    }

    // Supported entities on server
    const validEntities = ["categories", "accounts", "transactions", "recurrent_movements", "mesada_log"];
    if (!validEntities.includes(entity)) {
      errors.push({ id, error: `Entidad no soportada: ${entity}` });
      continue;
    }

    const collection = (db as any)[entity][userId];

    if (action === "delete") {
      // Physical deletion on server
      if (collection[id]) {
        delete collection[id];
      }
      syncedIds.push(id);
    } else if (action === "insert" || action === "update") {
      const serverItem = collection[id];

      // Last-Write-Wins (LWW) conflict resolution logic
      if (serverItem) {
        const clientUpdated = new Date(payload.updated_at || 0).getTime();
        const serverUpdated = new Date(serverItem.updated_at || 0).getTime();

        if (clientUpdated >= serverUpdated) {
          // Client has equal or newer timestamp, overwrite
          collection[id] = { ...payload, user_id: userId };
          syncedIds.push(id);
        } else {
          // Server is newer. The client will eventually download this, or for now, we confirm sync
          // of client so queue elements are flushed, but the client will see server as master if it polls.
          // We count it as synchronized to clear the client queue, but wait, LWW is applied.
          syncedIds.push(id);
        }
      } else {
        // Safe insert
        collection[id] = { ...payload, user_id: userId };
        syncedIds.push(id);
      }
    } else {
      errors.push({ id, error: `Acción desconocida: ${action}` });
    }
  }

  saveDB(db);

  res.json({
    success: true,
    syncedIds,
    errors
  });
});

// Route: Save client audits (telemetry)
app.post("/api/sync/telemetry", requireAuth, (req: any, res: any) => {
  const { device_id, items_synced, errors_logged, client_version } = req.body;
  const userId = req.userId;

  const logEntry = {
    id: "log_" + Math.random().toString(36).substr(2, 9) + "_" + Date.now(),
    user_id: userId,
    device_id: device_id || "unknown",
    items_synced: parseInt(items_synced, 10) || 0,
    errors_logged: parseInt(errors_logged, 10) || 0,
    client_version: client_version || "1.0",
    created_at: new Date().toISOString()
  };

  db.client_sync_logs.push(logEntry);
  saveDB(db);

  res.json({ success: true, logEntry });
});

// Route: Get current sync state of user (to download newer things)
app.get("/api/sync/fetch", requireAuth, (req: any, res: any) => {
  const userId = req.userId;
  res.json({
    categories: Object.values(db.categories[userId] || {}),
    accounts: Object.values(db.accounts[userId] || {}),
    transactions: Object.values(db.transactions[userId] || {}),
    recurrent_movements: Object.values(db.recurrent_movements[userId] || {}),
    mesada_log: Object.values(db.mesada_log[userId] || {}),
  });
});

// Vite setup and spa serving
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`GastosApp Server loaded at http://0.0.0.0:${PORT}`);
  });
}

startServer();
