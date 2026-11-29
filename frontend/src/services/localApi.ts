/**
 * On-device replacement for the old FastAPI backend.
 * Pages still call api.request('/api/v1/...'); this module answers those calls
 * from IndexedDB with the same business rules the server used.
 */
import { db as storage, Rec, TableName, TABLES } from './localDb';
import { addDays, daysBetween, lastDayOfMonth, localDate } from '../utils/dates';

/**
 * Each call works on an in-memory snapshot of the data and, only if it succeeds,
 * writes every changed row back in one IndexedDB transaction. A failed check
 * therefore changes nothing, and no code here ever runs inside an IndexedDB
 * transaction (which would auto-commit across ordinary awaits).
 */
class MemTable {
  rows: Map<string, Rec>;
  dirty = new Set<string>();
  removed = new Set<string>();
  constructor(list: Rec[]) { this.rows = new Map(list.map(r => [r.id, r])); }
  async get(id: string) { return this.rows.get(id); }
  async put(r: Rec) { this.rows.set(r.id, r); this.dirty.add(r.id); return r.id; }
  async add(r: Rec) { if (this.rows.has(r.id)) throw new Error('Duplicate record'); return this.put(r); }
  async toArray() { return [...this.rows.values()]; }
  where(field: string) {
    return { equals: (v: unknown) => ({ toArray: async () => [...this.rows.values()].filter(r => r[field] === v) }) };
  }
}
type MemDb = Record<TableName, MemTable>;
let db: MemDb;

type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const fail = (message: string): never => { throw new Error(message); };
const uid = () => crypto.randomUUID();
const now = () => new Date().toISOString();
const cents = (n: unknown) => Math.round(Number(n || 0) * 100);
const money = (n: unknown) => cents(n) / 100;
const plus = (...values: unknown[]) => values.reduce<number>((s, v) => s + cents(v), 0) / 100;
const text = (v: unknown) => (v == null ? '' : String(v).trim());
const fold = (v: unknown) => text(v).toLocaleLowerCase();
const positive = (v: unknown, label = 'Amount') => {
  const n = money(v);
  if (!(n > 0)) fail(`${label} must be greater than zero`);
  return n;
};

// ---------- accounts ----------
const isCard = (a: Rec) => a.type === 'credit_card';

async function getAccount(id: string, active = false) {
  const a = await db.accounts.get(String(id));
  if (!a) fail('Account not found');
  if (active && a!.is_archived) fail('Choose an active account');
  return a!;
}

/** Apply a signed movement of funds (positive = money in) to an account. */
async function move(a: Rec, fundsIn: number) {
  a.current_balance = plus(a.current_balance, isCard(a) ? -fundsIn : fundsIn);
  a.updated_at = now();
  await db.accounts.put(a);
}

const entryEffect = (kind: string, amount: number) => (kind === 'income' ? amount : -amount);

