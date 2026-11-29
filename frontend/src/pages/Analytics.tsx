import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { CategoryTile, Empty, inr, inr0, Status } from '../components/ui';
import { LedgerRow, sumAmounts, useLedger } from '../services/useLedger';
import { addDays, localDate } from '../utils/dates';

type Span = 'Week' | 'Month' | 'Year';
type Bucket = { key: string; label: string; from: string; to: string };

const monthStart = (y: number, m: number) => localDate(new Date(y, m, 1));
const monthEnd = (y: number, m: number) => localDate(new Date(y, m + 1, 0));
const monthName = (y: number, m: number) => new Date(y, m, 1).toLocaleDateString('en-IN', { month: 'short' });

/** Bars for the chart: last 7 days, last 6 months, or the months of this year. The last bucket is "now". */
function buckets(span: Span): Bucket[] {
  const now = new Date();
  const today = localDate(now);
  if (span === 'Week') {
    return Array.from({ length: 7 }, (_, i) => {
      const d = addDays(today, i - 6);
      return { key: d, label: new Date(d + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short' }).slice(0, 2), from: d, to: d };
    });
  }
  const count = span === 'Month' ? 6 : now.getMonth() + 1;
  const first = span === 'Month' ? now.getMonth() - 5 : 0;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), first + i, 1);
    const y = d.getFullYear(), m = d.getMonth();
    return { key: `${y}-${m}`, label: monthName(y, m), from: monthStart(y, m), to: monthEnd(y, m) };
  });
}

function inRange(rows: LedgerRow[], from: string, to: string) {
  return rows.filter(r => r.day >= from && r.day <= to);
}

export function Analytics() {
  const { data, error } = useLedger();
  const [span, setSpan] = useState<Span>('Month');
  const rows = data?.ledger.rows || [];
  const expenses = rows.filter(r => r.kind === 'expense');
  const incomes = rows.filter(r => r.kind === 'income');

  const bars = useMemo(() => buckets(span).map(b => ({ ...b, value: sumAmounts(inRange(expenses, b.from, b.to)) })), [span, expenses]);
  // The headline period: this week (7 days), this month, or this year so far.
  const today = localDate();
  const period = span === 'Week' ? { from: addDays(today, -6), to: today } : span === 'Month' ? { from: today.slice(0, 8) + '01', to: today } : { from: today.slice(0, 5) + '01-01', to: today };
  const previous = span === 'Week'
    ? { from: addDays(today, -13), to: addDays(today, -7) }
    : span === 'Month'
      ? (() => { const n = new Date(); return { from: monthStart(n.getFullYear(), n.getMonth() - 1), to: localDate(new Date(n.getFullYear(), n.getMonth() - 1, Math.min(n.getDate(), new Date(n.getFullYear(), n.getMonth(), 0).getDate()))) }; })()
      : { from: `${Number(today.slice(0, 4)) - 1}-01-01`, to: `${Number(today.slice(0, 4)) - 1}${today.slice(4)}` };
  const spentNow = sumAmounts(inRange(expenses, period.from, period.to));
  const spentBefore = sumAmounts(inRange(expenses, previous.from, previous.to));
  const earnedNow = sumAmounts(inRange(incomes, period.from, period.to));
  const change = spentBefore ? ((spentNow - spentBefore) * 100) / spentBefore : null;
  const max = Math.max(1, ...bars.map(b => b.value));

  const cats = new Map((data?.categories || []).map(c => [c.name, c]));
  const byCategory = Object.entries(inRange(expenses, period.from, period.to).reduce<Record<string, number>>((a, r) => { a[r.category] = (a[r.category] || 0) + Number(r.amount); return a; }, {}))
    .sort((a, b) => b[1] - a[1]);
  const periodWord = span === 'Week' ? 'last 7 days' : span === 'Month' ? 'this month' : 'this year';

  return (
    <div className="screen">
      <header className="screen-head"><h1 className="screen-title">Spending analytics</h1></header>
      <Status message={error} />
      <div className="seg" role="group" aria-label="Period">
        {(['Week', 'Month', 'Year'] as Span[]).map(s => <button key={s} aria-pressed={span === s} onClick={() => setSpan(s)}>{s}</button>)}
      </div>

      <section className="card mt-5 p-5">
        <p className="text-sm font-semibold muted">Total spending, {periodWord}</p>
        <p className="text-[1.875rem] font-extrabold tracking-tight mt-1 tabular-nums">{inr(spentNow)}</p>
        {change !== null && (
          <p className="flex items-center gap-1 text-sm font-semibold mt-1" style={{ color: change > 0 ? 'var(--expense)' : 'var(--income)' }}>
            {change > 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            {Math.abs(change).toFixed(1)}% vs previous {span === 'Week' ? '7 days' : span.toLowerCase()}
          </p>
        )}
        <div className="mt-6 flex items-end gap-2 h-44" role="img" aria-label={`Spending by ${span === 'Week' ? 'day' : 'month'}`}>
          {bars.map((b, i) => {
            const last = i === bars.length - 1;
            const h = Math.max(4, (b.value * 100) / max);
            return (
              <div key={b.key} className="flex-1 h-full flex flex-col items-center justify-end gap-2 min-w-0">
                {last && b.value > 0 && <span className="text-[11px] font-bold text-white rounded-lg px-1.5 py-0.5 whitespace-nowrap" style={{ background: 'var(--brand-strong)' }}>{inr0(b.value)}</span>}
                <div
                  className="w-full max-w-[34px] rounded-[10px] transition-all duration-500"
                  style={{ height: `${h}%`, background: last ? 'linear-gradient(180deg,#1A8A5F,#0B5039)' : 'color-mix(in srgb, var(--brand) 32%, var(--surface))' }}
                  title={`${b.label}: ${inr(b.value)}`}
                />
                <span className="text-[11px] font-semibold muted">{b.label}</span>
              </div>
            );
          })}
        </div>
      </section>

      <div className="grid grid-cols-2 gap-3 mt-4">
        <div className="card">
          <p className="text-xs font-semibold muted">Income, {periodWord}</p>
          <p className="amt amt-in text-lg mt-1">{inr(earnedNow)}</p>
        </div>
        <div className="card">
          <p className="text-xs font-semibold muted">Left over</p>
          <p className="amt text-lg mt-1" style={{ color: earnedNow - spentNow < 0 ? 'var(--expense)' : 'var(--ink)' }}>{inr(earnedNow - spentNow)}</p>
        </div>
      </div>

      <div className="section-head"><h2 className="section-title">Top spending categories</h2><Link className="link" to="/reports">Reports</Link></div>
      <div className="card py-1">
        {byCategory.length === 0 && <Empty icon="misc" title={`No spending ${periodWord}`} />}
        {byCategory.map(([name, value]) => {
          const c = cats.get(name);
          const pct = spentNow ? (value * 100) / spentNow : 0;
          return (
            <div key={name} className="row">
              <CategoryTile name={name} icon={c?.icon} color={c?.color} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="row-title">{name}</p>
                  <span className="amt text-[0.9375rem]">{inr(value)}</span>
                </div>
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="bar flex-1"><i style={{ width: `${pct}%` }} /></div>
                  <span className="text-xs font-semibold muted w-10 text-right">{pct.toFixed(0)}%</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
