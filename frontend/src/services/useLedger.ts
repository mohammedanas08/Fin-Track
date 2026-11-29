import { useEffect, useState } from 'react';
import { api } from './api';

export type LedgerRow = { id: string; day: string; time: string; created: string; kind: string; name: string; amount: number; account: string; aid: string; delta: number; category: string; method: string; receipts: string };
export type LedgerAccount = { id: string; name: string; balance: number; card: boolean; archived: boolean };
export type LedgerPlan = { id: string; kind: string; name: string; target: number; value: number; remaining: number; saved: number; end: string; start: string; progress: number; state: string; period: string; status: string; category_id?: string };
export type Ledger = { user: string; rows: LedgerRow[]; accounts: LedgerAccount[]; plans: LedgerPlan[] };
export type Category = { id: string; name: string; kind: string; icon: string; color: string; parent_id: string | null };

/** Loads the on-device ledger (running any due automatic schedules first) and categories. */
export function useLedger() {
  const [data, setData] = useState<{ ledger: Ledger; categories: Category[] }>();
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    (async () => {
      await api.request('/api/v1/activity/sync', { method: 'POST' });
      const [ledger, categories] = await Promise.all([
        api.request<Ledger>('/api/v1/activity/ledger'),
        api.request<Category[]>('/api/v1/categories'),
      ]);
      if (live) setData({ ledger, categories });
    })().catch(e => live && setError(String(e)));
    return () => { live = false; };
  }, []);
  return { data, error };
}

export const sumAmounts = (rows: { amount: number }[]) => rows.reduce((s, r) => s + Math.round(Number(r.amount) * 100), 0) / 100;