async function accounts(seg: string[], method: string, q: URLSearchParams, body: Body) {
  const [, id, action] = seg;
  if (method === 'GET' && !id) {
    const all = (await db.accounts.toArray())
      .filter(a => q.get('include_archived') === 'true' || !a.is_archived)
      .filter(a => !q.get('account_type') || a.type === q.get('account_type'));
    return all.sort((a, b) => Number(b.is_default) - Number(a.is_default) || a.type.localeCompare(b.type) || a.name.localeCompare(b.name));
  }
  if (method === 'GET' && id === 'summary') {
    const types = ['cash', 'bank', 'savings', 'digital_wallet', 'credit_card', 'other'];
    const breakdown: Record<string, { count: number; total_balance: number }> = Object.fromEntries(types.map(t => [t, { count: 0, total_balance: 0 }]));
    let funds = 0, liabilities = 0, limit = 0;
    const active = (await db.accounts.toArray()).filter(a => !a.is_archived);
    for (const a of active) {
      const b = breakdown[a.type] || (breakdown[a.type] = { count: 0, total_balance: 0 });
      b.count++; b.total_balance = plus(b.total_balance, a.current_balance);
      if (isCard(a)) { liabilities = plus(liabilities, a.current_balance); limit = plus(limit, a.credit_limit); }
      else funds = plus(funds, a.current_balance);
    }
    return {
      currency: 'INR', total_available_funds: funds, total_credit_card_liabilities: liabilities,
      total_credit_limit: limit, available_credit: Math.max(0, plus(limit, -liabilities)),
      net_worth: plus(funds, -liabilities), breakdown_by_type: breakdown, total_accounts_count: active.length,
    };
  }
  if (method === 'POST' && !id) {
    const name = text(body.name);
    if (name.length < 2) fail('Account name must be at least 2 characters');
    const all = await db.accounts.toArray();
    if (all.some(a => !a.is_archived && fold(a.name) === fold(name))) fail(`An active account with name '${name}' already exists`);
    const makeDefault = !!body.is_default || all.length === 0;
    if (makeDefault) for (const a of all) if (a.is_default) await db.accounts.put({ ...a, is_default: false });
    const opening = money(body.opening_balance);
    const account: Rec = {
      id: uid(), user_id: 'local', name, type: body.type || 'bank',
      bank_name: text(body.bank_name) || null, account_number_last4: text(body.account_number_last4) || null,
      currency: 'INR', opening_balance: opening, current_balance: opening,
      credit_limit: body.credit_limit == null || body.credit_limit === '' ? null : money(body.credit_limit),
      billing_cycle_day: body.billing_cycle_day ? Number(body.billing_cycle_day) : null,
      color: body.color || '#127A53', icon: body.icon || 'landmark', is_default: makeDefault, is_archived: false,
      notes: text(body.notes) || null, created_at: now(), updated_at: now(),
    };
    await db.accounts.add(account);
    if (opening !== 0) await addAdjustment(account, 0, opening, 'Initial opening balance creation', 'opening_balance');
    return account;
  }
  const a = await getAccount(id);
  if (method === 'GET' && !action) return a;
  if (method === 'GET' && action === 'history') {
    return (await db.adjustments.where('account_id').equals(a.id).toArray()).sort((x, y) => y.created_at.localeCompare(x.created_at));
  }
  if (method === 'PUT' && !action) {
    if (body.name != null && text(body.name)) {
      const name = text(body.name);
      if ((await db.accounts.toArray()).some(o => o.id !== a.id && !o.is_archived && fold(o.name) === fold(name))) fail(`Another active account with name '${name}' already exists`);
      a.name = name;
    }
    for (const k of ['type', 'credit_limit', 'billing_cycle_day', 'color', 'icon'] as const) if (body[k] != null) a[k] = body[k];
    for (const k of ['bank_name', 'account_number_last4', 'notes'] as const) if (body[k] != null) a[k] = text(body[k]) || null;
    if (body.is_default === true) await setDefault(a);
    if (body.is_archived != null) {
      if (body.is_archived && a.is_default) fail('Cannot archive the default account. Please set another account as default first.');
      a.is_archived = !!body.is_archived;
    }
    a.updated_at = now();
    await db.accounts.put(a);
    return a;
  }
  if (method === 'POST' && action === 'adjust-balance') {
    if (a.is_archived) fail('Cannot adjust balance of an archived account');
    if (text(body.reason).length < 3) fail('Enter a reason of at least 3 characters');
    const previous = money(a.current_balance), next = money(body.new_balance);
    return addAdjustment(a, previous, next, text(body.reason), body.adjustment_type || 'manual_correction');
  }
  if (method === 'POST' && action === 'reconcile') {
    if (a.is_archived) fail('Cannot reconcile an archived account');
    const previous = money(a.current_balance), statement = money(body.statement_balance), discrepancy = plus(statement, -previous);
    if (discrepancy === 0) {
      return { account_id: a.id, previous_balance: previous, statement_balance: statement, discrepancy: 0, is_balanced: true, message: 'Account balance is perfectly matched with statement. No adjustment necessary.', adjustment: null };
    }
    let reason = text(body.notes) || 'Statement balance reconciliation';
    if (body.statement_date) reason += ` (as of ${body.statement_date})`;
    const adjustment = await addAdjustment(a, previous, statement, reason, 'reconciliation');
    return { account_id: a.id, previous_balance: previous, statement_balance: statement, discrepancy, is_balanced: false, message: `Discrepancy of ${discrepancy > 0 ? '+' : ''}₹${discrepancy} detected and reconciled.`, adjustment };
  }
  if (method === 'PUT' && action === 'default') {
    if (a.is_archived) fail('Cannot set an archived account as default');
    await setDefault(a);
    await db.accounts.put(a);
    return a;
  }
  if (method === 'PUT' && action === 'archive') {
    if (!a.is_archived && a.is_default) fail('Cannot archive default account. Please designate another account as default first.');
    a.is_archived = !a.is_archived; a.updated_at = now();
    await db.accounts.put(a);
    return a;
  }
  return fail('Unknown account action');
}

