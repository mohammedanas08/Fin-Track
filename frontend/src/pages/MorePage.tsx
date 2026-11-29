import { NavLink } from 'react-router-dom';
import { ChevronRight, ShieldCheck } from 'lucide-react';
import { navItems } from '../components/layout/navItems';

export function MorePage() {
  const items = navItems.filter(i => !['/dashboard', '/transactions', '/analytics'].includes(i.path));
  return (
    <div className="screen">
      <header className="screen-head"><h1 className="screen-title">More</h1></header>
      <section className="hero-card flex items-center gap-4">
        <span className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0" style={{ background: 'rgba(255,255,255,.14)' }}><ShieldCheck className="w-6 h-6" /></span>
        <div>
          <p className="font-bold">Private by design</p>
          <p className="text-sm" style={{ color: '#CDEBDC' }}>Everything stays on this phone. Back it up from Settings.</p>
        </div>
      </section>
      <div className="card py-1 mt-5">
        {items.map(({ label, path, icon: Icon, hint }) => (
          <NavLink key={path} to={path} className="row">
            <span className="tile" style={{ background: 'var(--brand-soft)', color: 'var(--brand)' }}><Icon className="w-5 h-5" /></span>
            <div className="min-w-0 flex-1"><p className="row-title">{label}</p><p className="row-sub">{hint}</p></div>
            <ChevronRight className="w-5 h-5 muted" />
          </NavLink>
        ))}
      </div>
    </div>
  );
}
