import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { navItems } from './navItems';
import { LogoMark } from '../ui';

/** Desktop / tablet navigation; phones use the bottom bar. */
export const Sidebar: React.FC = () => {
  const navigate = useNavigate();
  return (
    <aside className="hidden lg:flex flex-col w-64 shrink-0 sticky top-0 h-screen p-5 gap-1" style={{ background: 'var(--surface)', borderRight: '1px solid var(--line)' }}>
      <div className="flex items-center gap-3 px-2 mb-6">
        <LogoMark size={36} />
        <span className="text-lg font-extrabold tracking-tight">FinTrack</span>
      </div>
      <button className="btn-primary mb-4" onClick={() => navigate('/entry/new')}><Plus className="w-5 h-5" />Add entry</button>
      {navItems.map(({ label, path, icon: Icon }) => (
        <NavLink
          key={path}
          to={path}
          className={({ isActive }) => `flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold transition ${isActive ? 'side-on' : 'side-off'}`}
        >
          <Icon className="w-[18px] h-[18px]" />
          <span>{label}</span>
        </NavLink>
      ))}
      <style>{`.side-on{background:var(--brand-soft);color:var(--brand-ink)}.side-off{color:var(--ink-2)}.side-off:hover{background:var(--surface-2)}`}</style>
      <p className="mt-auto px-2 text-xs muted">All data stays on this device</p>
    </aside>
  );
};