async function setDefault(a: Rec) {
  for (const o of await db.accounts.toArray()) if (o.is_default && o.id !== a.id) await db.accounts.put({ ...o, is_default: false });
  a.is_default = true;
}

async function addAdjustment(a: Rec, previous: number, next: number, reason: string, type: string) {
  const adj = { id: uid(), account_id: a.id, user_id: 'local', previous_balance: previous, new_balance: next, adjustment_amount: plus(next, -previous), reason, adjustment_type: type, created_at: now() };
  a.current_balance = next; a.updated_at = now();
  await db.accounts.put(a);
  await db.adjustments.add(adj);
  return adj;
}

// ---------- categories ----------
const DEFAULTS: Record<string, string> = {
  income: 'Salary|Business|Freelancing|Allowance|Rental income|Gifts|Refunds|Other income',
  expense: 'Food & Groceries|Transportation|Fuel|Shopping|Education|Healthcare|Electricity|Mobile & Internet|Family Expenses|Travel|Entertainment|Rent|Subscriptions|Miscellaneous',
};

async function seedCategories() {
  if (await db.items.get('meta:categories-seeded')) return;
  for (const [kind, names] of Object.entries(DEFAULTS)) {
    for (const [i, name] of names.split('|').entries()) {
      await db.categories.add({ id: uid(), kind, name, icon: '', color: '', parent_id: null, is_system: true, is_archived: false, sort_order: i });
    }
  }
  await db.items.put({ id: 'meta:categories-seeded', kind: 'meta' });
}

async function validateParent(kind: string, parentId: string | null, current?: string) {
  const seen = new Set([current]);
  while (parentId) {
    const p = await db.categories.get(parentId);
    if (!p || p.kind !== kind || p.is_archived || seen.has(parentId)) fail('Invalid parent category');
    seen.add(parentId);
    parentId = p!.parent_id;
  }
}

async function categories(seg: string[], method: string, q: URLSearchParams, body: Body) {
  const [, id, action] = seg;
  await seedCategories();
  if (method === 'GET') {
    return (await db.categories.toArray())
      .filter(c => !c.is_archived && (!q.get('kind') || c.kind === q.get('kind')))
      .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  }
  if (method === 'POST' && id && action === 'archive') {
    const c = await db.categories.get(id) || fail('Category not found');
    if ((await db.categories.toArray()).some(x => x.parent_id === id && !x.is_archived)) fail('Move or archive active subcategories first');
    await db.categories.put({ ...c, is_archived: true });
    return { archived: true };
  }
  const name = text(body.name), kind = body.kind;
  if (name.length < 2 || !['income', 'expense'].includes(kind)) fail('Choose an income or expense category and enter a name');
  const parent = body.parent_id || null;
  await validateParent(kind, parent, id);
  const duplicate = (await db.categories.toArray()).some(c => c.id !== id && c.kind === kind && !c.is_archived && fold(c.name) === fold(name));
  if (duplicate) fail(`A ${kind} category named '${name}' already exists`);
  if (method === 'POST') {
    const c = { id: uid(), name, kind, color: body.color || '#10B981', icon: body.icon || 'tag', parent_id: parent, is_system: false, is_archived: false, sort_order: 99 };
    await db.categories.add(c);
    return c;
  }
  const c = await db.categories.get(id);
  if (!c || c.is_archived) fail('Category not found');
  if (c!.kind !== kind) fail('Category type cannot change');
  Object.assign(c!, { name, color: body.color || '#10B981', icon: body.icon || 'tag', parent_id: parent });
  await db.categories.put(c!);
  return c;
}

// ---------- income & expense entries ----------
async function enrich(tx: Rec) {
  const a = await db.accounts.get(tx.account_id);
  const c = tx.category_id ? await db.categories.get(tx.category_id) : undefined;
  return { ...tx, account_name: a?.name, account_type: a?.type, category_name: c?.name || 'Uncategorized', category_icon: c?.icon, category_color: c?.color, receipts: tx.receipts || [] };
}

async function checkCategory(id: unknown, kind: string) {
  if (!id) return null;
  const c = await db.categories.get(String(id));
  if (!c || c.kind !== kind) fail('Selected category not found');
  return c!.id;
}

function checkDateTime(day: unknown, time: unknown) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(day))) fail('Choose a valid date');
  if (time && !/^\d{2}:\d{2}(:\d{2})?$/.test(String(time))) fail('Choose a valid time');
}

