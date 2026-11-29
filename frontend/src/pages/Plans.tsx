import { FormEvent, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api';
import { accountService } from '../services/accountService';
import { Account } from '../types/account';
import { localDate } from '../utils/dates';
import { budgetPicture, finishedSavings } from '../utils/budgets';
import { fileProblem, readAsDataUrl } from '../utils/files';
import { Attachment, AttachmentThumb, FilePreview } from '../components/FilePreview';
import { CategoryTile, colorFor, Empty, inr, Sheet, Status } from '../components/ui';

type Mode = 'budget' | 'debt';
type Plan = {
  id: string; kind: string; name: string; start: string; end: string; amount: number; target: number; carry: number; value: number;
  remaining: number; saved: number; progress: number; period: string; category_id: string; account_id: string; state: string;
  status: string; reminder: string; contact: string; notes: string; document: string; filename: string;
  history: { id: string; action: string; date: string; amount: number; account_id: string }[];
};
const today = () => localDate();
const fmtDate = (d: string) => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Donut drawn from conic-gradient segments; centre shows the total. */
function Donut({ parts, total, label }: { parts: { name: string; value: number; color: string }[]; total: number; label: string }) {
  let at = 0;
  const sum = parts.reduce((s, p) => s + p.value, 0) || 1;
  const stops = parts.map(p => { const from = at; at += (p.value * 100) / sum; return `${p.color} ${from}% ${at}%`; }).join(',');
  return (
    <div className="relative w-36 h-36 shrink-0 rounded-full" style={{ background: parts.length ? `conic-gradient(${stops})` : 'var(--brand-soft)' }} role="img" aria-label={label}>
      <div className="absolute inset-[18px] rounded-full flex flex-col items-center justify-center text-center" style={{ background: 'var(--surface)' }}>
        <span className="text-[15px] font-extrabold tabular-nums">{inr(total).replace('.00', '')}</span>
        <span className="text-[11px] font-semibold muted">spent</span>
      </div>
    </div>
  );
}

export function Plans({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const [rows, setRows] = useState<Plan[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cats, setCats] = useState<{ id: string; name: string; icon: string; color: string }[]>([]);
  const [period, setPeriod] = useState('monthly');
  const [revision, reload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<Plan>();
  const [fileWarning, setFileWarning] = useState('');
  const [preview, setPreview] = useState<Attachment>();

  useEffect(() => {
    let active = true;
    Promise.all([api.request<Plan[]>('/api/v1/plans'), accountService.getAccounts(true), api.request<typeof cats>('/api/v1/categories?kind=expense')])
      .then(([plans, list, categories]) => { if (active) { setRows(plans); setAccounts(list); setCats(categories); setOpen(o => o && plans.find(p => p.id === o.id)); } })
      .catch(e => active && setMessage(String(e)));
    return () => { active = false; };
  }, [revision]);

  const list = rows.filter(p => (mode === 'debt' ? ['lent', 'borrowed'].includes(p.kind) : p.kind === mode));
  const options = accounts.filter(a => !a.is_archived).map(a => <option key={a.id} value={a.id}>{a.name}</option>);
  const accountName = (id: string) => accounts.find(a => a.id === id)?.name || '—';
  const category = (id: string) => cats.find(c => c.id === id);
  const categoryName = (id: string) => category(id)?.name || (id ? 'Archived category' : 'All expenses');

  async function editBudget(event: FormEvent<HTMLFormElement>, p: Plan) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>;
    setBusy(true); setMessage('');
    try {
      await api.request('/api/v1/plans/' + p.id, { method: 'PUT', body: JSON.stringify({ name: data.name, amount: data.amount, category_id: data.category_id === 'overall' ? null : data.category_id }) });
      reload(n => n + 1); setMessage('Budget updated');
    } catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  }

  async function removeBudget(p: Plan) {
    if (!confirm(`Delete the budget "${p.name}"? Your entries stay; only this budget is removed.`)) return;
    setBusy(true); setMessage('');
    try { await api.request('/api/v1/plans/' + p.id, { method: 'DELETE' }); setOpen(undefined); reload(n => n + 1); setMessage('Budget deleted'); }
    catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>, row?: Plan) {
    event.preventDefault();
    const form = event.currentTarget, data = new FormData(form);
    const payload: Record<string, unknown> = Object.fromEntries(data);
    if (!row) {
      payload.kind = mode === 'debt' ? data.get('kind') : mode;
      payload.rollover = data.has('rollover');
      if (!payload.category_id || payload.category_id === 'overall') delete payload.category_id;
    }
    setBusy(true); setMessage('');
    try {
      const file = data.get('file') as File | null; delete payload.file;
      if (file?.size) {
        const problem = fileProblem(file);
        if (problem) throw Error(problem);
        payload.filename = file.name;
        payload.document = await readAsDataUrl(file);
      }
      await api.request('/api/v1/plans' + (row ? '/' + row.id + '/events' : ''), { method: 'POST', body: JSON.stringify(payload) });
      form.reset(); setCreating(false); setFileWarning(''); reload(n => n + 1); setMessage(row ? 'Repayment recorded' : 'Saved');
    } catch (e) { setMessage(String(e)); } finally { setBusy(false); }
  }

  const current = list.filter(p => p.start <= today() && p.end >= today());
  // Two budgets for the same category (or two overall budgets) with overlapping dates count the same spending twice.
  const overlaps = mode === 'budget' ? list.filter((a, i) => list.some((b, j) => i !== j && a.start <= b.end && a.end >= b.start &&
    (a.category_id || null) === (b.category_id || null))) : [];
  const finished = list.filter(p => p.end < today());
  const picture = budgetPicture(current);
  const totalBudget = picture.total, totalSpent = picture.spent, savedNow = picture.saved;
  const savedFinished = finishedSavings(finished);
  // Overall budget first, then category budgets.
  const ordered = mode === 'budget' ? [...current].sort((a, b) => Number(!!a.category_id) - Number(!!b.category_id)) : list;
  const lent = list.filter(p => p.kind === 'lent').reduce((s, p) => s + Number(p.remaining), 0);
  const borrowed = list.filter(p => p.kind === 'borrowed').reduce((s, p) => s + Number(p.remaining), 0);

  const barClass = (p: Plan) => 'bar' + (p.progress >= 100 ? ' over' : p.progress >= 90 ? ' warn' : '');

  return (
    <div className="screen">
      <header className="screen-head">
        <button className="icon-btn lg:hidden" aria-label="Back" onClick={() => navigate(-1)}><ArrowLeft className="w-5 h-5" /></button>
        <h1 className="screen-title flex-1">{mode === 'budget' ? 'Budgets & savings' : 'Borrowed & lent'}</h1>
        <button className="btn-soft btn-sm" onClick={() => { setMessage(''); setCreating(true); }}><Plus className="w-4 h-4" />New</button>
      </header>
      <Status message={message} />

      {mode === 'budget' ? (
        <>
          <section className="hero-card">
            <p className="hero-label">{picture.overall ? `Overall budget · ${picture.overall.name}` : 'Budgets running now'}</p>
            <p className="hero-amount mt-1">{inr(totalBudget)}</p>
            <div className="mt-4 h-2.5 rounded-full overflow-hidden" style={{ background: 'rgba(255,255,255,.2)' }}>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, (totalSpent * 100) / (totalBudget || 1))}%`, background: totalSpent > totalBudget ? '#FFB4AC' : '#fff' }} />
            </div>
            <div className="flex justify-between mt-3 text-sm font-semibold">
              <span>{inr(totalSpent)} spent</span>
              <span style={{ color: '#CDEBDC' }}>{totalSpent > totalBudget ? `${inr(totalSpent - totalBudget)} over` : `${inr(savedNow)} still to save`}</span>
            </div>
            {picture.overall && picture.categories.length > 0 && (
              <p className="text-xs mt-3" style={{ color: '#CDEBDC' }}>Includes {picture.categories.length} category budget{picture.categories.length > 1 ? 's' : ''}; every expense counts here once.</p>
            )}
          </section>
          <div className="card mt-4">
            <p className="text-sm font-semibold muted">Saved from finished budgets</p>
            <p className="amt amt-in text-xl mt-0.5">{inr(savedFinished)}</p>
            <p className="text-xs muted mt-2">Whatever you don't spend from a budget counts as saved.</p>
          </div>

          {current.length > 0 && (
            <>
              <div className="section-head"><h2 className="section-title">Spending breakdown</h2></div>
              <div className="card flex items-center gap-5">
                {(() => {
                  const parts = [
                    ...picture.categories.filter(p => p.value > 0).map(p => ({ name: p.name, value: Number(p.value), color: colorFor(categoryName(p.category_id), category(p.category_id)?.color) })),
                    ...(picture.otherSpent > 0 ? [{ name: 'Other', value: picture.otherSpent, color: '#8A9D92' }] : []),
                  ];
                  return (
                    <>
                      <Donut total={totalSpent} label="Spending by budget" parts={parts} />
                      <ul className="flex-1 min-w-0 grid gap-2 text-sm">
                        {parts.length === 0 && <li className="muted">No spending yet</li>}
                        {parts.map(p => (
                          <li key={p.name} className="flex items-center gap-2 min-w-0">
                            <i className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: p.color }} />
                            <span className="truncate flex-1">{p.name}</span>
                            <span className="font-semibold muted">{totalSpent ? Math.round((p.value * 100) / totalSpent) : 0}%</span>
                          </li>
                        ))}
                      </ul>
                    </>
                  );
                })()}
              </div>
            </>
          )}
        </>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="hero-card p-4"><p className="hero-label">You lent</p><p className="text-xl font-extrabold mt-1">{inr(lent)}</p><p className="text-xs mt-1" style={{ color: '#CDEBDC' }}>still to come back</p></div>
          <div className="card"><p className="text-sm font-semibold muted">You borrowed</p><p className="amt amt-out text-xl mt-1">{inr(borrowed)}</p><p className="text-xs muted mt-1">still to repay</p></div>
        </div>
      )}

      {overlaps.length > 0 && (
        <div className="status error mt-5" role="alert">
          These budgets cover the same category on the same dates, so that spending is counted twice: {overlaps.map(p => `${p.name} (${categoryName(p.category_id)})`).join(', ')}.
          Keep one budget per category (and one overall budget) at a time. Tap a budget to delete it.
        </div>
      )}
      {mode === 'budget' && picture.overCommitted > 0 && (
        <div className="status mt-5" style={{ background: 'color-mix(in srgb, var(--warn) 14%, transparent)', color: 'var(--warn)' }}>
          Your category budgets add up to {inr(picture.overCommitted)} more than the overall budget, so you could stay within each category and still go over overall.
        </div>
      )}
      <div className="section-head"><h2 className="section-title">{mode === 'budget' ? 'Current budgets' : 'Records'}</h2></div>
      {ordered.length === 0 && (
        <div className="card"><Empty icon={mode === 'budget' ? 'savings' : 'cash'} title={mode === 'budget' ? 'No budget running' : 'Nothing borrowed or lent'}>
          <button className="btn-primary mt-4" onClick={() => setCreating(true)}>{mode === 'budget' ? 'Create a budget' : 'Add a record'}</button>
        </Empty></div>
      )}
      <div className="grid gap-3">
        {ordered.map(p => (
          <button key={p.id} className="card text-left" onClick={() => { setMessage(''); setOpen(p); }}>
            <div className="flex items-center gap-3">
              {mode === 'budget'
                ? <CategoryTile name={categoryName(p.category_id)} icon={category(p.category_id)?.icon} color={category(p.category_id)?.color} />
                : <CategoryTile name={p.kind} icon={p.kind === 'lent' ? 'cash' : 'bank'} color={p.kind === 'lent' ? '#127A53' : '#D9443A'} />}
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="row-title">{p.name}</p>
                  <span className={'badge shrink-0 ' + (p.progress >= 100 && mode === 'budget' ? 'badge-bad' : p.reminder.startsWith('Overdue') ? 'badge-bad' : p.reminder || p.status === 'Near limit' ? 'badge-warn' : '')}>{p.reminder || p.status}</span>
                </div>
                <p className="row-sub">{mode === 'budget' ? `${p.category_id ? categoryName(p.category_id) : 'Overall · all spending'} · until ${fmtDate(p.end)}` : `${p.kind === 'lent' ? 'Lent' : 'Borrowed'} · due ${fmtDate(p.end)}`}</p>
              </div>
            </div>
            <div className={barClass(p) + ' mt-4'}><i style={{ width: `${Math.min(100, p.progress)}%` }} /></div>
            <div className="flex justify-between mt-2 text-sm">
              <span className="muted">{mode === 'budget' ? 'Spent' : 'Repaid'} <b style={{ color: 'var(--ink)' }}>{inr(p.value)}</b> of {inr(p.target)}</span>
              {mode === 'budget'
                ? (p.remaining < 0 ? <b className="amt-out">{inr(-p.remaining)} over</b> : <b className="amt-in">{inr(p.saved)} saved</b>)
                : <b>{inr(p.remaining)} left</b>}
            </div>
          </button>
        ))}
      </div>

      {mode === 'budget' && finished.length > 0 && (
        <details className="disclosure card mt-6 py-1">
          <summary>Past budgets <span className="text-sm font-medium muted">{finished.length}</span></summary>
          {finished.map(p => (
            <div key={p.id} className="row">
              <div className="min-w-0 flex-1"><p className="row-title">{p.name}</p><p className="row-sub">{fmtDate(p.start)} – {fmtDate(p.end)} · spent {inr(p.value)} of {inr(p.target)}</p></div>
              {p.remaining < 0 ? <span className="amt amt-out">{inr(-p.remaining)} over</span> : <span className="amt amt-in">{inr(p.saved)}</span>}
            </div>
          ))}
        </details>
      )}

      <Sheet open={creating} onClose={() => { setCreating(false); setFileWarning(''); }} title={mode === 'budget' ? 'New budget' : 'New borrowed or lent record'}>
        <form className="form-grid" onSubmit={e => submit(e)}>
          {mode === 'debt' && <label className="field"><span>Type</span><select className="input" name="kind"><option value="lent">I lent money</option><option value="borrowed">I borrowed money</option></select></label>}
          {mode === 'budget' && (
            <label className="field"><span>Budget for</span>
              <select className="input" name="category_id" required defaultValue="" onChange={e => {
                // Fill the name from the choice unless the user typed their own.
                const name = e.currentTarget.form?.elements.namedItem('name') as HTMLInputElement | null;
                const label = e.target.value === 'overall' ? 'Overall' : cats.find(c => c.id === e.target.value)?.name || '';
                if (name && (!name.value || name.dataset.auto === name.value)) { name.value = label; name.dataset.auto = label; }
              }}>
                <option value="" disabled>Choose a category or Overall</option>
                <option value="overall">Overall (all spending)</option>
                {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </label>
          )}
          <label className="field"><span>{mode === 'debt' ? 'Person' : 'Budget name'}</span><input className="input" required maxLength={150} name="name" placeholder={mode === 'debt' ? 'Who' : 'Groceries'} /></label>
          <label className="field"><span>Amount (₹)</span><input className="input" required name="amount" type="number" inputMode="decimal" min=".01" step=".01" /></label>
          {mode === 'budget' ? (
            <>
              <label className="field"><span>Period</span><select className="input" name="period" value={period} onChange={e => setPeriod(e.target.value)}>{[['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly'], ['custom', 'Custom dates']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className="flex items-center gap-3 text-sm font-semibold"><input type="checkbox" name="rollover" className="w-5 h-5" />Carry unspent money from the previous period</label>
            </>
          ) : <label className="field"><span>{'Account the money moved through'}</span><select className="input" name="account_id" required>{options}</select></label>}
          <label className="field"><span>Start date</span><input className="input" type="date" required name="start" defaultValue={today()} /></label>
          {(mode !== 'budget' || period === 'custom') && <label className="field"><span>{mode === 'budget' ? 'End date' : 'Repayment due'}</span><input className="input" name="end" required type="date" /></label>}
          {mode === 'debt' && (
            <>
              <label className="field"><span>Contact (optional)</span><input className="input" name="contact" maxLength={200} /></label>
              <label className="field"><span>Notes (optional)</span><input className="input" name="notes" /></label>
              <label className="field"><span>Document (optional, up to 3 MB)</span><input className="input py-2.5" name="file" type="file" accept="image/*,application/pdf" onChange={e => {
                const problem = fileProblem(e.target.files?.[0]);
                setFileWarning(problem);
                if (problem) e.target.value = '';
              }} /></label>
              {fileWarning && <p role="alert" className="status error my-0">{fileWarning}</p>}
            </>
          )}
          {creating && <Status message={message} />}
          <button className="btn-primary" disabled={busy}>{mode === 'budget' ? 'Create budget' : 'Save record'}</button>
        </form>
      </Sheet>

      <Sheet open={!!open} onClose={() => setOpen(undefined)} title={open?.name}>
        {open && (
          <div>
            <p className="text-sm muted">{fmtDate(open.start)} – {fmtDate(open.end)}{mode === 'debt' ? ` · ${accountName(open.account_id)}` : ` · ${categoryName(open.category_id)}`}</p>
            {Number(open.carry) > 0 && <p className="text-sm mt-1">Includes {inr(open.carry)} carried over</p>}
            {mode === 'budget' && <Status message={message} />}
            <div className={barClass(open) + ' mt-4'}><i style={{ width: `${Math.min(100, open.progress)}%` }} /></div>
            <p className="text-sm mt-2 muted">{open.progress}% · {open.status}</p>
            {(open.contact || open.notes) && <p className="text-sm mt-3">{open.contact} {open.notes}</p>}
            {open.document?.startsWith('data:') && <AttachmentThumb file={{ name: open.filename || 'Document', url: open.document }} onOpen={() => setPreview({ name: open.filename || 'Document', url: open.document })} />}
            {mode === 'debt' && (
              <>
                <h3 className="section-title mt-6 mb-2">Repayments</h3>
                {open.history.length === 0 && <p className="text-sm muted">None yet.</p>}
                {open.history.map(h => <div key={h.id} className="row"><div className="flex-1"><p className="row-title">{fmtDate(h.date)}</p><p className="row-sub">{accountName(h.account_id)}</p></div><span className="amt">{inr(h.amount)}</span></div>)}
                {open.state === 'active' && Number(open.remaining) > 0 && (
                  <form className="form-grid mt-4" onSubmit={e => submit(e, open)}>
                    <input type="hidden" name="action" value="repay" />
                    <div className="grid grid-cols-2 gap-3">
                      <label className="field"><span>Amount (₹)</span><input className="input" type="number" inputMode="decimal" min=".01" step=".01" max={open.remaining} name="amount" required /></label>
                      <label className="field"><span>Date</span><input className="input" type="date" required name="date" defaultValue={today()} /></label>
                    </div>
                    <button type="button" className="chip self-start" onClick={e => {
                      const input = e.currentTarget.form?.elements.namedItem('amount') as HTMLInputElement | null;
                      if (input) input.value = String(open.remaining);
                    }}>Full amount {inr(open.remaining)}</button>
                    <label className="field"><span>Account</span><select className="input" name="account_id" defaultValue={open.account_id}>{options}</select></label>
                    <Status message={message} />
                    <button className="btn-primary" disabled={busy}>Record repayment</button>
                  </form>
                )}
              </>
            )}
            {mode === 'budget' && (
              <details className="disclosure card py-1 mt-5" open={!open.category_id}>
                <summary>Edit budget</summary>
                <form key={open.id + open.category_id + open.amount} className="form-grid pb-4" onSubmit={e => editBudget(e, open)}>
                  <label className="field"><span>Budget for</span>
                    <select className="input" name="category_id" defaultValue={open.category_id || 'overall'}>
                      <option value="overall">Overall (all spending)</option>
                      {cats.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                    </select>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="field"><span>Name</span><input className="input" name="name" required maxLength={150} defaultValue={open.name} /></label>
                    <label className="field"><span>Amount (₹)</span><input className="input" name="amount" required type="number" inputMode="decimal" min=".01" step=".01" defaultValue={open.amount} /></label>
                  </div>
                  <button className="btn-soft" disabled={busy}>Save changes</button>
                </form>
              </details>
            )}
            {mode === 'budget' && <button className="btn-danger w-full mt-6" disabled={busy} onClick={() => removeBudget(open)}>Delete budget</button>}
          </div>
        )}
      </Sheet>
      <FilePreview file={preview} onClose={() => setPreview(undefined)} onError={setMessage} />
    </div>
  );
}
