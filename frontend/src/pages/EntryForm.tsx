import { FormEvent, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Paperclip } from 'lucide-react';
import { api } from '../services/api';
import { accountService } from '../services/accountService';
import { Account } from '../types/account';
import { Category } from '../services/useLedger';
import { CategoryTile, Status } from '../components/ui';
import { localDate, localTime } from '../utils/dates';
import { fileProblem, readAsDataUrl } from '../utils/files';
import type { Entry } from './Entries';

const methods = ['Cash', 'UPI', 'Debit card', 'Credit card', 'Bank transfer', 'Digital wallet', 'Other'];

/** New, edit (/entry/:kind/:id) and duplicate (?copy=1). Amount first; everything else is pre-filled. */
export function EntryForm() {
  const navigate = useNavigate();
  const { kind: routeKind, id } = useParams();
  const params = new URLSearchParams(useLocation().search);
  const copy = params.get('copy') === '1';
  const editing = !!id && !copy;
  const [kind, setKind] = useState<'expense' | 'income'>((routeKind || params.get('kind')) === 'income' ? 'income' : 'expense');
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cats, setCats] = useState<Category[]>([]);
  const [amount, setAmount] = useState('');
  const [payee, setPayee] = useState('');
  const [accountId, setAccountId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [method, setMethod] = useState('Cash');
  const [date, setDate] = useState(localDate());
  const [time, setTime] = useState(localTime());
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');
  const [fileWarning, setFileWarning] = useState('');

  useEffect(() => {
    accountService.getAccounts(true).then(list => {
      setAccounts(list);
      setAccountId(a => a || list.find(x => x.is_default && !x.is_archived)?.id || list.find(x => !x.is_archived)?.id || '');
    }).catch(e => setMessage(String(e)));
  }, []);
  useEffect(() => { api.request<Category[]>('/api/v1/categories?kind=' + kind).then(setCats).catch(e => setMessage(String(e))); }, [kind]);
  useEffect(() => {
    if (!id || !routeKind) return;
    api.request<Entry[]>(`/api/v1/transactions/${routeKind}?limit=100000`).then(list => {
      const e = list.find(x => x.id === id);
      if (!e) return setMessage('Entry not found');
      setAmount(String(e.amount)); setPayee(e.source_or_payee); setAccountId(e.account_id); setCategoryId(e.category_id || '');
      setMethod(e.payment_method || 'Cash'); setDescription(e.description || ''); setNotes(e.notes || '');
      if (editing) { setDate(e.transaction_date); setTime(e.transaction_time || ''); }
    }).catch(err => setMessage(String(err)));
  }, [id, routeKind, editing]);

  async function save(ev: FormEvent) {
    ev.preventDefault();
    setBusy(true); setMessage('');
    try {
      const payload: Record<string, unknown> = {
        amount, source_or_payee: payee, account_id: accountId, category_id: categoryId || null,
        transaction_date: date, transaction_time: time, description, notes,
      };
      if (kind === 'expense') payload.payment_method = method;
      const file = fileRef.current?.files?.[0];
      if (file?.size) {
        const problem = fileProblem(file);
        if (problem) throw Error(problem);
        payload.attachment_url = await readAsDataUrl(file);
        payload.attachment_name = file.name;
      }
      await api.request(`/api/v1/transactions/${kind}${editing ? '/' + id : ''}`, { method: editing ? 'PUT' : 'POST', body: JSON.stringify(payload) });
      navigate('/transactions?saved=1', { replace: true });
    } catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  }

  const active = accounts.filter(a => !a.is_archived || a.id === accountId);
  return (
    <form className="screen pb-0" onSubmit={save}>
      <header className="screen-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="screen-title flex-1">{editing ? 'Edit entry' : copy ? 'Duplicate entry' : 'New entry'}</h1>
      </header>

      {!editing && (
        <div className="seg" role="group" aria-label="Entry type">
          <button type="button" aria-pressed={kind === 'expense'} onClick={() => { setKind('expense'); setCategoryId(''); }}>Expense</button>
          <button type="button" aria-pressed={kind === 'income'} onClick={() => { setKind('income'); setCategoryId(''); }}>Income</button>
        </div>
      )}

      <label className="card mt-5 flex flex-col items-center py-6">
        <span className="text-sm font-semibold muted">Amount</span>
        <span className="flex items-baseline justify-center gap-1 mt-1 max-w-full">
          <span className="text-3xl font-bold" style={{ color: amount ? (kind === 'income' ? 'var(--income)' : 'var(--expense)') : 'var(--ink-3)' }}>₹</span>
          <input
            autoFocus={!id} required inputMode="decimal" type="number" step="0.01" min="0.01" placeholder="0"
            value={amount} onChange={e => setAmount(e.target.value)} aria-label="Amount in rupees"
            className="bg-transparent text-left text-[2.5rem] font-extrabold tracking-tight outline-none tabular-nums" style={{ color: 'var(--ink)', width: `${Math.max(1, amount.length) + 0.6}ch`, maxWidth: '11ch' }}
          />
        </span>
      </label>

      <div className="form-grid mt-5">
        <label className="field"><span>{kind === 'income' ? 'Received from' : 'Paid to'}</span>
          <input className="input" required value={payee} onChange={e => setPayee(e.target.value)} placeholder={kind === 'income' ? 'Employer, client…' : 'Shop, person, service…'} />
        </label>

        <div className="field">
          <span className="field-label">Category</span>
          <div className="grid grid-cols-3 gap-2">
            {cats.map(c => (
              <button
                type="button" key={c.id} aria-pressed={categoryId === c.id} onClick={() => setCategoryId(categoryId === c.id ? '' : c.id)}
                className="min-w-0 flex flex-col items-center gap-1.5 rounded-2xl px-1 py-2 transition"
                style={categoryId === c.id ? { background: 'var(--brand-soft)', outline: '2px solid var(--brand)' } : { background: 'var(--surface)' }}
              >
                <CategoryTile name={c.name} icon={c.icon} color={c.color} size={42} />
                <span className="w-full text-[11px] font-semibold leading-tight text-center line-clamp-2" style={{ color: 'var(--ink-2)', overflowWrap: 'break-word' }}>{c.name}</span>
              </button>
            ))}
          </div>
        </div>

        <label className="field"><span>Account</span>
          <select className="input" required value={accountId} onChange={e => setAccountId(e.target.value)}>
            {active.length === 0 && <option value="">Add an account first</option>}
            {active.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </label>

        {kind === 'expense' && (
          <div className="field"><span className="field-label">Paid with</span>
            <div className="flex flex-wrap gap-2">
              {methods.map(m => <button type="button" key={m} className="chip" aria-pressed={method === m} onClick={() => setMethod(m)}>{m}</button>)}
            </div>
          </div>
        )}

        <div className="field">
          <span className="field-label">Date and time</span>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,6.5rem)_auto] gap-2">
            <input className="input px-3" type="date" required value={date} onChange={e => setDate(e.target.value)} aria-label="Date" />
            <input className="input px-3" type="time" required value={time} onChange={e => setTime(e.target.value)} aria-label="Time" />
            <button type="button" className="btn-soft px-3.5" onClick={() => { setDate(localDate()); setTime(localTime()); }} aria-label="Set to now"><Clock className="w-4 h-4" />Now</button>
          </div>
        </div>

        <details className="disclosure card py-1">
          <summary>More details <span className="text-sm font-medium muted">Description, notes, receipt</span></summary>
          <div className="form-grid pb-4">
            <label className="field"><span>Description</span><input className="input" value={description} onChange={e => setDescription(e.target.value)} /></label>
            <label className="field"><span>Notes</span><textarea className="input py-3" rows={2} value={notes} onChange={e => setNotes(e.target.value)} /></label>
            {!editing && (
              <>
                <label className="btn-ghost cursor-pointer"><Paperclip className="w-4 h-4" />{fileName || 'Attach receipt (up to 3 MB)'}
                  <input ref={fileRef} type="file" accept="image/*,application/pdf" className="sr-only" onChange={e => {
                    const f = e.target.files?.[0];
                    const problem = fileProblem(f);
                    setFileWarning(problem);
                    if (problem) { e.target.value = ''; setFileName(''); } else setFileName(f?.name || '');
                  }} />
                </label>
                {fileWarning && <p role="alert" className="status error my-0">{fileWarning}</p>}
              </>
            )}
          </div>
        </details>
      </div>

      <Status message={message} />
      {/* Save stays in reach: amount + Save is the whole fast path. */}
      <div className="sticky bottom-0 -mx-5 mt-6 px-5 pt-3 pb-safe" style={{ background: 'linear-gradient(to top, var(--ground) 70%, transparent)' }}>
        <button className="btn-primary w-full mb-4" disabled={busy || !accountId}>{editing ? 'Save changes' : kind === 'income' ? 'Save income' : 'Save expense'}</button>
      </div>
    </form>
  );
}
