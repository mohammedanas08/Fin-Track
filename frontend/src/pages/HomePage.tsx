import { Link, useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, ChevronRight, Landmark, Minus, Moon, PieChart, Plus, Sun } from 'lucide-react';
import { useState } from 'react';
import { CategoryTile, Empty, inr, Status } from '../components/ui';
import { sumAmounts, useLedger } from '../services/useLedger';
import { localDate } from '../utils/dates';
import { budgetPicture } from '../utils/budgets';

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function ThemeToggle() {
  const [dark, setDark] = useState(document.documentElement.classList.contains('dark'));
  return (
    <button
      className="icon-btn"
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      onClick={() => { const next = !dark; document.documentElement.classList.toggle('dark', next); localStorage.setItem('theme', next ? 'dark' : 'light'); setDark(next); }}
    >
      {dark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
    </button>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const { data, error } = useLedger();
  const name = localStorage.getItem('fintrack-name') || '';
  const today = localDate();
  const month = today.slice(0, 7);
  const ledger = data?.ledger;
  const accounts = ledger?.accounts.filter(a => !a.archived) || [];
  const available = accounts.filter(a => !a.card).reduce((s, a) => s + Number(a.balance), 0);
  const owed = accounts.filter(a => a.card).reduce((s, a) => s + Number(a.balance), 0);
  const thisMonth = ledger?.rows.filter(r => r.day.startsWith(month)) || [];
  const income = sumAmounts(thisMonth.filter(r => r.kind === 'income'));
  const spent = sumAmounts(thisMonth.filter(r => r.kind === 'expense'));
  const budgets = ledger?.plans.filter(p => p.kind === 'budget' && p.start <= today && p.end >= today) || [];
  // Counts every expense once: an overall budget already includes its category budgets.
  const { total: budgetTotal, spent: budgetSpent, saved: budgetSaved } = budgetPicture(budgets);
  const recent = (ledger?.rows.filter(r => r.kind === 'income' || r.kind === 'expense') || [])
    .sort((a, b) => (b.day + b.time + b.created).localeCompare(a.day + a.time + a.created)).slice(0, 6);
  const cats = new Map((data?.categories || []).map(c => [c.name, c]));
  const dateLine = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });

  const actions = [
    { label: 'Expense', icon: Minus, to: '/entry/new?kind=expense' },
    { label: 'Income', icon: Plus, to: '/entry/new?kind=income' },
    { label: 'Accounts', icon: Landmark, to: '/accounts' },
    { label: 'Budgets', icon: PieChart, to: '/budgets' },
  ];

  return (
    <div className="screen">
      <header className="screen-head">
        <div className="min-w-0">
          <p className="text-sm font-semibold" style={{ color: 'var(--brand)' }}>{greeting()}{name && ','}</p>
          <h1 className="screen-title truncate">{name || dateLine}</h1>
          {name && <p className="text-sm muted">{dateLine}</p>}
        </div>
        <ThemeToggle />
      </header>
      <Status message={error} />

      <section className="hero-card" aria-label="Balance">
        <svg className="absolute -right-6 -top-8 opacity-[.22]" width="190" height="150" viewBox="0 0 190 150" aria-hidden>
          <rect x="10" y="20" width="170" height="110" rx="18" fill="none" stroke="#fff" strokeWidth="2" />
          <rect x="10" y="48" width="170" height="16" fill="#fff" />
          <circle cx="145" cy="104" r="12" fill="#fff" /><circle cx="160" cy="104" r="12" fill="none" stroke="#fff" strokeWidth="2" />
        </svg>
        <p className="hero-label">Available balance</p>
        <p className="hero-amount mt-1">{inr(available)}</p>
        {owed > 0 && <p className="text-[13px] mt-1" style={{ color: '#CDEBDC' }}>Credit cards owe {inr(owed)}</p>}
        <p className="text-xs font-semibold mt-5" style={{ color: '#CDEBDC' }}>This month</p>
        <div className="grid grid-cols-2 mt-2 pt-3" style={{ borderTop: '1px solid rgba(255,255,255,.18)' }}>
          <div>
            <p className="flex items-center gap-1.5 text-sm" style={{ color: '#CDEBDC' }}><ArrowDownLeft className="w-4 h-4" />Income</p>
            <p className="font-bold mt-0.5 tabular-nums">{inr(income)}</p>
          </div>
          <div className="pl-4" style={{ borderLeft: '1px solid rgba(255,255,255,.18)' }}>
            <p className="flex items-center gap-1.5 text-sm" style={{ color: '#CDEBDC' }}><ArrowUpRight className="w-4 h-4" />Spent</p>
            <p className="font-bold mt-0.5 tabular-nums">{inr(spent)}</p>
          </div>
        </div>
      </section>

      <nav className="grid grid-cols-4 gap-2 mt-5" aria-label="Quick actions">
        {actions.map(({ label, icon: Icon, to }) => (
          <button key={label} onClick={() => navigate(to)} className="flex flex-col items-center gap-2 py-1 active:scale-95 transition">
            <span className="w-14 h-14 rounded-[18px] flex items-center justify-center" style={{ background: 'var(--brand-soft)', color: 'var(--brand-ink)' }}>
              <Icon className="w-6 h-6" strokeWidth={2.2} />
            </span>
            <span className="text-xs font-semibold" style={{ color: 'var(--ink-2)' }}>{label}</span>
          </button>
        ))}
      </nav>

      {data && accounts.length === 0 && (
        <div className="card mt-6">
          <Empty icon="bank" title="Add your first account">
            <p>Start with cash or your bank account, then record entries against it.</p>
            <Link to="/accounts" className="btn-primary mt-4">Add account</Link>
          </Empty>
        </div>
      )}

      {budgets.length > 0 && (
        <>
          <div className="section-head"><h2 className="section-title">This month's budget</h2><Link className="link" to="/budgets">Details</Link></div>
          <Link to="/budgets" className="card block">
            <p className="text-sm muted">Spent <span className="font-bold" style={{ color: 'var(--ink)' }}>{inr(budgetSpent)}</span> of {inr(budgetTotal)}</p>
            <div className={'bar mt-3' + (budgetSpent > budgetTotal ? ' over' : budgetSpent > budgetTotal * 0.9 ? ' warn' : '')}>
              <i style={{ width: `${Math.min(100, (budgetSpent * 100) / (budgetTotal || 1))}%` }} />
            </div>
            <p className="text-sm font-bold mt-2 whitespace-nowrap" style={{ color: 'var(--income)' }}>{inr(budgetSaved)} saved so far</p>
          </Link>
        </>
      )}

      <div className="section-head"><h2 className="section-title">Recent entries</h2><Link className="link" to="/transactions">See all</Link></div>
      <div className="card py-1">
        {recent.length === 0 && data && <Empty icon="wallet" title="No entries yet"><p>Tap the green + to record your first expense.</p></Empty>}
        {recent.map(r => {
          const c = cats.get(r.category);
          return (
            <Link key={r.id} to={`/transactions?focus=${r.id}`} className="row">
              <CategoryTile name={r.category} icon={c?.icon} color={c?.color} />
              <div className="min-w-0 flex-1">
                <p className="row-title">{r.name}</p>
                <p className="row-sub">{r.category}</p>
              </div>
              <div className="text-right">
                <p className={'amt ' + (r.kind === 'income' ? 'amt-in' : 'amt-out')}>{r.kind === 'income' ? '+' : '−'}{inr(r.amount)}</p>
                <p className="row-sub">{r.day === today ? 'Today' : new Date(r.day + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}{r.time ? ', ' + r.time : ''}</p>
              </div>
            </Link>
          );
        })}
      </div>
      {recent.length > 0 && (
        <Link to="/analytics" className="card mt-4 flex items-center justify-between">
          <span className="font-semibold">See where your money went</span>
          <ChevronRight className="w-5 h-5 muted" />
        </Link>
      )}
    </div>
  );
}