/** Create a completed income/expense entry and move the account balance. Used by entries, imports and schedules. */
async function postEntry(a: Rec, kind: string, fields: Body) {
  const amount = positive(fields.amount);
  const tx: Rec = {
    id: uid(), account_id: a.id, category_id: fields.category_id || null, type: kind,
    payment_method: fields.payment_method || null, status: 'completed', amount,
    source_or_payee: text(fields.source_or_payee), description: text(fields.description) || null, notes: text(fields.notes) || null,
    transaction_date: fields.transaction_date, transaction_time: fields.transaction_time || null,
    is_recurring: !!fields.is_recurring, receipts: fields.receipts || [], created_at: now(), updated_at: now(),
  };
  await db.transactions.add(tx);
  await move(a, entryEffect(kind, amount));
  return tx;
}

async function reverseEntry(tx: Rec, reason: string) {
  const a = await getAccount(tx.account_id);
  await move(a, -entryEffect(tx.type, tx.amount));
  Object.assign(tx, { status: 'reversed', reversal_reason: reason, reversed_at: now(), updated_at: now() });
  await db.transactions.put(tx);
}

async function transactions(seg: string[], method: string, q: URLSearchParams, body: Body) {
  const [, kind, id, action] = seg;
  if (!['income', 'expense'].includes(kind)) fail('Unknown entry type');
  if (method === 'GET') {
    const search = fold(q.get('search'));
    const rows = (await db.transactions.where('type').equals(kind).toArray()).filter(t =>
      !t.deleted_at &&
      (!q.get('account_id') || t.account_id === q.get('account_id')) &&
      (!q.get('category_id') || t.category_id === q.get('category_id')) &&
      (!q.get('status') || t.status === q.get('status')) &&
      (!q.get('start_date') || t.transaction_date >= q.get('start_date')!) &&
      (!q.get('end_date') || t.transaction_date <= q.get('end_date')!) &&
      (!search || [t.source_or_payee, t.description, t.notes].some(v => fold(v).includes(search))));
    rows.sort((a, b) => (b.transaction_date + (b.transaction_time || '') + b.created_at).localeCompare(a.transaction_date + (a.transaction_time || '') + a.created_at));
    const skip = Number(q.get('skip') || 0), limit = Number(q.get('limit') || 50);
    return Promise.all(rows.slice(skip, skip + limit).map(enrich));
  }
  if (method === 'POST' && !id) {
    const a = await getAccount(body.account_id);
    if (a.is_archived) fail('Cannot record an entry in an archived account');
    if (!text(body.source_or_payee)) fail(kind === 'income' ? 'Enter the income source' : 'Enter the merchant or payee');
    checkDateTime(body.transaction_date, body.transaction_time);
    const receipts = body.attachment_url ? [{ file_url: body.attachment_url, file_name: body.attachment_name || 'Supporting Document' }] : [];
    const tx = await postEntry(a, kind, { ...body, category_id: await checkCategory(body.category_id, kind), receipts, payment_method: kind === 'expense' ? body.payment_method : null });
    return enrich(tx);
  }
  const tx = await db.transactions.get(id);
  if (!tx || tx.type !== kind || tx.deleted_at) fail('Entry not found');
  if (tx!.status === 'reversed') fail('This entry was already reversed');
  if (method === 'POST' && action === 'reverse') {
    const reason = text(body.reversal_reason);
    if (reason.length < 3) fail('Enter a reason of at least 3 characters');
    await reverseEntry(tx!, reason);
    return enrich(tx!);
  }
  if (method === 'PUT') {
    const amount = body.amount != null && body.amount !== '' ? positive(body.amount) : tx!.amount;
    const targetId = body.account_id || tx!.account_id;
    if (targetId !== tx!.account_id || cents(amount) !== cents(tx!.amount)) {
      await move(await getAccount(tx!.account_id), -entryEffect(kind, tx!.amount));
      const target = await getAccount(targetId);
      if (target.is_archived) fail('Target account invalid or archived');
      await move(target, entryEffect(kind, amount));
      tx!.account_id = target.id; tx!.amount = amount;
    }
    if (body.transaction_date != null) checkDateTime(body.transaction_date, body.transaction_time);
    if (body.category_id !== undefined) tx!.category_id = await checkCategory(body.category_id, kind);
    for (const k of ['source_or_payee', 'transaction_date'] as const) if (body[k] != null && text(body[k])) tx![k] = text(body[k]);
    for (const k of ['description', 'notes', 'transaction_time', 'payment_method'] as const) if (body[k] != null) tx![k] = text(body[k]) || null;
    tx!.updated_at = now();
    await db.transactions.put(tx!);
    return enrich(tx!);
  }
  return fail('Unknown entry action');
}

