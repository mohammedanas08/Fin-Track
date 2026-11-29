import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuthStore } from '../../store/authStore';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Landmark,
  PieChart,
  Target,
  HandCoins,
  FileSpreadsheet,
  UserCircle,
  ShieldAlert,
} from 'lucide-react';

export const Sidebar: React.FC = () => {
  const { user } = useAuthStore();

  const navItems = [
    { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
    { label: 'Transactions', path: '/transactions', icon: ArrowLeftRight },
    { label: 'Accounts', path: '/accounts', icon: Landmark },
    { label: 'Budgets', path: '/budgets', icon: PieChart },
    { label: 'Savings Goals', path: '/savings', icon: Target },
    { label: 'Borrowed & Lent', path: '/borrowed-lent', icon: HandCoins },
    { label: 'Reports & Export', path: '/reports', icon: FileSpreadsheet },
    { label: 'Profile Settings', path: '/profile', icon: UserCircle },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 min-h-[calc(100vh-4rem)] p-4">
      <div className="space-y-1">
        <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 mb-2">
          Finance Management
        </p>

        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </div>

      {/* Administrator Section - strictly role controlled */}
      {user?.role === 'Administrator' && (
        <div className="mt-8 pt-4 border-t border-slate-200 dark:border-slate-800">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-amber-500 mb-2 flex items-center space-x-1">
            <span>Administration</span>
          </p>
          <NavLink
            to="/admin"
            className={({ isActive }) =>
              `flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                isActive
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/30'
              }`
            }
          >
            <ShieldAlert className="w-4 h-4" />
            <span>Admin Console</span>
          </NavLink>
          <p className="px-3 mt-2 text-[10px] text-slate-400 dark:text-slate-500 italic">
            * Admins cannot view user financial transactions.
          </p>
        </div>
      )}

      {/* Database & Platform Footnote */}
      <div className="mt-auto pt-6 text-[11px] text-slate-400 dark:text-slate-500 px-3">
        <p className="font-semibold text-slate-700 dark:text-slate-300">FinTrack Cloud</p>
        <p>Neon PostgreSQL + Vercel</p>
      </div>
    </aside>
  );
};
