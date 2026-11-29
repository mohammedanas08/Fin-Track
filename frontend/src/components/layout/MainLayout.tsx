import React, { useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { BottomNav } from './BottomNav';

export const MainLayout: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return (
    <div className="min-h-screen flex pt-safe" style={{ background: 'var(--ground)', color: 'var(--ink)' }}>
      <Sidebar />
      <main className="flex-1 min-w-0">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
};