// ---------- budgets and borrowed / lent records ----------
/** The category plus every sub-category under it. */
async function withSubcategories(id: string) {
  const all = await db.categories.toArray();
  const ids = new Set([id]);
  for (let grew = true; grew;) {
    grew = false;
    for (const c of all) if (c.parent_id && ids.has(c.parent_id) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
  }
  return ids;
}

/**
 * Spending against a budget. An "All expenses" budget counts every expense; a category
 * budget counts only its category (and sub-categories). So a Travel expense counts in the
 * Travel budget and in the overall budget, never in another category's budget.
 */
async function spent(p: Rec) {
  const cats = p.category_id ? await withSubcategories(p.category_id) : null;
  return (await db.transactions.where('type').equals('expense').toArray())
    .filter(t => t.status === 'completed' && !t.deleted_at && t.transaction_date >= p.start && t.transaction_date <= p.end && (!cats || cats.has(t.category_id)))
    .reduce((s, t) => plus(s, t.amount), 0);
}

export async function planSummary(p: Rec) {
  const history = (await db.events.where('plan_id').equals(p.id).toArray()).sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id));
  const target = plus(p.amount, p.carry);
  const today = localDate();
  let value = history.reduce((s, e) => plus(s, e.amount), 0);
  let status = p.state;
  if (p.kind === 'budget') {
    value = await spent(p);
    const pct = (value * 100) / target;
    status = pct >= 100 ? 'Reached or exceeded' : pct >= 90 ? 'Near limit' : pct >= 75 ? 'Approaching limit' : 'Within budget';
  } else {
    status = cents(value) === cents(target) ? 'Completed' : today > p.end ? 'Overdue' : value ? 'Partially paid' : 'Pending';
  }
  const remaining = plus(target, -value);
  // Exact due wording for borrowed and lent records, shown from a week before the due date.
  let reminder = '';
  if (p.kind !== 'budget' && status !== 'Completed' && remaining > 0) {
    const days = daysBetween(today, p.end);
    if (days < 0) reminder = `Overdue by ${-days} day${days === -1 ? '' : 's'}`;
    else if (days === 0) reminder = 'Due today';
    else if (days === 1) reminder = 'Due tomorrow';
    else if (days <= 7) reminder = `Due in ${days} days`;
  }
  // For budgets, whatever is left unspent counts as saved.
  const saved = p.kind === 'budget' ? Math.max(0, remaining) : 0;
  return { ...p, value, remaining, target, saved, progress: Math.round((value * 10000) / target) / 100, status, reminder, history };
}

/**
 * One budget per category for any given dates (the overall "All expenses" budget is its
 * own slot). An overall budget and category budgets can run together: the overall one is
 * the total limit and category budgets are limits inside it.
 */
async function checkBudgetOverlap(row: Rec) {
  const fmt = (d: string) => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const clash = (await db.plans.where('kind').equals('budget').toArray())
    .find(p => p.id !== row.id && p.start <= row.end && p.end >= row.start && (p.category_id || null) === (row.category_id || null));
  if (!clash) return;
  const span = `${fmt(clash.start)} – ${fmt(clash.end)}`;
  if (row.category_id) {
    const name = (await db.categories.get(row.category_id))?.name || 'This category';
    fail(`${name} already has a budget for these dates: "${clash.name}" (${span}). Pick other dates, or edit or delete "${clash.name}".`);
  }
  fail(`"${clash.name}" is already your overall budget (all spending) for ${span}. To budget one category, choose that category under "Budget for". If "${clash.name}" was meant for one category, open it and change its "Budget for".`);
}

