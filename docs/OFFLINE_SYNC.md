# FinTrack Offline-First Architecture & Sync Design

> **Document Version:** 1.0  
> **Last Updated:** 2026-11-29  
> **Scope:** Complete offline-first PWA architecture including Service Workers, IndexedDB, sync queue, conflict resolution, and background sync.

---

## Table of Contents

1. [Overview & Goals](#1-overview--goals)
2. [Service Worker Strategy](#2-service-worker-strategy)
3. [IndexedDB Schema via Dexie.js](#3-indexeddb-schema-via-dexiejs)
4. [Sync Queue Design](#4-sync-queue-design)
5. [Online / Offline Detection & UI Indicators](#5-online--offline-detection--ui-indicators)
6. [Conflict Resolution Strategy](#6-conflict-resolution-strategy)
7. [Sync Algorithm](#7-sync-algorithm)
8. [PWA Installation Flow](#8-pwa-installation-flow)
9. [Background Sync API](#9-background-sync-api)
10. [Data Freshness Indicators in UI](#10-data-freshness-indicators-in-ui)
11. [Sync State Machine](#11-sync-state-machine)
12. [Edge Cases](#12-edge-cases)
13. [Implementation Reference](#13-implementation-reference)
14. [Testing Offline Behavior](#14-testing-offline-behavior)

---

## 1. Overview & Goals

FinTrack is designed as an **offline-first** progressive web application. Users must be able to record transactions, review their balances, and view budgets even when completely disconnected from the internet — a critical requirement for Indian users who may experience intermittent mobile connectivity.

### 1.1 Offline-First Principles

| Principle | Description |
|-----------|-------------|
| **Local first** | All reads and writes hit the local IndexedDB first |
| **Optimistic UI** | UI reflects local state immediately without waiting for server confirmation |
| **Eventual consistency** | Server is the source of truth; local changes queue up and sync when possible |
| **Graceful degradation** | Features that require server (e.g., PDF exports) show a helpful offline message |
| **Transparent sync** | Users always know whether their data is synced or pending |

### 1.2 Architecture Summary

```
┌─────────────────────────────────────────────────────────────────┐
│                        React UI Layer                           │
│  (reads from IndexedDB via Dexie.js, writes to sync queue)      │
└────────────────────────┬────────────────────────────────────────┘
                         │  Dexie.js API
┌────────────────────────▼────────────────────────────────────────┐
│                     IndexedDB (Dexie.js)                        │
│  transactions | accounts | categories | budgets | savings       │
│  borrowed_lent | sync_queue | meta                              │
└────────────────────────┬────────────────────────────────────────┘
                         │  Sync Engine
┌────────────────────────▼────────────────────────────────────────┐
│                     Sync Manager (TypeScript)                   │
│  - Pull: fetch server updates → merge into local DB             │
│  - Push: flush sync_queue → POST to API                         │
│  - Conflict detection & resolution                              │
└────────────────────────┬────────────────────────────────────────┘
                         │  fetch() / Background Sync API
┌────────────────────────▼────────────────────────────────────────┐
│                     Service Worker                              │
│  - Cache-first (static assets)                                  │
│  - Network-first (API calls)                                    │
│  - Offline fallback pages                                       │
│  - Background Sync registration                                 │
└────────────────────────┬────────────────────────────────────────┘
                         │  HTTPS
┌────────────────────────▼────────────────────────────────────────┐
│               FastAPI Backend (Vercel Functions)                │
│               Neon PostgreSQL                                   │
└─────────────────────────────────────────────────────────────────┘
```

### 1.3 Key Technologies

| Technology | Purpose |
|------------|---------|
| **Service Worker (Workbox)** | Asset caching, network strategy routing, offline fallback |
| **Dexie.js v3** | Ergonomic IndexedDB wrapper with TypeScript generics |
| **Background Sync API** | Deferred push of pending sync queue when connectivity returns |
| **Periodic Background Sync API** | Pull fresh server data at scheduled intervals (where supported) |
| **Web App Manifest** | PWA installability, standalone mode |
| **Zustand** | Sync state store (online status, sync progress, conflicts) |

---

## 2. Service Worker Strategy

The Service Worker (`sw.ts`) is the network proxy layer. It intercepts all outbound requests and decides: serve from cache, fetch from network, or return a fallback.

### 2.1 Registration

```typescript
// src/main.tsx
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    // Show "New version available – refresh?" toast
    useSyncStore.getState().setUpdateAvailable(true);
  },
  onOfflineReady() {
    // Show "App ready for offline use" toast
    useSyncStore.getState().setOfflineReady(true);
  },
  onRegistered(registration) {
    console.log('[SW] Registered:', registration?.scope);
  },
  onRegisterError(error) {
    console.error('[SW] Registration failed:', error);
  },
  immediate: true,
});
```

### 2.2 Vite PWA Plugin Configuration

```typescript
// vite.config.ts
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024, // 5 MB
        runtimeCaching: [
          // Strategy 1: Cache-First – Static assets (fonts, icons)
          {
            urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts-cache',
              expiration: { maxEntries: 10, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Strategy 2: Network-First – API calls
          {
            urlPattern: /^https:\/\/fin-track.*\.vercel\.app\/api\/.*/i,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api-cache',
              networkTimeoutSeconds: 10,
              expiration: { maxEntries: 100, maxAgeSeconds: 60 * 5 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          // Strategy 3: Stale-While-Revalidate – Avatar / receipt thumbnails
          {
            urlPattern: /^https:\/\/.*\.vercel\.app\/blob\/.*/i,
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'blob-cache',
              expiration: { maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 * 7 },
            },
          },
        ],
      },
      manifest: {
        name: 'FinTrack – Personal Finance Manager',
        short_name: 'FinTrack',
        description: 'Track your income, expenses, budgets and savings goals offline-first',
        theme_color: '#1a56db',
        background_color: '#ffffff',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        screenshots: [
          { src: '/screenshots/dashboard.png', sizes: '390x844', type: 'image/png', label: 'Dashboard' },
          { src: '/screenshots/transactions.png', sizes: '390x844', type: 'image/png', label: 'Transactions' },
        ],
      },
    }),
  ],
});
```

### 2.3 Caching Strategies in Detail

#### Cache-First (Static Assets)
Applied to: JS bundles, CSS, HTML shell, fonts, icons, images.

```
Request → Cache?
            ├── YES → Return cached response (fast, offline capable)
            └── NO  → Fetch from network → Cache response → Return
```

Rationale: These assets change only on deployment. Serving stale versions is harmless; they are invalidated when a new SW version is installed.

#### Network-First (API Calls)
Applied to: `/api/*` endpoints.

```
Request → Fetch from network (timeout: 10s)
            ├── SUCCESS → Update cache → Return fresh response
            └── FAIL    → Cache?
                            ├── YES → Return stale cached response
                            └── NO  → Return offline fallback JSON
```

Rationale: Financial data must be as fresh as possible. The cache serves as a safety net for read operations when the network is unavailable.

**Offline fallback JSON** (returned by SW when no cache hit for an API call):
```json
{
  "offline": true,
  "message": "You are offline. Showing locally cached data.",
  "data": null
}
```

The React app intercepts this response and falls back to reading from IndexedDB directly.

#### Stale-While-Revalidate (Blob / Media)
Applied to: Receipt thumbnails, avatar images stored in Vercel Blob.

```
Request → Cache? → Return cached (immediately)
                 → Fetch from network in background → Update cache
```

Rationale: Images are not time-critical. Users see the cached version immediately while the SW refreshes in the background.

### 2.4 Offline Fallback Pages

The SW pre-caches a custom offline fallback page:

```typescript
// sw-custom.ts (injected via Workbox's injectManifest mode)
import { setCatchHandler, precacheAndRoute } from 'workbox-routing';
import { matchPrecache } from 'workbox-precaching';

precacheAndRoute(self.__WB_MANIFEST);

// Offline fallback for navigation requests
setCatchHandler(async ({ event }) => {
  if ((event as FetchEvent).request.destination === 'document') {
    return (await matchPrecache('/offline.html')) || Response.error();
  }
  return Response.error();
});
```

**`/offline.html`** is a minimal standalone page (no React dependency) that:
- Displays FinTrack branding
- States the user is offline
- Provides a "Go to Dashboard" button (which works because the shell is cached)
- Shows last sync timestamp from `localStorage`

### 2.5 SW Lifecycle & Update Flow

```
Install → Activate → Controlling
   │           │
   │     Skip Waiting (autoUpdate)
   │
   └── New SW available?
         └── Show "Update available" toast → User clicks → skipWaiting() → reload
```

---

## 3. IndexedDB Schema via Dexie.js

### 3.1 Database Initialization

```typescript
// src/lib/db.ts
import Dexie, { type Table } from 'dexie';

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'conflict';

export interface LocalTransaction {
  local_id: string;           // UUID generated client-side
  server_id?: string;         // Assigned by server after first sync
  user_id: string;
  account_id: string;
  category_id?: string;
  type: 'income' | 'expense';
  amount: number;             // Stored in paise (integer) to avoid float issues
  currency: 'INR';
  description: string;
  date: string;               // ISO 8601 date string 'YYYY-MM-DD'
  notes?: string;
  receipt_url?: string;
  tags?: string[];
  is_recurring: boolean;
  recurring_rule?: string;    // iCal RRULE string
  reference_number?: string;
  is_deleted: boolean;        // Soft delete
  created_at: string;         // ISO 8601 timestamp
  updated_at: string;         // ISO 8601 timestamp (drives LWW conflict resolution)
  sync_status: SyncStatus;
  sync_error?: string;        // Last sync error message
  server_updated_at?: string; // Server's updated_at for LWW comparison
}

export interface LocalAccount {
  local_id: string;
  server_id?: string;
  user_id: string;
  name: string;
  type: 'bank' | 'cash' | 'wallet' | 'credit_card' | 'investment';
  balance: number;            // Paise
  currency: 'INR';
  bank_name?: string;
  account_number_last4?: string;
  color: string;
  icon: string;
  is_primary: boolean;
  is_active: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  sync_error?: string;
  server_updated_at?: string;
}

export interface LocalCategory {
  local_id: string;
  server_id?: string;
  user_id: string;
  name: string;
  type: 'income' | 'expense' | 'both';
  icon: string;
  color: string;
  parent_id?: string;         // local_id of parent category
  is_system: boolean;         // System categories cannot be deleted
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  sync_error?: string;
  server_updated_at?: string;
}

export interface LocalBudget {
  local_id: string;
  server_id?: string;
  user_id: string;
  category_id: string;        // local_id
  period_type: 'monthly' | 'quarterly' | 'yearly' | 'custom';
  amount: number;             // Paise
  start_date: string;
  end_date: string;
  alert_threshold: number;    // 0.0 – 1.0 (e.g., 0.8 = alert at 80%)
  is_active: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  sync_error?: string;
  server_updated_at?: string;
}

export interface LocalSavingsGoal {
  local_id: string;
  server_id?: string;
  user_id: string;
  name: string;
  target_amount: number;      // Paise
  current_amount: number;     // Paise (sum of contributions)
  target_date?: string;
  icon: string;
  color: string;
  is_completed: boolean;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  sync_error?: string;
  server_updated_at?: string;
}

export interface LocalBorrowedLent {
  local_id: string;
  server_id?: string;
  user_id: string;
  type: 'borrowed' | 'lent';
  contact_name: string;
  contact_phone?: string;
  amount: number;             // Paise
  date: string;
  due_date?: string;
  description?: string;
  is_settled: boolean;
  settled_at?: string;
  partial_repayments: PartialRepayment[];
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
  sync_status: SyncStatus;
  sync_error?: string;
  server_updated_at?: string;
}

export interface PartialRepayment {
  amount: number;
  date: string;
  notes?: string;
}

export interface SyncQueueItem {
  id?: number;                // Auto-increment primary key
  local_id: string;           // local_id of the affected record
  table_name: string;         // Which Dexie table: 'transactions', 'accounts', etc.
  operation: 'CREATE' | 'UPDATE' | 'DELETE';
  payload: string;            // JSON.stringify of the full record
  retry_count: number;        // Number of failed sync attempts
  max_retries: number;        // Default 5; after this, mark as 'conflict'
  created_at: string;         // When the operation was queued
  last_tried_at?: string;     // Last sync attempt timestamp
  server_id?: string;         // Populated after a successful CREATE sync
  error_message?: string;     // Last error from server
  priority: number;           // 0 = normal, 1 = high (e.g., settle borrowed_lent)
}

export interface SyncMeta {
  id: string;                 // Always 'singleton'
  last_pull_at?: string;      // Timestamp of last successful server pull
  last_push_at?: string;      // Timestamp of last successful server push
  device_id: string;          // Unique device identifier (UUID, persisted)
  schema_version: number;     // DB schema version for migrations
}

class FinTrackDB extends Dexie {
  transactions!: Table<LocalTransaction, string>;   // keyed by local_id
  accounts!: Table<LocalAccount, string>;
  categories!: Table<LocalCategory, string>;
  budgets!: Table<LocalBudget, string>;
  savings_goals!: Table<LocalSavingsGoal, string>;
  borrowed_lent!: Table<LocalBorrowedLent, string>;
  sync_queue!: Table<SyncQueueItem, number>;
  sync_meta!: Table<SyncMeta, string>;

  constructor() {
    super('FinTrackDB');

    this.version(1).stores({
      transactions: 'local_id, server_id, account_id, category_id, type, date, sync_status, is_deleted, updated_at',
      accounts:     'local_id, server_id, user_id, type, sync_status, is_deleted',
      categories:   'local_id, server_id, user_id, type, sync_status, is_deleted',
      budgets:      'local_id, server_id, category_id, period_type, sync_status, is_deleted',
      savings_goals:'local_id, server_id, user_id, sync_status, is_deleted',
      borrowed_lent:'local_id, server_id, user_id, type, is_settled, sync_status, is_deleted',
      sync_queue:   '++id, local_id, table_name, operation, created_at, priority, retry_count',
      sync_meta:    'id',
    });
  }
}

export const db = new FinTrackDB();
```

### 3.2 Schema Versioning & Migrations

Dexie handles schema migrations via `.version(n).upgrade()`:

```typescript
// Future migration example (version 2)
this.version(2).stores({
  // Add index on transactions.tags (multi-value)
  transactions: 'local_id, server_id, account_id, category_id, type, date, sync_status, is_deleted, updated_at, *tags',
}).upgrade(tx => {
  // Data migration if needed
  return tx.table('transactions').toCollection().modify(txn => {
    if (!txn.tags) txn.tags = [];
  });
});
```

### 3.3 Sync Status Lifecycle per Record

```
           ┌─────────────────────────────────┐
           │         New local record         │
           │       sync_status: pending       │
           └────────────┬────────────────────┘
                        │ Sync engine picks it up
                        ▼
           ┌─────────────────────────────────┐
           │       sync_status: syncing       │
           └────────┬────────────┬───────────┘
                    │            │
              Success        Server 409 / retry limit
                    │            │
                    ▼            ▼
           ┌──────────────┐  ┌──────────────────────┐
           │  sync_status  │  │    sync_status        │
           │   : synced    │  │    : conflict         │
           └──────────────┘  └──────────────────────┘
                                      │
                              User resolves conflict
                                      │
                                      ▼
                             sync_status: pending
                             (re-queued after resolution)
```

---

## 4. Sync Queue Design

### 4.1 Queue Entry Schema

| Field | Type | Description |
|-------|------|-------------|
| `id` | `number` (auto) | Primary key, auto-increment |
| `local_id` | `string` (UUID) | References the record in its mirror table |
| `table_name` | `string` | One of: `transactions`, `accounts`, `categories`, `budgets`, `savings_goals`, `borrowed_lent` |
| `operation` | `'CREATE' \| 'UPDATE' \| 'DELETE'` | Type of change |
| `payload` | `string` (JSON) | Full serialised record at the time of queuing |
| `retry_count` | `number` | Incremented on each failed attempt |
| `max_retries` | `number` | Default 5; configurable per operation type |
| `created_at` | `string` (ISO 8601) | When the operation was added to the queue |
| `last_tried_at` | `string \| undefined` | Last attempt timestamp |
| `server_id` | `string \| undefined` | Filled in after successful CREATE |
| `error_message` | `string \| undefined` | Last error from server |
| `priority` | `number` | `0` = normal, `1` = high priority |

### 4.2 Enqueuing Operations

```typescript
// src/lib/syncQueue.ts
import { db } from './db';
import type { SyncQueueItem } from './db';

export async function enqueue<T extends { local_id: string }>(
  tableName: string,
  operation: 'CREATE' | 'UPDATE' | 'DELETE',
  record: T,
  priority = 0,
): Promise<void> {
  // Coalesce: if a pending CREATE exists for this local_id, replace payload
  // If a CREATE + UPDATE both pending, collapse to CREATE with latest payload
  const existing = await db.sync_queue
    .where('local_id')
    .equals(record.local_id)
    .and(item => item.retry_count < item.max_retries)
    .first();

  if (existing) {
    if (existing.operation === 'CREATE' && operation === 'UPDATE') {
      // Collapse: update payload of CREATE entry
      await db.sync_queue.update(existing.id!, {
        payload: JSON.stringify(record),
      });
      return;
    }
    if (existing.operation !== 'DELETE' && operation === 'DELETE') {
      // Collapse: if not yet synced (no server_id), just remove from queue
      if (!existing.server_id) {
        await db.sync_queue.delete(existing.id!);
        return;
      }
      // Otherwise upgrade to DELETE
      await db.sync_queue.update(existing.id!, {
        operation: 'DELETE',
        payload: JSON.stringify({ local_id: record.local_id, server_id: existing.server_id }),
      });
      return;
    }
  }

  const item: SyncQueueItem = {
    local_id: record.local_id,
    table_name: tableName,
    operation,
    payload: JSON.stringify(record),
    retry_count: 0,
    max_retries: 5,
    created_at: new Date().toISOString(),
    priority,
  };

  await db.sync_queue.add(item);

  // Update record's sync_status to 'pending'
  await (db as any)[tableName].update(record.local_id, { sync_status: 'pending' });
}
```

### 4.3 Queue Processing Order

The sync engine processes queue items in this order:
1. **Priority descending** (high-priority items first)
2. **Operation order**: DELETE → CREATE → UPDATE (to avoid foreign key issues)
3. **Created at ascending** (oldest first within same priority/operation)

```typescript
async function getQueuedItems(): Promise<SyncQueueItem[]> {
  return db.sync_queue
    .orderBy('created_at')
    .filter(item => item.retry_count < item.max_retries)
    .toArray()
    .then(items =>
      items.sort((a, b) => {
        if (b.priority !== a.priority) return b.priority - a.priority;
        const opOrder = { DELETE: 0, CREATE: 1, UPDATE: 2 };
        return opOrder[a.operation] - opOrder[b.operation];
      })
    );
}
```

### 4.4 Retry Back-off Strategy

Retries use **exponential back-off** to avoid hammering the server:

| Retry # | Wait Before Next Attempt |
|---------|--------------------------|
| 1 | 30 seconds |
| 2 | 2 minutes |
| 3 | 10 minutes |
| 4 | 1 hour |
| 5 | 6 hours |
| > 5 | Mark as `conflict`, notify user |

```typescript
function getRetryDelay(retryCount: number): number {
  const delays = [30_000, 120_000, 600_000, 3_600_000, 21_600_000];
  return delays[Math.min(retryCount, delays.length - 1)];
}

function isEligibleForRetry(item: SyncQueueItem): boolean {
  if (!item.last_tried_at) return true;
  const elapsed = Date.now() - new Date(item.last_tried_at).getTime();
  return elapsed >= getRetryDelay(item.retry_count);
}
```

---

## 5. Online / Offline Detection & UI Indicators

### 5.1 Network Detection

Browser's `navigator.onLine` is unreliable (can be `true` while behind a captive portal). FinTrack uses a hybrid approach:

```typescript
// src/lib/networkDetector.ts
import { useSyncStore } from '@/stores/syncStore';

class NetworkDetector {
  private checkUrl = '/api/health';          // Lightweight heartbeat endpoint
  private checkInterval = 30_000;           // 30 seconds
  private timer: ReturnType<typeof setInterval> | null = null;

  start(): void {
    window.addEventListener('online', this.handleBrowserOnline);
    window.addEventListener('offline', this.handleBrowserOffline);
    this.scheduleCheck();
  }

  stop(): void {
    window.removeEventListener('online', this.handleBrowserOnline);
    window.removeEventListener('offline', this.handleBrowserOffline);
    if (this.timer) clearInterval(this.timer);
  }

  private handleBrowserOnline = (): void => {
    // Browser says online – verify with a real request
    this.checkConnectivity();
  };

  private handleBrowserOffline = (): void => {
    useSyncStore.getState().setOnline(false);
  };

  private scheduleCheck(): void {
    this.timer = setInterval(() => this.checkConnectivity(), this.checkInterval);
    this.checkConnectivity(); // immediate check on start
  }

  async checkConnectivity(): Promise<boolean> {
    try {
      const res = await fetch(this.checkUrl, {
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(5000),
      });
      const isOnline = res.ok;
      useSyncStore.getState().setOnline(isOnline);
      return isOnline;
    } catch {
      useSyncStore.getState().setOnline(false);
      return false;
    }
  }
}

export const networkDetector = new NetworkDetector();
```

### 5.2 Zustand Sync Store

```typescript
// src/stores/syncStore.ts
import { create } from 'zustand';

export type SyncPhase = 'idle' | 'pulling' | 'pushing' | 'resolving_conflicts' | 'error';

interface SyncState {
  isOnline: boolean;
  syncPhase: SyncPhase;
  pendingCount: number;         // Items in sync queue
  conflictCount: number;        // Items with conflict status
  lastSyncAt: string | null;    // ISO timestamp of last successful full sync
  syncError: string | null;
  updateAvailable: boolean;
  offlineReady: boolean;

  setOnline: (online: boolean) => void;
  setSyncPhase: (phase: SyncPhase) => void;
  setPendingCount: (count: number) => void;
  setConflictCount: (count: number) => void;
  setLastSyncAt: (at: string) => void;
  setSyncError: (error: string | null) => void;
  setUpdateAvailable: (v: boolean) => void;
  setOfflineReady: (v: boolean) => void;
}

export const useSyncStore = create<SyncState>((set) => ({
  isOnline: navigator.onLine,
  syncPhase: 'idle',
  pendingCount: 0,
  conflictCount: 0,
  lastSyncAt: localStorage.getItem('lastSyncAt'),
  syncError: null,
  updateAvailable: false,
  offlineReady: false,

  setOnline: (online) => set({ isOnline: online }),
  setSyncPhase: (phase) => set({ syncPhase: phase }),
  setPendingCount: (count) => set({ pendingCount: count }),
  setConflictCount: (count) => set({ conflictCount: count }),
  setLastSyncAt: (at) => {
    localStorage.setItem('lastSyncAt', at);
    set({ lastSyncAt: at });
  },
  setSyncError: (error) => set({ syncError: error }),
  setUpdateAvailable: (v) => set({ updateAvailable: v }),
  setOfflineReady: (v) => set({ offlineReady: v }),
}));
```

### 5.3 UI Components

#### Status Bar Indicator

```tsx
// src/components/SyncStatusBar.tsx
import { useSyncStore } from '@/stores/syncStore';
import { CloudOff, CloudCheck, CloudArrowUp, AlertTriangle } from 'lucide-react';

export function SyncStatusBar() {
  const { isOnline, syncPhase, pendingCount, conflictCount, lastSyncAt } = useSyncStore();

  if (!isOnline) {
    return (
      <div className="flex items-center gap-2 px-3 py-1 bg-amber-50 border-b border-amber-200 text-amber-800 text-sm">
        <CloudOff size={14} />
        <span>Offline – changes will sync when reconnected</span>
        {lastSyncAt && (
          <span className="ml-auto text-amber-600 text-xs">
            Last synced {formatRelativeTime(lastSyncAt)}
          </span>
        )}
      </div>
    );
  }

  if (conflictCount > 0) {
    return (
      <div className="flex items-center gap-2 px-3 py-1 bg-red-50 border-b border-red-200 text-red-800 text-sm">
        <AlertTriangle size={14} />
        <span>{conflictCount} sync conflict{conflictCount > 1 ? 's' : ''} need attention</span>
        <button className="ml-auto text-red-700 underline text-xs">Review</button>
      </div>
    );
  }

  if (pendingCount > 0 || syncPhase === 'pushing') {
    return (
      <div className="flex items-center gap-2 px-3 py-1 bg-blue-50 border-b border-blue-200 text-blue-800 text-sm">
        <CloudArrowUp size={14} className="animate-pulse" />
        <span>Syncing {pendingCount} change{pendingCount !== 1 ? 's' : ''}…</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-3 py-1 bg-green-50 border-b border-green-200 text-green-700 text-xs">
      <CloudCheck size={12} />
      <span>Synced {lastSyncAt ? formatRelativeTime(lastSyncAt) : ''}</span>
    </div>
  );
}
```

#### Transaction Card Sync Badge

Each transaction card shows a small badge:

| Badge | Meaning |
|-------|---------|
| 🟢 Synced | `sync_status === 'synced'` |
| 🟡 Pending | `sync_status === 'pending'` |
| 🔵 Syncing | `sync_status === 'syncing'` |
| 🔴 Conflict | `sync_status === 'conflict'` |

---

## 6. Conflict Resolution Strategy

### 6.1 Principles

FinTrack uses a **Last-Write-Wins (LWW)** strategy as the default, using server-side `updated_at` timestamps. For financial records (transactions, borrowed_lent), user-prompted resolution is offered when conflicts are detected.

### 6.2 Last-Write-Wins (Automated)

For non-financial metadata (categories, budget configuration, savings goal names):

```
Client version updated_at > Server version updated_at
  → Client wins → Server is updated

Server version updated_at > Client version updated_at
  → Server wins → Client local record is overwritten

Equal timestamps (same device, same record)
  → Server wins (conservative)
```

```typescript
function resolveWithLWW<T extends { updated_at: string; server_updated_at?: string }>(
  local: T,
  server: T,
): 'local' | 'server' {
  const localTime = new Date(local.updated_at).getTime();
  const serverTime = new Date(server.updated_at).getTime();
  return localTime > serverTime ? 'local' : 'server';
}
```

### 6.3 User-Prompted Resolution (Financial Data)

For transactions, accounts (balance), and borrowed_lent records, conflicts are surfaced to the user:

```tsx
// src/components/ConflictResolver.tsx
interface ConflictResolverProps {
  localVersion: LocalTransaction;
  serverVersion: LocalTransaction;
  onResolve: (winner: 'local' | 'server' | 'merge') => void;
}

export function ConflictResolver({ localVersion, serverVersion, onResolve }: ConflictResolverProps) {
  return (
    <Modal title="Sync Conflict Detected">
      <p className="text-sm text-gray-600 mb-4">
        This transaction was edited on another device. Choose which version to keep:
      </p>
      <div className="grid grid-cols-2 gap-4">
        <VersionCard
          label="Your version"
          record={localVersion}
          onSelect={() => onResolve('local')}
        />
        <VersionCard
          label="Server version"
          record={serverVersion}
          onSelect={() => onResolve('server')}
        />
      </div>
      <div className="mt-4 border-t pt-4">
        <button onClick={() => onResolve('merge')} className="text-sm text-blue-600 underline">
          Keep both (duplicate this transaction)
        </button>
      </div>
    </Modal>
  );
}
```

### 6.4 Conflict Detection Logic

A conflict is flagged when the server returns HTTP **409 Conflict** in response to a push, or when the server's `updated_at` has advanced beyond the client's known `server_updated_at` baseline:

```typescript
async function detectConflict(item: SyncQueueItem, serverRecord: any): Promise<boolean> {
  const payload = JSON.parse(item.payload);
  if (!payload.server_updated_at) return false; // New record, no conflict possible

  const knownServerTime = new Date(payload.server_updated_at).getTime();
  const actualServerTime = new Date(serverRecord.updated_at).getTime();

  return actualServerTime > knownServerTime;
}
```

### 6.5 Merge Strategy for Accounts

Account balances are **computed** from transactions rather than stored as a raw value. The merge strategy for accounts is:

1. Merge all transactions from both sources (dedup by `local_id` / `server_id`)
2. Recompute balance from merged transaction set
3. The resulting balance is correct regardless of which "version" of the account record is kept

---

## 7. Sync Algorithm

### 7.1 Full Sync Cycle

The sync cycle runs:
- On app startup (if online)
- When `online` event fires
- Triggered by Background Sync API
- Manually by user via "Sync Now" button

```typescript
// src/lib/syncManager.ts
import { db } from './db';
import { useSyncStore } from '@/stores/syncStore';
import { apiClient } from './apiClient';
import { enqueue } from './syncQueue';

export class SyncManager {
  private isSyncing = false;

  async runFullSync(): Promise<void> {
    if (this.isSyncing) return;
    if (!useSyncStore.getState().isOnline) return;

    this.isSyncing = true;
    const store = useSyncStore.getState();

    try {
      // Phase 1: Pull latest from server
      store.setSyncPhase('pulling');
      await this.pullFromServer();

      // Phase 2: Push pending queue to server
      store.setSyncPhase('pushing');
      await this.pushToServer();

      // Phase 3: Check for remaining conflicts
      store.setSyncPhase('resolving_conflicts');
      await this.refreshConflictCount();

      store.setLastSyncAt(new Date().toISOString());
      store.setSyncPhase('idle');
      store.setSyncError(null);
    } catch (err) {
      store.setSyncPhase('error');
      store.setSyncError(err instanceof Error ? err.message : 'Sync failed');
    } finally {
      this.isSyncing = false;
    }
  }

  // ─── PULL ───────────────────────────────────────────────────────────────────

  private async pullFromServer(): Promise<void> {
    const meta = await db.sync_meta.get('singleton');
    const since = meta?.last_pull_at ?? '1970-01-01T00:00:00Z';

    const response = await apiClient.get<PullResponse>('/api/sync/pull', {
      params: { since, device_id: meta?.device_id },
    });

    await db.transaction('rw',
      [db.transactions, db.accounts, db.categories, db.budgets, db.savings_goals, db.borrowed_lent],
      async () => {
        for (const serverRecord of response.transactions) {
          await this.mergeServerRecord('transactions', serverRecord);
        }
        for (const serverRecord of response.accounts) {
          await this.mergeServerRecord('accounts', serverRecord);
        }
        for (const serverRecord of response.categories) {
          await this.mergeServerRecord('categories', serverRecord);
        }
        for (const serverRecord of response.budgets) {
          await this.mergeServerRecord('budgets', serverRecord);
        }
        for (const serverRecord of response.savings_goals) {
          await this.mergeServerRecord('savings_goals', serverRecord);
        }
        for (const serverRecord of response.borrowed_lent) {
          await this.mergeServerRecord('borrowed_lent', serverRecord);
        }
      }
    );

    await db.sync_meta.put({
      id: 'singleton',
      last_pull_at: response.server_time,
      device_id: meta?.device_id ?? crypto.randomUUID(),
      schema_version: 1,
    });
  }

  private async mergeServerRecord(tableName: string, serverRecord: any): Promise<void> {
    const table = (db as any)[tableName] as Dexie.Table;

    // Find local record by server_id
    const local = await table.where('server_id').equals(serverRecord.id).first();

    if (!local) {
      // New record from server – insert locally
      await table.add({
        ...serverRecord,
        local_id: serverRecord.local_id ?? crypto.randomUUID(),
        server_id: serverRecord.id,
        sync_status: 'synced',
        server_updated_at: serverRecord.updated_at,
      });
      return;
    }

    if (local.sync_status === 'pending' || local.sync_status === 'syncing') {
      // Local has unsync'd changes – detect conflict
      const hasConflict = await detectConflict({ payload: JSON.stringify(local) } as any, serverRecord);
      if (hasConflict) {
        await table.update(local.local_id, { sync_status: 'conflict' });
        await this.refreshConflictCount();
        return;
      }
      // No conflict – local is newer, skip server overwrite
      return;
    }

    // No local pending changes – server version wins
    await table.update(local.local_id, {
      ...serverRecord,
      local_id: local.local_id,
      server_id: serverRecord.id,
      sync_status: 'synced',
      server_updated_at: serverRecord.updated_at,
    });
  }

  // ─── PUSH ───────────────────────────────────────────────────────────────────

  private async pushToServer(): Promise<void> {
    const items = await this.getEligibleQueueItems();
    const store = useSyncStore.getState();
    store.setPendingCount(items.length);

    for (const item of items) {
      await this.pushItem(item);
      store.setPendingCount(
        await db.sync_queue
          .where('retry_count').below(5)
          .count()
      );
    }
  }

  private async pushItem(item: SyncQueueItem): Promise<void> {
    const table = (db as any)[item.table_name] as Dexie.Table;
    await table.update(item.local_id, { sync_status: 'syncing' });
    await db.sync_queue.update(item.id!, { last_tried_at: new Date().toISOString() });

    try {
      let serverResponse: any;

      switch (item.operation) {
        case 'CREATE':
          serverResponse = await apiClient.post(`/api/${item.table_name}`, JSON.parse(item.payload));
          await table.update(item.local_id, {
            server_id: serverResponse.id,
            sync_status: 'synced',
            server_updated_at: serverResponse.updated_at,
          });
          await db.sync_queue.delete(item.id!);
          break;

        case 'UPDATE':
          serverResponse = await apiClient.put(
            `/api/${item.table_name}/${item.server_id ?? JSON.parse(item.payload).server_id}`,
            JSON.parse(item.payload)
          );
          await table.update(item.local_id, {
            sync_status: 'synced',
            server_updated_at: serverResponse.updated_at,
          });
          await db.sync_queue.delete(item.id!);
          break;

        case 'DELETE':
          await apiClient.delete(
            `/api/${item.table_name}/${item.server_id ?? JSON.parse(item.payload).server_id}`
          );
          // Local soft-delete stays; just remove from queue
          await db.sync_queue.delete(item.id!);
          break;
      }
    } catch (err: any) {
      const isConflict = err?.response?.status === 409;
      await db.sync_queue.update(item.id!, {
        retry_count: item.retry_count + 1,
        error_message: err.message,
      });
      if (isConflict || item.retry_count + 1 >= item.max_retries) {
        await table.update(item.local_id, { sync_status: 'conflict', sync_error: err.message });
      } else {
        await table.update(item.local_id, { sync_status: 'pending' });
      }
    }
  }

  private async getEligibleQueueItems(): Promise<SyncQueueItem[]> {
    const all = await db.sync_queue.orderBy('created_at').toArray();
    return all.filter(isEligibleForRetry).sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      const opOrder = { DELETE: 0, CREATE: 1, UPDATE: 2 };
      return opOrder[a.operation] - opOrder[b.operation];
    });
  }

  private async refreshConflictCount(): Promise<void> {
    const count = await db.transactions.where('sync_status').equals('conflict').count()
      + await db.accounts.where('sync_status').equals('conflict').count()
      + await db.borrowed_lent.where('sync_status').equals('conflict').count();
    useSyncStore.getState().setConflictCount(count);
  }
}

export const syncManager = new SyncManager();
```

### 7.2 Server-Side Pull Endpoint

```python
# backend/api/sync.py
@router.get("/sync/pull")
async def pull_changes(
    since: datetime = Query(default=datetime(1970, 1, 1)),
    device_id: str = Query(...),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Return all records updated since `since` for the current user."""
    user_id = current_user.id

    transactions = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == user_id, Transaction.updated_at > since)
    )
    accounts = await db.execute(
        select(Account)
        .where(Account.user_id == user_id, Account.updated_at > since)
    )
    # ... similar for all tables

    return {
        "server_time": datetime.utcnow().isoformat() + "Z",
        "transactions": [t.to_dict() for t in transactions.scalars()],
        "accounts": [a.to_dict() for a in accounts.scalars()],
        "categories": [...],
        "budgets": [...],
        "savings_goals": [...],
        "borrowed_lent": [...],
    }
```

---

## 8. PWA Installation Flow

### 8.1 Installation Trigger

FinTrack listens for the `beforeinstallprompt` event and shows a custom in-app install prompt:

```typescript
// src/lib/pwaInstall.ts
let deferredPrompt: BeforeInstallPromptEvent | null = null;

window.addEventListener('beforeinstallprompt', (e: Event) => {
  e.preventDefault();
  deferredPrompt = e as BeforeInstallPromptEvent;
  usePWAStore.getState().setInstallable(true);
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  usePWAStore.getState().setInstalled(true);
  // Track installation event (analytics)
});

export async function triggerInstall(): Promise<'accepted' | 'dismissed'> {
  if (!deferredPrompt) return 'dismissed';
  deferredPrompt.prompt();
  const { outcome } = await deferredPrompt.userChoice;
  deferredPrompt = null;
  usePWAStore.getState().setInstallable(false);
  return outcome;
}
```

### 8.2 Install Prompt UI

```tsx
// src/components/InstallBanner.tsx
export function InstallBanner() {
  const { isInstallable, isInstalled } = usePWAStore();

  if (isInstalled || !isInstallable) return null;

  return (
    <div className="fixed bottom-4 left-4 right-4 bg-white shadow-lg rounded-xl p-4 border border-blue-100 z-50">
      <div className="flex items-start gap-3">
        <img src="/icons/icon-192.png" className="w-12 h-12 rounded-xl" alt="FinTrack" />
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900">Install FinTrack</h3>
          <p className="text-sm text-gray-500 mt-0.5">
            Add to your home screen for the best offline experience
          </p>
        </div>
        <button onClick={() => usePWAStore.getState().dismissInstall()} className="text-gray-400 hover:text-gray-600">
          ✕
        </button>
      </div>
      <div className="flex gap-2 mt-3">
        <button
          onClick={triggerInstall}
          className="flex-1 bg-blue-600 text-white rounded-lg py-2 text-sm font-medium"
        >
          Install
        </button>
        <button
          onClick={() => usePWAStore.getState().dismissInstall()}
          className="flex-1 border border-gray-200 rounded-lg py-2 text-sm text-gray-600"
        >
          Not now
        </button>
      </div>
    </div>
  );
}
```

### 8.3 iOS Installation Instructions

Safari on iOS does not fire `beforeinstallprompt`. FinTrack detects iOS and shows manual instructions:

```typescript
function isIOS(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as any).MSStream;
}

function isInStandaloneMode(): boolean {
  return (window.navigator as any).standalone === true
    || window.matchMedia('(display-mode: standalone)').matches;
}

// Show iOS share sheet instructions if not already installed
if (isIOS() && !isInStandaloneMode()) {
  usePWAStore.getState().setShowIOSInstructions(true);
}
```

### 8.4 Minimum PWA Criteria Checklist

| Criterion | Implementation |
|-----------|---------------|
| HTTPS | Vercel provides free SSL |
| Web App Manifest | `/manifest.webmanifest` served with correct MIME type |
| Service Worker | Registered via Vite PWA plugin |
| Offline support | Cache-first + IndexedDB fallback |
| Installable icons | 192×192 and 512×512 PNG + maskable |
| Start URL | `/` (dashboard) |
| Display mode | `standalone` |
| Theme color | `#1a56db` |
| Background color | `#ffffff` |

---

## 9. Background Sync API

### 9.1 Registration

When the user performs a write operation while offline, the app registers a background sync tag:

```typescript
// src/lib/backgroundSync.ts
const SYNC_TAG = 'fintrack-sync';

export async function registerBackgroundSync(): Promise<void> {
  if (!('serviceWorker' in navigator) || !('SyncManager' in window)) {
    console.warn('[BackgroundSync] Not supported, falling back to online event handler');
    return;
  }

  const registration = await navigator.serviceWorker.ready;
  try {
    await (registration as any).sync.register(SYNC_TAG);
    console.log('[BackgroundSync] Registered tag:', SYNC_TAG);
  } catch (err) {
    console.error('[BackgroundSync] Registration failed:', err);
  }
}
```

### 9.2 Service Worker Sync Handler

```typescript
// In sw.ts (Service Worker)
self.addEventListener('sync', (event: SyncEvent) => {
  if (event.tag === 'fintrack-sync') {
    event.waitUntil(handleBackgroundSync());
  }
});

async function handleBackgroundSync(): Promise<void> {
  // Open the DB directly in the SW context
  const db = await openDB('FinTrackDB', 1);
  const pendingItems = await db.getAll('sync_queue');

  if (pendingItems.length === 0) return;

  // Send message to active client to run sync
  const clients = await self.clients.matchAll({ type: 'window' });
  if (clients.length > 0) {
    clients[0].postMessage({ type: 'BACKGROUND_SYNC_TRIGGER' });
    return;
  }

  // No active client – attempt sync directly from SW
  // (limited: no access to React state, but can push queue)
  const authToken = await getStoredAuthToken(); // from SW's own storage
  if (!authToken) return;

  for (const item of pendingItems.slice(0, 20)) { // process up to 20 items
    await pushItemFromSW(item, authToken);
  }
}
```

### 9.3 Client-Side Message Handler

```typescript
// In app bootstrap (src/main.tsx or app root)
navigator.serviceWorker?.addEventListener('message', (event) => {
  if (event.data?.type === 'BACKGROUND_SYNC_TRIGGER') {
    syncManager.runFullSync();
  }
});
```

### 9.4 Periodic Background Sync (Pull)

For pulling fresh data periodically even when the app is not open:

```typescript
export async function registerPeriodicSync(): Promise<void> {
  const registration = await navigator.serviceWorker.ready;
  if (!('periodicSync' in registration)) return;

  try {
    const status = await navigator.permissions.query({ name: 'periodic-background-sync' as any });
    if (status.state === 'granted') {
      await (registration as any).periodicSync.register('fintrack-pull', {
        minInterval: 60 * 60 * 1000, // Pull at most every 1 hour
      });
    }
  } catch (err) {
    console.warn('[PeriodicSync] Registration failed:', err);
  }
}
```

SW handler:
```typescript
self.addEventListener('periodicsync', (event: any) => {
  if (event.tag === 'fintrack-pull') {
    event.waitUntil(performBackgroundPull());
  }
});
```

---

## 10. Data Freshness Indicators in UI

### 10.1 Freshness Levels

| Level | Condition | Display |
|-------|-----------|---------|
| **Fresh** | `sync_status === 'synced'` and last sync < 5 min ago | Green dot |
| **Recent** | Last sync between 5 min and 1 hour ago | Yellow dot |
| **Stale** | Last sync > 1 hour ago | Orange dot |
| **Offline** | `isOnline === false` | Grey cloud icon |
| **Pending** | `sync_status === 'pending'` | Spinning cloud icon |
| **Conflict** | `sync_status === 'conflict'` | Red warning icon |

### 10.2 Dashboard Balance Freshness

```tsx
// src/components/AccountBalanceCard.tsx
function FreshnessLabel({ account }: { account: LocalAccount }) {
  const { isOnline, lastSyncAt } = useSyncStore();

  if (account.sync_status === 'conflict') {
    return <span className="text-red-500 text-xs flex items-center gap-1"><AlertTriangle size={10} /> Conflict</span>;
  }
  if (account.sync_status === 'pending') {
    return <span className="text-blue-500 text-xs flex items-center gap-1"><Spinner size={10} /> Pending sync</span>;
  }
  if (!isOnline) {
    return <span className="text-gray-400 text-xs flex items-center gap-1"><CloudOff size={10} /> Offline</span>;
  }
  if (!lastSyncAt) {
    return <span className="text-gray-400 text-xs">Not yet synced</span>;
  }

  const age = Date.now() - new Date(lastSyncAt).getTime();
  const color = age < 300_000 ? 'text-green-500' : age < 3_600_000 ? 'text-yellow-500' : 'text-orange-500';

  return (
    <span className={`${color} text-xs`}>
      Updated {formatRelativeTime(lastSyncAt)}
    </span>
  );
}
```

### 10.3 "Last Updated" Timestamps

All list pages (Transactions, Budgets, Savings) display:

```
Data as of [relative time] · [Sync Now button]
```

This is rendered using the `lastSyncAt` from the Zustand store.

---

## 11. Sync State Machine

### 11.1 ASCII State Diagram

```
                        ┌─────────────────────────────────────────────────────┐
                        │                    SYNC STATE MACHINE               │
                        └─────────────────────────────────────────────────────┘

              App Start / Online Event
                        │
                        ▼
              ┌─────────────────┐
              │      IDLE        │◄──────────────────────────────────────────┐
              └────────┬────────┘                                            │
                       │ Trigger sync                                        │
                       ▼                                                     │
              ┌─────────────────┐          Network error /                   │
              │    PULLING       │──────── Timeout ──────► ERROR ────────────┤
              │  (fetch server   │                          │                 │
              │   updates)       │                          │ Retry           │
              └────────┬────────┘                          │ (backoff)       │
                       │ Pull complete                      └────────────────┤
                       ▼                                                     │
              ┌─────────────────┐          Network error /                   │
              │    PUSHING       │──────── 5xx error ─────► ERROR ────────────┤
              │  (flush queue)   │                          │                 │
              └────────┬────────┘                          │ Retry           │
                       │                                   │ (backoff)       │
                       ▼         409 Conflict              └────────────────┤
              ┌─────────────────┐          ┌────────────────────────────┐    │
              │  PUSH ITEM       │─────────►│     CONFLICT DETECTED      │    │
              │  (single record) │          │  record.sync_status        │    │
              └────────┬────────┘          │  = 'conflict'              │    │
                       │ 200 OK            └──────────┬─────────────────┘    │
                       │                              │ User resolves        │
                       ▼                              ▼                      │
              ┌─────────────────┐          ┌────────────────────────────┐    │
              │  record synced   │          │  RE-QUEUE with resolution  │    │
              │  sync_status     │          │  → back to PUSHING         │    │
              │  = 'synced'      │          └────────────────────────────┘    │
              └────────┬────────┘                                            │
                       │ All items done                                      │
                       ▼                                                     │
              ┌─────────────────┐                                            │
              │  SYNC COMPLETE   │────────────────────────────────────────────┘
              │  lastSyncAt = now│
              └─────────────────┘


              OFFLINE STATE (parallel track):
              ─────────────────────────────
              Any write operation while offline:
                1. Write to IndexedDB immediately  → sync_status: 'pending'
                2. Enqueue to sync_queue
                3. Register Background Sync tag
                4. UI shows pending indicator
                5. When online: sync cycle starts from PULLING
```

### 11.2 State Transitions Table

| From State | Event | To State | Action |
|------------|-------|----------|--------|
| `idle` | Sync triggered | `pulling` | Fetch `/api/sync/pull` |
| `pulling` | Pull succeeded | `pushing` | Iterate sync queue |
| `pulling` | Network error | `error` | Log error, schedule retry |
| `pushing` | All items pushed | `idle` | Update `lastSyncAt` |
| `pushing` | 409 Conflict | `resolving_conflicts` | Mark record as conflict |
| `pushing` | Network error | `error` | Increment retry count |
| `resolving_conflicts` | User resolves | `pushing` | Re-queue with chosen version |
| `error` | Backoff elapsed | `idle` | Retry sync cycle |
| Any | Go offline | Same (paused) | Queue writes locally |
| Any | Come online | `pulling` | Trigger sync cycle |

---

## 12. Edge Cases

### 12.1 Delete While Offline

**Scenario:** User deletes a transaction while offline. Later syncs online.

**Handling:**
1. Local record is **soft-deleted**: `is_deleted = true`, `sync_status = 'pending'`
2. Sync queue gets a `DELETE` operation for `local_id`
3. On push: `DELETE /api/transactions/{server_id}` is sent
4. Server soft-deletes the record (sets `deleted_at`)
5. If `server_id` is not yet known (record was created offline and never synced):
   - Both the `CREATE` and `DELETE` operations in the queue are coalesced
   - Queue entry is simply removed (no network call needed)
   - Local record is purged from IndexedDB

```typescript
// Coalescing logic in enqueue()
if (existing?.operation === 'CREATE' && !existing.server_id && operation === 'DELETE') {
  // Record was created offline, never reached server – just drop from queue
  await db.sync_queue.delete(existing.id!);
  await (db as any)[tableName].delete(localId);
  return; // Nothing to sync
}
```

**Race condition:** Server-side delete arrives during a pending local update.

```
Local: UPDATE transaction (pending)
Server: DELETE transaction (from another device)

Pull detects: server record has is_deleted = true
Local record is in 'pending' state

Resolution: Mark local record as 'conflict'
Show user: "This transaction was deleted on another device. 
            Keep your changes or discard?"
```

### 12.2 Concurrent Edits on Two Devices

**Scenario:** User edits transaction T1 on Phone A (offline) and also edits T1 on Phone B (online).

```
Timeline:
  t=0  T1: amount=₹500           (last server state)
  t=1  Phone B online → edits → amount=₹600 → server updated_at = t1
  t=2  Phone A offline → edits → amount=₹700 → local updated_at = t2
  t=3  Phone A comes online
  t=4  Phone A pulls: sees server T1 at t1 (₹600)
         → Phone A's local record has sync_status 'pending'
         → server_updated_at = t0 (Phone A's last known server state)
         → actual server updated_at = t1 > t0 → CONFLICT
  t=5  Phone A marks T1 as 'conflict'
  t=6  User is shown conflict resolution UI
  t=7  User picks Phone A's ₹700 version
  t=8  Phone A pushes UPDATE with updated_at = now
         → Server checks: Phone A's If-Match ETag matches current server ETag?
         → Server accepts → updated_at = t8, amount = ₹700
  t=9  Phone B pulls: receives T1 at t8 (₹700) → local overwritten
```

**Server-side ETag enforcement:**
```python
@router.put("/transactions/{transaction_id}")
async def update_transaction(
    transaction_id: UUID,
    data: TransactionUpdate,
    if_match: Optional[str] = Header(None),   # Client sends ETag of its known version
    ...
):
    existing = await get_transaction(db, transaction_id)
    if if_match and existing.etag != if_match:
        raise HTTPException(409, "Conflict: resource modified by another client")
    # Proceed with update
```

### 12.3 Account Creation Offline + Transaction Referencing It

**Scenario:** User creates new account "HDFC Savings" offline, then immediately adds a transaction to it.

**Handling:**
- Account gets `local_id = "acc-local-uuid-123"`, `server_id = undefined`
- Transaction references `account_id = "acc-local-uuid-123"` (local_id)
- Sync queue: CREATE account, then CREATE transaction

**Push order enforcement:**
The sync engine pushes `CREATE` operations in dependency order. When an account's `server_id` is populated after its CREATE succeeds, all transactions referencing that `local_id` are updated with the new `server_id` before their own push:

```typescript
async function resolveForeignKeys(payload: any, tableName: string): Promise<any> {
  if (tableName === 'transactions') {
    const account = await db.accounts.get(payload.account_id); // lookup by local_id
    if (account?.server_id) {
      payload.account_id = account.server_id; // Replace local_id with server_id
    } else {
      throw new Error(`Dependency not yet synced: account ${payload.account_id}`);
      // This item will be retried after the account is synced
    }
  }
  return payload;
}
```

### 12.4 Storage Quota Exceeded

IndexedDB storage can be exhausted. FinTrack handles this gracefully:

```typescript
async function safeWrite<T>(table: Dexie.Table, record: T): Promise<void> {
  try {
    await table.put(record);
  } catch (err: any) {
    if (err.name === 'QuotaExceededError') {
      // Trigger cleanup: remove synced records older than 90 days
      await pruneOldSyncedRecords();
      // Retry once
      await table.put(record);
    } else {
      throw err;
    }
  }
}

async function pruneOldSyncedRecords(): Promise<void> {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 90);
  const cutoffISO = cutoff.toISOString();

  await db.transactions
    .where('sync_status').equals('synced')
    .and(t => t.updated_at < cutoffISO && t.is_deleted)
    .delete();
}
```

### 12.5 Auth Token Expiry During Sync

If the JWT access token expires mid-sync:

```typescript
// apiClient.ts – axios interceptor
axiosInstance.interceptors.response.use(
  response => response,
  async (error) => {
    if (error.response?.status === 401 && !error.config._retry) {
      error.config._retry = true;
      try {
        await refreshAccessToken();
        return axiosInstance(error.config); // Retry with new token
      } catch {
        // Refresh also failed – user needs to log in again
        // Pause sync, redirect to login
        useSyncStore.getState().setSyncPhase('error');
        window.location.href = '/login?reason=session_expired';
      }
    }
    return Promise.reject(error);
  }
);
```

### 12.6 Schema Migration (App Update)

When a new app version ships with a new DB schema version:

1. SW installs new version silently (autoUpdate)
2. On next reload, Dexie detects version bump
3. `upgrade()` function runs the data migration
4. After migration, full sync is triggered to reconcile any changes

```typescript
// Guard against migration failures
db.on('versionchange', () => {
  db.close();
  alert('FinTrack has been updated. Please reload the page.');
  window.location.reload();
});
```

---

## 13. Implementation Reference

### 13.1 File Structure

```
src/
├── lib/
│   ├── db.ts                    # Dexie database definition (this file)
│   ├── syncManager.ts           # Full sync cycle orchestration
│   ├── syncQueue.ts             # Enqueue / dequeue operations
│   ├── networkDetector.ts       # Online/offline detection
│   ├── backgroundSync.ts        # Background Sync API registration
│   └── pwaInstall.ts            # PWA install prompt management
├── stores/
│   ├── syncStore.ts             # Zustand: sync state (online, phase, counts)
│   └── pwaStore.ts              # Zustand: install prompt state
├── components/
│   ├── SyncStatusBar.tsx        # Top-of-page sync indicator
│   ├── InstallBanner.tsx        # PWA install prompt
│   ├── ConflictResolver.tsx     # Conflict resolution modal
│   └── FreshnessLabel.tsx       # Per-record freshness indicator
├── hooks/
│   ├── useTransactions.ts       # Dexie live query hook for transactions
│   ├── useAccounts.ts           # Dexie live query hook for accounts
│   └── useSyncOnOnline.ts       # Hook: trigger sync when online
└── sw.ts                        # Service Worker (compiled by Vite PWA)
```

### 13.2 Dexie Live Queries in React

Dexie's `useLiveQuery` hook makes the UI reactive to IndexedDB changes:

```typescript
// src/hooks/useTransactions.ts
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '@/lib/db';

export function useTransactions(accountId?: string, month?: string) {
  return useLiveQuery(async () => {
    let query = db.transactions.where('is_deleted').equals(0);

    if (accountId) {
      query = db.transactions
        .where('[account_id+is_deleted]')
        .equals([accountId, 0]);
    }

    const results = await query.sortBy('date');

    if (month) {
      return results.filter(t => t.date.startsWith(month));
    }
    return results;
  }, [accountId, month]);
}
```

### 13.3 Writing a Transaction (Offline-Safe)

```typescript
// src/services/transactionService.ts
import { db, type LocalTransaction, type SyncStatus } from '@/lib/db';
import { enqueue } from '@/lib/syncQueue';
import { syncManager } from '@/lib/syncManager';
import { useSyncStore } from '@/stores/syncStore';

export async function createTransaction(
  data: Omit<LocalTransaction, 'local_id' | 'sync_status' | 'created_at' | 'updated_at'>
): Promise<LocalTransaction> {
  const now = new Date().toISOString();
  const record: LocalTransaction = {
    ...data,
    local_id: crypto.randomUUID(),
    sync_status: 'pending',
    created_at: now,
    updated_at: now,
    is_deleted: false,
    currency: 'INR',
  };

  // Write to local DB immediately (optimistic)
  await db.transactions.add(record);

  // Add to sync queue
  await enqueue('transactions', 'CREATE', record);

  // If online, attempt immediate sync
  if (useSyncStore.getState().isOnline) {
    syncManager.runFullSync().catch(console.error);
  }

  return record;
}
```

---

## 14. Testing Offline Behavior

### 14.1 Chrome DevTools Offline Simulation

1. Open DevTools → Network tab
2. Set throttle to "Offline"
3. Verify:
   - `SyncStatusBar` shows offline indicator
   - Transactions can be added
   - `sync_queue` table has pending items (Application → IndexedDB)
4. Re-enable network
5. Verify sync runs and queue is flushed

### 14.2 Playwright Offline Tests

```typescript
// tests/e2e/offline.spec.ts
import { test, expect } from '@playwright/test';

test('add transaction while offline and sync on reconnect', async ({ page, context }) => {
  await page.goto('/');
  await page.waitForSelector('[data-testid="dashboard"]');

  // Go offline
  await context.setOffline(true);
  await expect(page.locator('[data-testid="sync-status"]')).toContainText('Offline');

  // Add a transaction
  await page.click('[data-testid="add-transaction"]');
  await page.fill('[name="amount"]', '500');
  await page.fill('[name="description"]', 'Offline test transaction');
  await page.click('[data-testid="save-transaction"]');

  // Verify it appears with pending status
  await expect(page.locator('[data-testid="transaction-list"]')).toContainText('Offline test transaction');
  await expect(page.locator('[data-testid="sync-badge"]').first()).toContainText('Pending');

  // Come back online
  await context.setOffline(false);

  // Verify sync runs
  await expect(page.locator('[data-testid="sync-status"]')).toContainText('Syncing', { timeout: 10_000 });
  await expect(page.locator('[data-testid="sync-status"]')).toContainText('Synced', { timeout: 15_000 });
  await expect(page.locator('[data-testid="sync-badge"]').first()).toContainText('Synced');
});

test('conflict resolution UI appears on 409', async ({ page }) => {
  // Mock API to return 409 on transaction update
  await page.route('**/api/transactions/**', route => {
    if (route.request().method() === 'PUT') {
      route.fulfill({ status: 409, body: JSON.stringify({ error: 'Conflict' }) });
    } else {
      route.continue();
    }
  });

  // Trigger an update
  // ... (edit transaction)

  // Verify conflict UI
  await expect(page.locator('[data-testid="conflict-modal"]')).toBeVisible({ timeout: 5_000 });
  await expect(page.locator('[data-testid="conflict-modal"]')).toContainText('Sync Conflict Detected');
});
```

### 14.3 Service Worker Testing with Vitest

```typescript
// tests/unit/syncQueue.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { db } from '@/lib/db';
import { enqueue } from '@/lib/syncQueue';

beforeEach(async () => {
  await db.sync_queue.clear();
  await db.transactions.clear();
});

describe('sync queue coalescing', () => {
  it('collapses CREATE + UPDATE into single CREATE with latest payload', async () => {
    const record = { local_id: 'test-1', amount: 500, sync_status: 'pending' as const };
    await db.transactions.add({ ...record } as any);
    await enqueue('transactions', 'CREATE', record);

    const updated = { ...record, amount: 750 };
    await enqueue('transactions', 'UPDATE', updated);

    const queue = await db.sync_queue.toArray();
    expect(queue).toHaveLength(1);
    expect(queue[0].operation).toBe('CREATE');
    expect(JSON.parse(queue[0].payload).amount).toBe(750);
  });

  it('removes queue entry when CREATE + DELETE for unsynced record', async () => {
    const record = { local_id: 'test-2', amount: 300, sync_status: 'pending' as const };
    await db.transactions.add({ ...record } as any);
    await enqueue('transactions', 'CREATE', record);
    await enqueue('transactions', 'DELETE', record);

    const queue = await db.sync_queue.toArray();
    expect(queue).toHaveLength(0);
  });
});
```

---

## Appendix A: Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_API_BASE_URL` | Yes | Backend API base URL |
| `VITE_SW_ENABLED` | No | Set to `false` to disable SW in dev |
| `VITE_SYNC_PULL_INTERVAL` | No | Pull interval in ms (default: 300000) |
| `VITE_MAX_QUEUE_RETRIES` | No | Max sync retries (default: 5) |

---

## Appendix B: Browser Compatibility

| Feature | Chrome | Firefox | Safari | Edge |
|---------|--------|---------|--------|------|
| Service Worker | ✅ 45+ | ✅ 44+ | ✅ 11.1+ | ✅ 17+ |
| IndexedDB | ✅ | ✅ | ✅ | ✅ |
| Background Sync | ✅ | ❌ | ❌ | ✅ |
| Periodic Background Sync | ✅ | ❌ | ❌ | ✅ |
| `beforeinstallprompt` | ✅ | ❌ | ❌ | ✅ |
| PWA Install (iOS Safari) | N/A | N/A | Manual only | N/A |

> **Note:** Background Sync and Periodic Background Sync fall back gracefully to online-event-triggered sync on unsupported browsers. FinTrack's core offline functionality works in all modern browsers.

---

*End of OFFLINE_SYNC.md*
