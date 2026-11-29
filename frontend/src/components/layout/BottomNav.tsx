import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ArrowLeftRight,
  Plus,
  Landmark,
  FileSpreadsheet,
} from 'lucide-react';

export const BottomNav: React.FC = () => {
  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 backdrop-blur pb-safe">
      <div className="flex items-center justify-around h-16 px-2">
        <NavLink
          to="/dashboard"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 py-1 text-[10px] font-medium transition ${
              isActive ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <LayoutDashboard className="w-5 h-5 mb-0.5" />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/transactions"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 py-1 text-[10px] font-medium transition ${
              isActive ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <ArrowLeftRight className="w-5 h-5 mb-0.5" />
          <span>Txns</span>
        </NavLink>

        {/* Center Quick Entry FAB */}
        <button
          onClick={() => {
            // Quick action modal trigger
            window.dispatchEvent(new CustomEvent('fintrack:quick-add'));
          }}
          className="-mt-5 w-12 h-12 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center shadow-lg shadow-blue-500/30 transition transform active:scale-95"
          aria-label="Add transaction"
        >
          <Plus className="w-6 h-6" />
        </button>

        <NavLink
          to="/accounts"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 py-1 text-[10px] font-medium transition ${
              isActive ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <Landmark className="w-5 h-5 mb-0.5" />
          <span>Accounts</span>
        </NavLink>

        <NavLink
          to="/reports"
          className={({ isActive }) =>
            `flex flex-col items-center justify-center w-14 py-1 text-[10px] font-medium transition ${
              isActive ? 'text-blue-600 dark:text-blue-400 font-semibold' : 'text-slate-500 dark:text-slate-400'
            }`
          }
        >
          <FileSpreadsheet className="w-5 h-5 mb-0.5" />
          <span>Reports</span>
        </NavLink>
      </div>
    </nav>
  );
};