async function plans(seg: string[], method: string, _q: URLSearchParams, body: Body) {
  const [, id, action] = seg;
  if (method === 'GET') {
    const all = await db.plans.toArray();
    all.sort((a, b) => b.start.localeCompare(a.start) || a.name.localeCompare(b.name));
    return Promise.all(all.map(planSummary));
  }
  if (method === 'POST' && !id) {
    const kind = body.kind;
    if (!['budget', 'borrowed', 'lent'].includes(kind)) fail('Choose a budget, borrowed or lent record');
    const name = text(body.name);
    if (!name) fail('Enter a name');
    const amount = positive(body.amount);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(body.start)) fail('Choose a start date');
    const row: Rec = {
      id: uid(), kind, name, amount, start: body.start, end: body.end || null, period: body.period || 'monthly',
      rollover: !!body.rollover, account_id: body.account_id || null, category_id: body.category_id || null,
      notes: text(body.notes), contact: text(body.contact), document: body.document || '', filename: body.filename || '',
      state: 'active', carry: 0,
    };
    if (kind === 'budget') {
      if (row.period === 'daily') row.end = row.start;
      else if (row.period === 'weekly') row.end = addDays(row.start, 6);
      else if (row.period === 'monthly') { row.start = row.start.slice(0, 8) + '01'; row.end = lastDayOfMonth(row.start); }
      if (row.category_id) {
        const c = await db.categories.get(row.category_id);
        if (!c || c.kind !== 'expense' || c.is_archived) fail('Choose an expense category');
      }
      if (row.rollover) {
        const prior = (await db.plans.where('kind').equals('budget').toArray())
          .filter(p => p.period === row.period && (p.category_id || null) === row.category_id && p.end === addDays(row.start, -1))
          .sort((a, b) => b.start.localeCompare(a.start))[0];
        if (prior) row.carry = Math.max(0, plus(prior.amount, prior.carry, -(await spent(prior))));
      }
    } else {
      const a = await getAccount(row.account_id, true);
      await move(a, kind === 'borrowed' ? amount : -amount);
    }
    if (!row.end || row.end < row.start) fail('End date must be on or after the start date');
    if (kind === 'budget') await checkBudgetOverlap(row);
    await db.plans.add(row);
    return { id: row.id };
  }
  if (method === 'PUT' && id && !action) {
    // Edit a budget's name, amount or category. Loans aren't editable: their amount moved money.
    const p = await db.plans.get(id);
    if (!p) fail('Record not found');
    if (p!.kind !== 'budget') fail('Only budgets can be edited');
    const next: Rec = { ...p! };
    if (body.name !== undefined) { next.name = text(body.name); if (!next.name) fail('Enter a name'); }
    if (body.amount !== undefined) next.amount = positive(body.amount);
    if (body.category_id !== undefined) {
      next.category_id = body.category_id || null;
      if (next.category_id) {
        const c = await db.categories.get(next.category_id);
        if (!c || c.kind !== 'expense' || c.is_archived) fail('Choose an expense category');
      }
    }
    await checkBudgetOverlap(next);
    await db.plans.put(next);
    return { saved: true };
  }
  if (method === 'DELETE' && id && !action) {
    // Only budgets can be deleted: they never moved money. Loans keep their history.
    const p = await db.plans.get(id);
    if (!p) fail('Record not found');
    if (p!.kind !== 'budget') fail('Only budgets can be deleted');
    db.plans.rows.delete(id);
    db.plans.removed.add(id);
    return { deleted: true };
  }
  if (method === 'POST' && action === 'events') {
    const p = await db.plans.get(id);
    if (!p) fail('Record not found');
    if (body.action !== 'repay' || !['lent', 'borrowed'].includes(p!.kind)) fail('Unsupported action');
    const info = await planSummary(p!);
    const amount = positive(body.amount);
    if (body.date < p!.start || p!.state !== 'active') fail('Check the amount, date and record status');
    if (amount > info.remaining) fail('Amount exceeds outstanding principal');
    const a = await getAccount(body.account_id || p!.account_id, true);
    await move(a, p!.kind === 'lent' ? amount : -amount);
    await db.events.add({ id: uid(), plan_id: p!.id, action: 'repay', amount, date: body.date, account_id: a.id });
    return { saved: true };
  }
  return fail('Unknown plan action');
}

// ---------- activity: ledger, schedules, imports, statements ----------
const item = (kind: string, data: Body, id = uid()) => db.items.put({ id, kind, data });
async function itemOf(kind: string, id: string) {
  const r = await db.items.get(id);
  if (!r || r.kind !== kind) fail('Record not found');
  return r!;
}

