import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Copy, Pencil, Printer, Search, Undo2, X } from 'lucide-react';
import { api } from '../services/api';
import { accountService } from '../services/accountService';
import { Account } from '../types/account';
import { CategoryTile, Empty, inr, Sheet, Status } from '../components/ui';
import { localDate, addDays } from '../utils/dates';
import { isNative } from '../utils/files';
import { Attachment, AttachmentThumb, FilePreview } from '../components/FilePreview';

export type Entry = {
  id: string; type: 'income' | 'expense'; amount: number; account_id: string; account_name: string; category_id: string | null;
  category_name: string; category_icon?: string; category_color?: string; source_or_payee: string; description: string | null;
  notes: string | null; transaction_date: string; transaction_time: string | null; payment_method: string | null; status: string;
  reversal_reason?: string; created_at: string; updated_at: string; receipts: { file_url: string; file_name: string }[];
};
type Filter = 'all' | 'income' | 'expense';

function dayLabel(day: string) {
  const today = localDate();
  if (day === today) return 'Today';
  if (day === addDays(today, -1)) return 'Yesterday';
  return new Date(day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric' });
}

export function Entries() {
  const navigate = useNavigate();
  const params = new URLSearchParams(useLocation().search);
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [account, setAccount] = useState(params.get('account_id') || '');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [limit, setLimit] = useState(60);
  const [rows, setRows] = useState<Entry[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState<Entry>();
  const [reason, setReason] = useState('');
  const [preview, setPreview] = useState<Attachment>();
  const [message, setMessage] = useState(params.get('saved') ? 'Saved' : '');
  const [version, setVersion] = useState(0);
  const focus = params.get('focus');

  useEffect(() => { accountService.getAccounts(true).then(setAccounts).catch(e => setMessage(String(e))); }, []);
  useEffect(() => {
    let live = true;
    const q = new URLSearchParams({ search, limit: String(limit) });
    if (account) q.set('account_id', account);
    const kinds: Filter[] = filter === 'all' ? ['income', 'expense'] : [filter];
    Promise.all(kinds.map(k => api.request<Entry[]>(`/api/v1/transactions/${k}?${q}`)))
      .then(lists => {
        if (!live) return;
        const all = lists.flat().sort((a, b) => (b.transaction_date + (b.transaction_time || '') + b.created_at).localeCompare(a.transaction_date + (a.transaction_time || '') + a.created_at));
        setRows(all.slice(0, limit));
        setLoaded(true);
        if (focus) { const hit = all.find(r => r.id === focus); if (hit) setOpen(hit); }
      })
      .catch(e => live && setMessage(String(e)));
    return () => { live = false; };
  }, [filter, search, account, limit, version, focus]);

  const groups = useMemo(() => {
    const map = new Map<string, Entry[]>();
    for (const r of rows) map.set(r.transaction_date, [...(map.get(r.transaction_date) || []), r]);
    return [...map.entries()];
  }, [rows]);

  async function reverse(entry: Entry) {
    try {
      await api.request(`/api/v1/transactions/${entry.type}/${entry.id}/reverse`, { method: 'POST', body: JSON.stringify({ reversal_reason: reason }) });
      setOpen(undefined); setReason(''); setMessage('Entry reversed'); setVersion(v => v + 1);
    } catch (e) { setMessage(String(e)); }
  }

  return (
    <div className="screen">
      <header className="screen-head">
        <h1 className="screen-title">Entries</h1>
        <button className="icon-btn" aria-label={searching ? 'Close search' : 'Search entries'} onClick={() => { setSearching(!searching); setSearch(''); }}>
          {searching ? <X className="w-5 h-5" /> : <Search className="w-5 h-5" />}
        </button>
      </header>
      {searching && <input autoFocus className="input mb-4" placeholder="Search payee, description or notes" value={search} onChange={e => setSearch(e.target.value)} />}
      <div className="flex items-center gap-2 flex-wrap">
        {(['all', 'income', 'expense'] as Filter[]).map(f => (
          <button key={f} className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'income' ? 'Income' : 'Expenses'}</button>
        ))}
        <select aria-label="Filter by account" className="chip pr-8" style={{ appearance: 'none', backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23586D60' stroke-width='2' stroke-linecap='round'%3E%3Cpath d='m4 6 4 4 4-4'/%3E%3C/svg%3E\")", backgroundRepeat: 'no-repeat', backgroundPosition: 'right 10px center' }} value={account} onChange={e => setAccount(e.target.value)}>
          <option value="">All accounts</option>
          {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
        </select>
      </div>
      <Status message={message} />

      {loaded && rows.length === 0 && (
        <div className="card mt-5"><Empty icon="wallet" title={search ? 'Nothing matches that search' : 'No entries yet'}>
          {!search && <button className="btn-primary mt-4" onClick={() => navigate('/entry/new')}>Add an entry</button>}
        </Empty></div>
      )}

      {groups.map(([day, list]) => (
        <section key={day} className="mt-6">
          <h2 className="text-sm font-bold mb-2 px-1" style={{ color: 'var(--ink-2)' }}>{dayLabel(day)}</h2>
          <div className="card py-1">
            {list.map(r => (
              <button key={r.type + r.id} className="row w-full text-left" onClick={() => setOpen(r)}>
                <CategoryTile name={r.category_name} icon={r.category_icon} color={r.category_color} />
                <div className="min-w-0 flex-1">
                  <p className="row-title" style={r.status === 'reversed' ? { textDecoration: 'line-through', color: 'var(--ink-3)' } : undefined}>{r.source_or_payee}</p>
                  <p className="row-sub">{r.category_name}{r.status === 'reversed' ? ' · Reversed' : ` · ${r.account_name}`}</p>
                </div>
                <div className="text-right">
                  <p className={'amt ' + (r.status === 'reversed' ? 'muted' : r.type === 'income' ? 'amt-in' : 'amt-out')}>{r.type === 'income' ? '+' : '−'}{inr(r.amount)}</p>
                  <p className="row-sub">{r.transaction_time || ''}</p>
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}
      {rows.length >= limit && <button className="btn-ghost w-full mt-5" onClick={() => setLimit(l => l + 60)}>Show older entries</button>}

      <Sheet open={!!open} onClose={() => { setOpen(undefined); setReason(''); }} title={open?.type === 'income' ? 'Income' : 'Expense'}>
        {open && (
          <div>
            <div className="flex items-center gap-3">
              <CategoryTile name={open.category_name} icon={open.category_icon} color={open.category_color} size={52} />
              <div className="min-w-0">
                <p className="text-lg font-bold truncate">{open.source_or_payee}</p>
                <p className="row-sub">{open.category_name}</p>
              </div>
            </div>
            <p className={'text-[2rem] font-extrabold tracking-tight mt-4 ' + (open.type === 'income' ? 'amt-in' : 'amt-out')}>{open.type === 'income' ? '+' : '−'}{inr(open.amount)}</p>
            <dl className="mt-3 text-sm">
              {[
                ['Date', `${dayLabel(open.transaction_date)}${open.transaction_time ? ', ' + open.transaction_time : ''}`],
                ['Account', open.account_name],
                ...(open.payment_method ? [['Paid with', open.payment_method]] : []),
                ...(open.description ? [['Description', open.description]] : []),
                ...(open.notes ? [['Notes', open.notes]] : []),
                ['Status', open.status === 'reversed' ? `Reversed${open.reversal_reason ? ': ' + open.reversal_reason : ''}` : 'Completed'],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 py-2.5" style={{ borderTop: '1px solid var(--line)' }}>
                  <dt className="muted">{k}</dt><dd className="font-semibold text-right">{v}</dd>
                </div>
              ))}
            </dl>
            {open.receipts.map((f, i) => (
              <AttachmentThumb key={i} file={{ name: f.file_name, url: f.file_url }} onOpen={() => setPreview({ name: f.file_name, url: f.file_url })} />
            ))}
            <div className="grid grid-cols-2 gap-3 mt-5">
              {open.status === 'completed' && <Link to={`/entry/${open.type}/${open.id}`} className="btn-soft"><Pencil className="w-4 h-4" />Edit</Link>}
              <Link to={`/entry/${open.type}/${open.id}?copy=1`} className="btn-soft"><Copy className="w-4 h-4" />Duplicate</Link>
              {!isNative() && open.type === 'expense' && <button className="btn-ghost" onClick={() => window.print()}><Printer className="w-4 h-4" />Print</button>}
            </div>
            {open.status === 'completed' && (
              <details className="disclosure mt-4">
                <summary>Reverse this entry <Undo2 className="w-4 h-4 muted" /></summary>
                <p className="text-sm muted mb-3">The amount goes back to {open.account_name}. The entry stays in history, marked reversed.</p>
                <label className="field"><span>Reason</span><input className="input" value={reason} onChange={e => setReason(e.target.value)} placeholder="Entered twice" /></label>
                <button className="btn-danger w-full mt-3" disabled={reason.trim().length < 3} onClick={() => reverse(open)}>Reverse entry</button>
              </details>
            )}
          </div>
        )}
      </Sheet>
      <FilePreview file={preview} onClose={() => setPreview(undefined)} onError={setMessage} />
    </div>
  );
}
