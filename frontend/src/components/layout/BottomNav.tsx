import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { BarChart3, Home, LayoutGrid, Plus, ReceiptText } from 'lucide-react';

const tab = ({ isActive }: { isActive: boolean }) =>
  `flex flex-col items-center justify-center gap-0.5 w-16 h-14 text-[11px] font-semibold transition ${isActive ? 'nav-on' : 'nav-off'}`;

export const BottomNav: React.FC = () => {
  const navigate = useNavigate();
  // The entry form is a focused task with its own Save button; the bar would cover it.
  if (useLocation().pathname.startsWith('/entry')) return null;
  return (
    <nav className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-4 pb-safe" aria-label="Main">
      <style>{`.nav-on{color:var(--brand)}.nav-off{color:var(--ink-3)}`}</style>
      <div className="mx-auto mb-3 max-w-xl flex items-center justify-around rounded-[26px] px-2 h-[68px]" style={{ background: 'var(--surface)', boxShadow: 'var(--shadow)' }}>
        <NavLink to="/dashboard" className={tab}><Home className="w-[22px] h-[22px]" /><span>Home</span></NavLink>
        <NavLink to="/transactions" className={tab}><ReceiptText className="w-[22px] h-[22px]" /><span>Entries</span></NavLink>
        <button
          onClick={() => navigate('/entry/new')}
          className="w-14 h-14 -mt-7 rounded-full text-white flex items-center justify-center transition active:scale-95"
          style={{ background: 'linear-gradient(145deg,#1A8A5F,#0B5039)', boxShadow: 'var(--lift)', border: '4px solid var(--ground)' }}
          aria-label="Add entry"
        >
          <Plus className="w-7 h-7" strokeWidth={2.6} />
        </button>
        <NavLink to="/analytics" className={tab}><BarChart3 className="w-[22px] h-[22px]" /><span>Analytics</span></NavLink>
        <NavLink to="/more" className={tab}><LayoutGrid className="w-[22px] h-[22px]" /><span>More</span></NavLink>
      </div>
    </nav>
  );
};