function nextOccurrence(day: string, s: Body) {
  const step = Number(s.interval) || 1;
  if (s.frequency === 'daily' || s.frequency === 'weekly') return addDays(day, step * (s.frequency === 'weekly' ? 7 : 1));
  const [y, m] = day.split('-').map(Number);
  const month = y * 12 + (m - 1) + step * (s.frequency === 'yearly' ? 12 : 1);
  const ny = Math.floor(month / 12), nm = month % 12;
  const wanted = Number(String(s.start).slice(8, 10));
  const max = new Date(ny, nm + 1, 0).getDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(wanted, max)).padStart(2, '0')}`;
}

async function processSchedule(row: Rec, expected?: string) {
  const s = { ...row.data };
  const day = s.next;
  if (s.paused || day > localDate() || (s.end && day > s.end) || (expected && day !== expected)) return false;
  const a = await getAccount(s.account_id, true);
  let amount = money(s.amount);
  if (s.kind === 'repayment') {
    const loan = await db.plans.get(s.loan_id);
    if (!loan) fail('Loan not found');
    amount = Math.min(amount, (await planSummary(loan!)).remaining);
    if (amount > 0) {
      await move(a, loan!.kind === 'lent' ? amount : -amount);
      await db.events.add({ id: uid(), plan_id: loan!.id, action: 'repay', amount, date: day, account_id: a.id });
    } else s.paused = true;
  } else {
    await postEntry(a, s.kind, { amount, transaction_date: day, source_or_payee: s.name, description: s.name, is_recurring: true });
  }
  s.next = nextOccurrence(day, s);
  await db.items.put({ ...row, data: s });
  return true;
}

export async function runDueSchedules() {
  for (const row of await db.items.where('kind').equals('schedule').toArray()) {
    if (!row.data.automatic) continue;
    let current = row;
    for (let i = 0; i < 100 && (await processSchedule(current)); i++) current = (await db.items.get(row.id))!;
  }
}

async function ledger() {
  const accountsById = new Map((await db.accounts.toArray()).map(a => [a.id, a]));
  const categoriesById = new Map((await db.categories.toArray()).map(c => [c.id, c]));
  const rows: Body[] = [];
  const line = (id: string, day: string, kind: string, name: string, amount: number, a: Rec | undefined, fundsIn: number, extra: Body = {}) => {
    if (!a) return;
    rows.push({ id, day, time: '', created: '', kind, name, amount: money(amount), account: a.name, aid: a.id, delta: isCard(a) ? -fundsIn : fundsIn, category: 'Uncategorized', method: 'Unspecified', receipts: '', ...extra });
  };
  for (const t of await db.transactions.toArray()) {
    if (t.status !== 'completed' || t.deleted_at) continue;
    line(t.id, t.transaction_date, t.type, t.description || t.source_or_payee, t.amount, accountsById.get(t.account_id), entryEffect(t.type, t.amount), {
      time: t.transaction_time || '', created: t.created_at, category: categoriesById.get(t.category_id)?.name || 'Uncategorized',
      method: t.payment_method || 'Unspecified', receipts: (t.receipts || []).map((r: Rec) => r.file_name).join(', '), version: t.updated_at,
    });
  }
  for (const adj of await db.adjustments.toArray()) {
    const a = accountsById.get(adj.account_id);
    if (!a) continue;
    const fundsIn = isCard(a) ? -adj.adjustment_amount : adj.adjustment_amount;
    line(adj.id, localDate(new Date(adj.created_at)), 'adjustment', adj.reason, Math.abs(adj.adjustment_amount), a, fundsIn, { created: adj.created_at });
  }
  const summaries = [];
  for (const p of await db.plans.toArray()) {
    const info: Rec = await planSummary(p);
    const history: Rec[] = info.history;
    const rest = { ...info };
    for (const k of ['document', 'history', 'contact', 'notes']) delete rest[k];
    summaries.push(rest);
    if (p.kind === 'lent' || p.kind === 'borrowed') {
      const sign = p.kind === 'borrowed' ? 1 : -1;
      line(p.id, p.start, p.kind, p.name, p.amount, accountsById.get(p.account_id), sign * p.amount);
      for (const e of history) line(e.id, e.date, 'repayment', p.name, e.amount, accountsById.get(e.account_id), -sign * e.amount);
    }
  }
  return {
    user: localStorage.getItem('fintrack-name') || 'Personal',
    rows,
    accounts: [...accountsById.values()].map(a => ({ id: a.id, name: a.name, balance: a.current_balance, card: isCard(a), archived: a.is_archived })),
    plans: summaries,
  };
}

async function activity(seg: string[], _method: string, q: URLSearchParams, body: Body) {
  const [, area, id, action] = seg;
  if (area === 'sync') { await runDueSchedules(); return { synced: true }; }
  if (area === 'ledger') return ledger();
  if (area === 'records') return (await db.items.where('kind').equals(id).toArray()).map(r => ({ id: r.id, ...r.data }));
  if (area === 'schedules' && !id) {
    await getAccount(body.account_id, true);
    if (!text(body.name)) fail('Enter a payment name');
    if (!['income', 'expense', 'repayment'].includes(body.kind)) fail('Choose a schedule type');
    const amount = positive(body.amount);
    if (body.end && body.end < body.start) fail('End precedes start');
    if (body.kind === 'repayment') {
      const loan = body.loan_id && await db.plans.get(body.loan_id);
      if (!loan || !['lent', 'borrowed'].includes(loan.kind)) fail('Choose an outstanding loan');
    }
    await item('schedule', { ...body, name: text(body.name), amount, interval: Number(body.interval) || 1, next: body.start, paused: false });
    return { saved: true };
  }
  if (area === 'schedules') {
    const row = await itemOf('schedule', id);
    if (action === 'confirm') {
      if (!(await processSchedule(row, q.get('expected') || undefined))) fail('Occurrence is not due or was already processed');
    } else await db.items.put({ ...row, data: { ...row.data, paused: action === 'pause' } });
    return { saved: true };
  }
  if (area === 'imports' && !id) {
    const a = await getAccount(body.account_id, true);
    const existing = (await db.transactions.where('account_id').equals(a.id).toArray()).filter(t => t.status === 'completed' && !t.deleted_at);
    const ids: string[] = [];
    for (const r of body.rows || []) {
      const amount = positive(r.amount);
      checkDateTime(r.day, null);
      const duplicate = existing.some(t => t.type === r.kind && cents(t.amount) === cents(amount) && t.transaction_date === r.day && (t.description === r.name || t.source_or_payee === r.name));
      if (duplicate) continue;
      const tx = await postEntry(a, r.kind, { amount, transaction_date: r.day, source_or_payee: r.name, description: r.name, category_id: await checkCategory(r.category_id, r.kind) });
      ids.push(tx.id);
    }
    await item('import', { name: text(body.name), date: localDate(), ids, reversed: false });
    return { count: ids.length };
  }
  if (area === 'imports' && action === 'reverse') {
    const row = await itemOf('import', id);
    for (const key of row.data.ids) {
      const tx = await db.transactions.get(key);
      if (tx && tx.status === 'completed' && !tx.deleted_at) await reverseEntry(tx, 'Statement import reversed');
    }
    await db.items.put({ ...row, data: { ...row.data, reversed: true } });
    return { saved: true };
  }
  if (area === 'statements') {
    const number = `FT-${new Date().getFullYear()}-${uid().replace(/-/g, '').slice(0, 12).toUpperCase()}`;
    const data = { ...body, number, user: localStorage.getItem('fintrack-name') || 'Personal', generated: localDate() };
    const id2 = uid();
    await item('statement', data, id2);
    return { id: id2, ...data };
  }
  return fail('Unknown activity action');
}

const routes: Record<string, (seg: string[], method: string, q: URLSearchParams, body: Body) => Promise<unknown>> = {
  accounts, categories, transactions, plans, activity,
};

async function execute(endpoint: string, options: RequestInit) {
  const url = new URL(endpoint, 'http://local');
  const seg = url.pathname.replace(/^\/api\/v1\/?/, '').replace(/\/$/, '').split('/');
  const route = routes[seg[0]];
  if (!route) throw new Error('Not available in the offline app: ' + seg[0]);
  const method = (options.method || 'GET').toUpperCase();
  const body = options.body ? JSON.parse(String(options.body)) : {};

  const loaded = await Promise.all(TABLES.map(t => storage.table(t).toArray()));
  db = Object.fromEntries(TABLES.map((t, i) => [t, new MemTable(loaded[i] as Rec[])])) as MemDb;
  const snapshot = db;
  const result = await route(seg, method, url.searchParams, body);

  const changes = TABLES.map(t => [t, [...snapshot[t].dirty].filter(id => snapshot[t].rows.has(id)).map(id => snapshot[t].rows.get(id)!), [...snapshot[t].removed]] as const)
    .filter(([, rows, gone]) => rows.length || gone.length);
  if (changes.length) {
    await storage.transaction('rw', storage.tables, async () => {
      for (const [t, rows, gone] of changes) {
        if (rows.length) await storage.table(t).bulkPut(rows);
        if (gone.length) await storage.table(t).bulkDelete([...gone]);
      }
    });
  }
  return result;
}

// Run calls one at a time so two screens loading at once can't overwrite each other's changes.
let queue: Promise<unknown> = Promise.resolve();
export function handle<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const run = queue.then(() => execute(endpoint, options));
  queue = run.catch(() => undefined);
  return run as Promise<T>;
}
