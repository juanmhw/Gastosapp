/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface LocalControlFields {
  dirty?: boolean;      // needs synchronization
  deleted?: boolean;    // logical soft deletion flags
  is_dead?: boolean;    // sync irrecoverable fail
}

export interface Category extends LocalControlFields {
  id: string;
  user_id: string;
  nombre: string;
  icono: string;
  color: string;
  presupuesto?: number;
  activo: boolean;
  tipo: 'variable' | 'fija' | 'ahorro';
  gastos?: string[]; // Sub-expense items (e.g. ['cine', 'teatro', 'karaoke'])
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Account extends LocalControlFields {
  id: string;
  user_id: string;
  nombre: string;
  kind: 'mesada' | 'salario' | 'otro';
  monto: number;
  frequency: 'daily' | 'weekly' | 'monthly' | 'once';
  activo: boolean;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface Transaction extends LocalControlFields {
  id: string;
  user_id: string;
  category_id?: string | null;
  account_id?: string | null;
  tipo: 'expense' | 'income';
  monto: number;
  moneda: string; // BOB default
  occurred_at: string;
  nota?: string;
  gasto_item?: string; // Sub-gasto / selected item from category
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface RecurrentMovement extends LocalControlFields {
  id: string;
  user_id: string;
  account_id?: string | null;
  nombre: string;
  monto: number;
  frequency: 'daily' | 'weekly' | 'monthly';
  days_of_week: number[]; // 0-6
  day_of_month: number;   // 1-31 (or 32 for end of month)
  next_run?: string;
  activo: boolean;
  metadata?: Record<string, any>;
  created_at: string;
  updated_at: string;
}

export interface MesadaLog extends LocalControlFields {
  id: string;
  recurrent_id: string;
  user_id: string;
  date: string; // YYYY-MM-DD
  status: 'expected' | 'received' | 'missed';
  monto: number;
  nota?: string;
  created_at: string;
  updated_at: string;
}

export interface SyncQueueItem {
  id: string;
  entity: 'categories' | 'accounts' | 'transactions' | 'recurrent_movements' | 'mesada_log';
  local_id: string;
  action: 'insert' | 'update' | 'delete';
  payload: any;
  attempt_count: number;
  is_dead: boolean;
  last_error?: string;
  created_at: string;
}

export interface AuthSession {
  token: string | null;
  user: {
    id: string;
    username: string;
  } | null;
}


