import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import { accountService } from '../services/accountService';
import { formatINR } from '../utils/currency';
import {
  TrendingUp,
  Wallet,
  ShieldCheck,
  ArrowUpRight,
  Clock,
  Sparkles,
  CreditCard,
  Landmark,
} from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const { user } = useAuthStore();
  const navigate = useNavigate();

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['accounts-summary'],
    queryFn: () => accountService.getFinancialSummary(),
  });

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between p-6 rounded-2xl bg-gradient-to-r from-blue-600 via-blue-700 to-indigo-700 text-white shadow-xl shadow-blue-500/15">
        <div className="space-y-1">
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-medium text-white/90 backdrop-blur">
            <Sparkles className="w-3 h-3 text-amber-300" />
            <span>FinTrack Active Workspace</span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {user?.full_name?.split(' ')[0] || 'Friend'}!
          </h1>
          <p className="text-xs text-blue-100 max-w-lg">
            Your personal finance workspace is synced to Neon PostgreSQL. All accounts and wallets are tracked live.
          </p>
        </div>

        <div className="mt-4 sm:mt-0 flex items-center space-x-2">
          <button
            onClick={() => navigate('/accounts')}
            className="px-4 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-semibold text-xs shadow-md transition flex items-center space-x-1.5"
          >
            <Landmark className="w-4 h-4 text-blue-600" />
            <span>Manage Accounts</span>
          </button>
        </div>
      </div>

      {/* Summary KPI Cards with real Neon database figures */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Available Funds */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Available Funds</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {summaryLoading ? '...' : formatINR(summary?.total_available_funds)}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1 flex items-center">
            <ArrowUpRight className="w-3 h-3 mr-0.5" />
            <span>Cash, Banks, Savings & Wallets</span>
          </p>
        </div>

        {/* Credit Card Liabilities (Displayed separately as required by Business Rules) */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Credit Card Due</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <CreditCard className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight">
            {summaryLoading ? '...' : formatINR(summary?.total_credit_card_liabilities)}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Available Credit: {summaryLoading ? '...' : formatINR(summary?.available_credit)}
          </p>
        </div>

        {/* Net Worth */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Net Balance</span>
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-blue-600 dark:text-blue-400 tracking-tight">
            {summaryLoading ? '...' : formatINR(summary?.net_worth)}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            Available Funds minus Liabilities
          </p>
        </div>

        {/* Total Tracked Accounts */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Active Accounts</span>
            <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-indigo-600 dark:text-indigo-400 tracking-tight">
            {summaryLoading ? '...' : `${summary?.total_accounts_count || 0} Accounts`}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
            All reconciled in Neon DB
          </p>
        </div>
      </div>

      {/* Account Verification & Security Status */}
      <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              Role: <span className="text-blue-600 dark:text-blue-400">{user?.role}</span> • Account Active
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Database: Neon PostgreSQL (Serverless Pooler) • Currency: {user?.default_currency} (₹)
            </p>
          </div>
        </div>

        <div className="flex items-center space-x-2 text-xs text-slate-400">
          <Clock className="w-3.5 h-3.5" />
          <span>Last authenticated: Just now</span>
        </div>
      </div>
    </div>
  );
};
