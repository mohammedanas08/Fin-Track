import Dexie, { Table } from 'dexie';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Rec = { id: string; [key: string]: any };

export const TABLES = ['accounts', 'adjustments', 'categories', 'transactions', 'plans', 'events', 'items'] as const;
export type TableName = (typeof TABLES)[number];

/** All app data lives on this device in IndexedDB; nothing is sent anywhere. */
class LocalDb extends Dexie {
  accounts!: Table<Rec, string>;
  adjustments!: Table<Rec, string>;
  categories!: Table<Rec, string>;
  transactions!: Table<Rec, string>;
  plans!: Table<Rec, string>;
  events!: Table<Rec, string>;
  items!: Table<Rec, string>;
  constructor() {
    super('fintrack-local');
    this.version(1).stores({
      accounts: 'id',
      adjustments: 'id,account_id',
      categories: 'id,kind',
      transactions: 'id,account_id,type',
      plans: 'id,kind',
      events: 'id,plan_id',
      items: 'id,kind',
    });
  }
}

export const db = new LocalDb();

/** Ask the browser/WebView not to evict our data under storage pressure. */
export function requestPersistence() {
  try { void navigator.storage?.persist?.(); } catch { /* not supported */ }
}

export async function exportAll() {
  const tables: Record<string, Rec[]> = {};
  for (const t of TABLES) tables[t] = await db.table(t).toArray();
  return { app: 'fintrack', version: 1, exported_at: new Date().toISOString(), tables };
}

export async function importAll(backup: { app?: string; tables?: Record<string, Rec[]> }) {
  if (backup?.app !== 'fintrack' || !backup.tables) throw new Error('This file is not a FinTrack backup');
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABLES) {
      await db.table(t).clear();
      await db.table(t).bulkAdd(backup.tables![t] || []);
    }
  });
}

export async function clearAll() {
  await db.transaction('rw', db.tables, async () => {
    for (const t of TABLES) await db.table(t).clear();
  });
}
