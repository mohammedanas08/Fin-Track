import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { accountService } from '../services/accountService';
import { Account, AccountType } from '../types/account';
import { formatINR } from '../utils/currency';
import {
  Landmark,
  Wallet,
  CreditCard,
  Banknote,
  PiggyBank,
  Plus,
  SlidersHorizontal,
  CheckCircle2,
  AlertCircle,
  MoreVertical,
  Star,
  Archive,
  History,
  FileCheck2,
  TrendingDown,
  Layers,
  Edit2,
  X,
  Sparkles,
} from 'lucide-react';

export const AccountsPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [filterTab, setFilterTab] = useState<'all' | 'bank' | 'liquid' | 'credit' | 'archived'>('all');

  // Modals state
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);

  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [adjustingAccount, setAdjustingAccount] = useState<Account | null>(null);
  const [adjustNewBalance, setAdjustNewBalance] = useState('');
  const [adjustReason, setAdjustReason] = useState('');

  const [reconcileModalOpen, setReconcileModalOpen] = useState(false);
  const [reconcilingAccount, setReconcilingAccount] = useState<Account | null>(null);
  const [statementBalance, setStatementBalance] = useState('');
  const [statementDate, setStatementDate] = useState(new Date().toISOString().split('T')[0]);
  const [reconcileNotes, setReconcileNotes] = useState('');

  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [historyAccount, setHistoryAccount] = useState<Account | null>(null);

  const [activeMenuId, setActiveMenuId] = useState<string | null>(null);

  // Queries
  const { data: accounts = [], isLoading: accountsLoading } = useQuery({
    queryKey: ['accounts', filterTab],
    queryFn: () => accountService.getAccounts(filterTab === 'archived'),
  });

  const { data: summary, isLoading: summaryLoading } = useQuery({
    queryKey: ['accounts-summary'],
    queryFn: () => accountService.getFinancialSummary(),
  });

  const { data: historyList = [], isLoading: historyLoading } = useQuery({
    queryKey: ['account-history', historyAccount?.id],
    queryFn: () => historyAccount ? accountService.getAdjustmentHistory(historyAccount.id) : Promise.resolve([]),
    enabled: !!historyAccount && historyModalOpen,
  });

  // Account Form Form State
  const [formName, setFormName] = useState('');
  const [formType, setFormType] = useState<AccountType>('bank');
  const [formBankName, setFormBankName] = useState('');
  const [formLast4, setFormLast4] = useState('');
  const [formOpeningBalance, setFormOpeningBalance] = useState('0');
  const [formCreditLimit, setFormCreditLimit] = useState('');
  const [formBillingDay, setFormBillingDay] = useState('');
  const [formColor, setFormColor] = useState('#2563EB');
  const [formIcon, setFormIcon] = useState('landmark');
  const [formIsDefault, setFormIsDefault] = useState(false);
  const [formNotes, setFormNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const openCreateModal = () => {
    setEditingAccount(null);
    setFormName('');
    setFormType('bank');
    setFormBankName('');
    setFormLast4('');
    setFormOpeningBalance('0');
    setFormCreditLimit('');
    setFormBillingDay('');
    setFormColor('#2563EB');
    setFormIcon('landmark');
    setFormIsDefault(accounts.length === 0);
    setFormNotes('');
    setFormError(null);
    setAccountModalOpen(true);
  };

  const openEditModal = (acc: Account) => {
    setEditingAccount(acc);
    setFormName(acc.name);
    setFormType(acc.type);
    setFormBankName(acc.bank_name || '');
    setFormLast4(acc.account_number_last4 || '');
    setFormOpeningBalance(String(acc.opening_balance));
    setFormCreditLimit(acc.credit_limit ? String(acc.credit_limit) : '');
    setFormBillingDay(acc.billing_cycle_day ? String(acc.billing_cycle_day) : '');
    setFormColor(acc.color);
    setFormIcon(acc.icon);
    setFormIsDefault(acc.is_default);
    setFormNotes(acc.notes || '');
    setFormError(null);
    setAccountModalOpen(true);
    setActiveMenuId(null);
  };

  const openAdjustModal = (acc: Account) => {
    setAdjustingAccount(acc);
    setAdjustNewBalance(String(acc.current_balance));
    setAdjustReason('');
    setAdjustModalOpen(true);
    setActiveMenuId(null);
  };

  const openReconcileModal = (acc: Account) => {
    setReconcilingAccount(acc);
    setStatementBalance(String(acc.current_balance));
    setStatementDate(new Date().toISOString().split('T')[0]);
    setReconcileNotes('Statement balance reconciliation');
    setReconcileModalOpen(true);
    setActiveMenuId(null);
  };

  const openHistoryModal = (acc: Account) => {
    setHistoryAccount(acc);
    setHistoryModalOpen(true);
    setActiveMenuId(null);
  };

  // Mutations
  const createOrUpdateMutation = useMutation({
    mutationFn: async () => {
      setFormError(null);
      if (editingAccount) {
        return accountService.updateAccount(editingAccount.id, {
          name: formName,
          type: formType,
          bank_name: formBankName || undefined,
          account_number_last4: formLast4 || undefined,
          credit_limit: formCreditLimit ? Number(formCreditLimit) : undefined,
          billing_cycle_day: formBillingDay ? Number(formBillingDay) : undefined,
          color: formColor,
          icon: formIcon,
          is_default: formIsDefault,
          notes: formNotes || undefined,
        });
      } else {
        return accountService.createAccount({
          name: formName,
          type: formType,
          bank_name: formBankName || undefined,
          account_number_last4: formLast4 || undefined,
          opening_balance: Number(formOpeningBalance) || 0,
          credit_limit: formCreditLimit ? Number(formCreditLimit) : undefined,
          billing_cycle_day: formBillingDay ? Number(formBillingDay) : undefined,
          color: formColor,
          icon: formIcon,
          is_default: formIsDefault,
          notes: formNotes || undefined,
        });
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-summary'] });
      setAccountModalOpen(false);
    },
    onError: (err: any) => {
      setFormError(err.message || 'Operation failed');
    },
  });

  const adjustMutation = useMutation({
    mutationFn: async () => {
      if (!adjustingAccount) return;
      return accountService.adjustBalance(
        adjustingAccount.id,
        Number(adjustNewBalance),
        adjustReason
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-summary'] });
      setAdjustModalOpen(false);
    },
    onError: (err: any) => {
      alert(err.message || 'Balance adjustment failed');
    },
  });

  const reconcileMutation = useMutation({
    mutationFn: async () => {
      if (!reconcilingAccount) return;
      return accountService.reconcileAccount(
        reconcilingAccount.id,
        Number(statementBalance),
        statementDate,
        reconcileNotes
      );
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-summary'] });
      setReconcileModalOpen(false);
      alert(res?.message || 'Reconciliation completed');
    },
    onError: (err: any) => {
      alert(err.message || 'Reconciliation failed');
    },
  });

  const setDefaultMutation = useMutation({
    mutationFn: (id: string) => accountService.setDefault(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      setActiveMenuId(null);
    },
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) => accountService.toggleArchive(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['accounts'] });
      queryClient.invalidateQueries({ queryKey: ['accounts-summary'] });
      setActiveMenuId(null);
    },
    onError: (err: any) => {
      alert(err.message || 'Archive action failed');
    },
  });

  const getTypeIcon = (type: AccountType) => {
    switch (type) {
      case 'cash':
        return <Banknote className="w-5 h-5 text-emerald-600" />;
      case 'bank':
        return <Landmark className="w-5 h-5 text-blue-600" />;
      case 'savings':
        return <PiggyBank className="w-5 h-5 text-indigo-600" />;
      case 'digital_wallet':
        return <Wallet className="w-5 h-5 text-cyan-600" />;
      case 'credit_card':
        return <CreditCard className="w-5 h-5 text-rose-600" />;
      default:
        return <Layers className="w-5 h-5 text-slate-600" />;
    }
  };

  const filteredAccounts = accounts.filter((acc) => {
    if (filterTab === 'bank') return acc.type === 'bank' || acc.type === 'savings';
    if (filterTab === 'liquid') return acc.type === 'cash' || acc.type === 'digital_wallet';
    if (filterTab === 'credit') return acc.type === 'credit_card';
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Accounts & Wallets
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Manage your liquid funds, bank accounts, physical cash, digital wallets, and credit cards
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 transition flex items-center space-x-1.5 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Account</span>
        </button>
      </div>

      {/* Financial Summary Portfolio Banner */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Available Liquid Funds */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Available Funds</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <Banknote className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            {summaryLoading ? '...' : formatINR(summary?.total_available_funds)}
          </div>
          <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1">
            Cash, Bank, Savings & Wallets
          </p>
        </div>

        {/* Credit Card Liabilities (Displayed strictly separately!) */}
        <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm relative overflow-hidden">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Credit Card Liabilities</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-rose-600 dark:text-rose-400 tracking-tight">
            {summaryLoading ? '...' : formatINR(summary?.total_credit_card_liabilities)}
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-slate-500">
            <span>Limit: {formatINR(summary?.total_credit_limit)}</span>
            <span>Avail: {formatINR(summary?.available_credit)}</span>
          </div>
        </div>

        {/* Net Worth */}
        <div className="p-5 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white shadow-md shadow-blue-500/15 relative overflow-hidden">
          <div className="flex items-center justify-between text-blue-100 mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider">Total Net Balance</span>
            <div className="w-8 h-8 rounded-xl bg-white/20 text-white flex items-center justify-center backdrop-blur">
              <Sparkles className="w-4 h-4 text-amber-300" />
            </div>
          </div>
          <div className="text-2xl font-extrabold tracking-tight">
            {summaryLoading ? '...' : formatINR(summary?.net_worth)}
          </div>
          <p className="text-[11px] text-blue-100 mt-1">
            Available Funds minus Credit Card dues
          </p>
        </div>
      </div>

      {/* Tabs Filter */}
      <div className="flex items-center space-x-1.5 p-1 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 max-w-fit overflow-x-auto text-xs">
        <button
          onClick={() => setFilterTab('all')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            filterTab === 'all'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          All Accounts ({accounts.length})
        </button>
        <button
          onClick={() => setFilterTab('bank')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            filterTab === 'bank'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Banks & Savings
        </button>
        <button
          onClick={() => setFilterTab('liquid')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            filterTab === 'liquid'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Cash & Wallets
        </button>
        <button
          onClick={() => setFilterTab('credit')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            filterTab === 'credit'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Credit Cards
        </button>
        <button
          onClick={() => setFilterTab('archived')}
          className={`px-3 py-1.5 rounded-lg font-medium transition ${
            filterTab === 'archived'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
          }`}
        >
          Archived
        </button>
      </div>

      {/* Accounts Grid */}
      {accountsLoading ? (
        <div className="py-12 text-center text-slate-400 text-xs">Loading accounts from Neon...</div>
      ) : filteredAccounts.length === 0 ? (
        <div className="p-8 rounded-2xl border border-dashed border-slate-300 dark:border-slate-800 bg-white dark:bg-slate-900 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
            <Landmark className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">No accounts found</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {filterTab === 'archived'
              ? 'No accounts have been archived.'
              : 'Add your bank accounts, physical cash, or credit cards to begin tracking balances.'}
          </p>
          {filterTab !== 'archived' && (
            <button
              onClick={openCreateModal}
              className="px-3.5 py-2 rounded-xl bg-blue-600 text-white font-semibold text-xs shadow hover:bg-blue-700 transition"
            >
              Add First Account
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAccounts.map((acc) => {
            const isCredit = acc.type === 'credit_card';
            const balanceNum = Number(acc.current_balance);
            const limitNum = acc.credit_limit ? Number(acc.credit_limit) : 0;
            const utilizationPct = isCredit && limitNum > 0 ? Math.min(100, Math.round((balanceNum / limitNum) * 100)) : 0;

            return (
              <div
                key={acc.id}
                className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-4 relative"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center space-x-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shadow-sm"
                        style={{ backgroundColor: `${acc.color}15`, color: acc.color }}
                      >
                        {getTypeIcon(acc.type)}
                      </div>
                      <div>
                        <div className="flex items-center space-x-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-tight">
                            {acc.name}
                          </h3>
                          {acc.is_default && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400">
                              <Star className="w-2.5 h-2.5 mr-0.5 fill-current" />
                              Primary
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                          {acc.bank_name ? `${acc.bank_name} • ` : ''}
                          {acc.account_number_last4 ? `•••• ${acc.account_number_last4}` : acc.type.replace('_', ' ')}
                        </p>
                      </div>
                    </div>

                    {/* Action Dropdown Menu */}
                    <div className="relative">
                      <button
                        onClick={() => setActiveMenuId(activeMenuId === acc.id ? null : acc.id)}
                        className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {activeMenuId === acc.id && (
                        <>
                          <div className="fixed inset-0 z-20" onClick={() => setActiveMenuId(null)}></div>
                          <div className="absolute right-0 mt-1 w-48 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xl z-30 p-1.5 text-xs">
                            <button
                              onClick={() => openAdjustModal(acc)}
                              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                            >
                              <SlidersHorizontal className="w-3.5 h-3.5 text-blue-500" />
                              <span>Adjust Balance</span>
                            </button>
                            <button
                              onClick={() => openReconcileModal(acc)}
                              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                            >
                              <FileCheck2 className="w-3.5 h-3.5 text-emerald-500" />
                              <span>Reconcile Balance</span>
                            </button>
                            <button
                              onClick={() => openHistoryModal(acc)}
                              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                            >
                              <History className="w-3.5 h-3.5 text-indigo-500" />
                              <span>Adjustment History</span>
                            </button>
                            {!acc.is_default && (
                              <button
                                onClick={() => setDefaultMutation.mutate(acc.id)}
                                className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                              >
                                <Star className="w-3.5 h-3.5 text-amber-500" />
                                <span>Set as Primary</span>
                              </button>
                            )}
                            <button
                              onClick={() => openEditModal(acc)}
                              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 text-left"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                              <span>Edit Details</span>
                            </button>
                            <button
                              onClick={() => archiveMutation.mutate(acc.id)}
                              className="w-full flex items-center space-x-2 px-2.5 py-2 rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 text-left"
                            >
                              <Archive className="w-3.5 h-3.5" />
                              <span>{acc.is_archived ? 'Restore Account' : 'Archive Account'}</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Balance Display */}
                  <div className="mt-4">
                    <p className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                      {isCredit ? 'Outstanding Due' : 'Current Balance'}
                    </p>
                    <div className={`text-xl font-extrabold tracking-tight ${isCredit ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white'}`}>
                      {formatINR(acc.current_balance)}
                    </div>
                  </div>

                  {/* Credit Card Specific Progress */}
                  {isCredit && limitNum > 0 && (
                    <div className="mt-3 space-y-1">
                      <div className="flex justify-between text-[11px] text-slate-500">
                        <span>Used: {utilizationPct}%</span>
                        <span>Avail: {formatINR(limitNum - balanceNum)}</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            utilizationPct > 80 ? 'bg-red-500' : utilizationPct > 50 ? 'bg-amber-500' : 'bg-blue-500'
                          }`}
                          style={{ width: `${utilizationPct}%` }}
                        ></div>
                      </div>
                    </div>
                  )}
                </div>

                {/* Footer Quick Action Buttons */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  <button
                    onClick={() => openAdjustModal(acc)}
                    className="text-slate-500 dark:text-slate-400 hover:text-blue-600 font-medium transition flex items-center space-x-1"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Adjust</span>
                  </button>
                  <button
                    onClick={() => openReconcileModal(acc)}
                    className="text-slate-500 dark:text-slate-400 hover:text-emerald-600 font-medium transition flex items-center space-x-1"
                  >
                    <FileCheck2 className="w-3.5 h-3.5" />
                    <span>Reconcile</span>
                  </button>
                  <button
                    onClick={() => openHistoryModal(acc)}
                    className="text-slate-500 dark:text-slate-400 hover:text-indigo-600 font-medium transition flex items-center space-x-1"
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>Audit</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 1. Add / Edit Account Modal */}
      {accountModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 mb-4">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {editingAccount ? 'Edit Account Details' : 'Add New Account'}
              </h2>
              <button
                onClick={() => setAccountModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 flex items-start space-x-2 text-red-600 dark:text-red-400 text-xs">
                <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createOrUpdateMutation.mutate();
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Account Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. SBI Salary, Physical Cash, HDFC Regalia"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Account Type *
                </label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as AccountType)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="bank">Bank Account (Regular bank balance)</option>
                  <option value="cash">Physical Cash (Wallet cash)</option>
                  <option value="savings">Savings Account (Emergency fund)</option>
                  <option value="digital_wallet">Digital Wallet (Paytm, PhonePe, Amazon Pay)</option>
                  <option value="credit_card">Credit Card (Outstanding liability)</option>
                  <option value="other">Other (Custom asset)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Bank / Issuer Name
                  </label>
                  <input
                    type="text"
                    value={formBankName}
                    onChange={(e) => setFormBankName(e.target.value)}
                    placeholder="e.g. State Bank of India"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Last 4 Digits
                  </label>
                  <input
                    type="text"
                    maxLength={4}
                    value={formLast4}
                    onChange={(e) => setFormLast4(e.target.value)}
                    placeholder="5521"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
                  />
                </div>
              </div>

              {!editingAccount && (
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Opening Balance (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formOpeningBalance}
                    onChange={(e) => setFormOpeningBalance(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono"
                  />
                  <p className="text-[10px] text-slate-400 mt-1">
                    For Credit Cards, enter current outstanding balance.
                  </p>
                </div>
              )}

              {formType === 'credit_card' && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Total Credit Limit (₹)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={formCreditLimit}
                      onChange={(e) => setFormCreditLimit(e.target.value)}
                      placeholder="e.g. 50000"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Billing Cycle Day
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={31}
                      value={formBillingDay}
                      onChange={(e) => setFormBillingDay(e.target.value)}
                      placeholder="15"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Color Tag
                  </label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={formColor}
                      onChange={(e) => setFormColor(e.target.value)}
                      className="w-8 h-8 rounded-lg cursor-pointer border-0"
                    />
                    <span className="font-mono text-[11px] text-slate-500">{formColor}</span>
                  </div>
                </div>

                <div className="flex items-center pt-5">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsDefault}
                      onChange={(e) => setFormIsDefault(e.target.checked)}
                      className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500"
                    />
                    <span className="font-semibold text-slate-700 dark:text-slate-300">Set as Primary Account</span>
                  </label>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Notes (Optional)
                </label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Additional details about this account"
                  rows={2}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setAccountModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={createOrUpdateMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {createOrUpdateMutation.isPending ? 'Saving...' : editingAccount ? 'Save Changes' : 'Create Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Balance Adjustment Modal */}
      {adjustModalOpen && adjustingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2">
                <SlidersHorizontal className="w-5 h-5 text-blue-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Adjust Balance – {adjustingAccount.name}
                </h2>
              </div>
              <button onClick={() => setAdjustModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 flex justify-between items-center text-xs">
              <span className="text-slate-500">Current FinTrack Balance:</span>
              <span className="font-extrabold text-slate-900 dark:text-white font-mono">
                {formatINR(adjustingAccount.current_balance)}
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                adjustMutation.mutate();
              }}
              className="space-y-4 text-xs"
            >
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  New Target Balance (₹) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={adjustNewBalance}
                  onChange={(e) => setAdjustNewBalance(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Calculated Difference Display */}
              {adjustNewBalance !== '' && !isNaN(Number(adjustNewBalance)) && (
                <div className="text-right text-xs">
                  <span className="text-slate-400">Adjustment Impact: </span>
                  <span
                    className={`font-bold font-mono ${
                      Number(adjustNewBalance) - Number(adjustingAccount.current_balance) >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {Number(adjustNewBalance) - Number(adjustingAccount.current_balance) >= 0 ? '+' : ''}
                    {formatINR(Number(adjustNewBalance) - Number(adjustingAccount.current_balance))}
                  </span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Auditable Reason * (Required by FinTrack Rules)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  placeholder="e.g. Found cash in drawer, interest credited, correction"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adjustMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-md shadow-blue-500/20 disabled:opacity-50"
                >
                  {adjustMutation.isPending ? 'Recording...' : 'Record Adjustment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Reconciliation Modal */}
      {reconcileModalOpen && reconcilingAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="max-w-md w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2">
                <FileCheck2 className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Reconcile {reconcilingAccount.name}
                </h2>
              </div>
              <button onClick={() => setReconcileModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 text-xs">
              Compare your FinTrack ledger with your official physical bank/card statement.
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                reconcileMutation.mutate();
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <p className="text-slate-400 text-[10px] uppercase font-bold">FinTrack Balance</p>
                  <p className="font-extrabold text-slate-900 dark:text-white font-mono text-sm mt-0.5">
                    {formatINR(reconcilingAccount.current_balance)}
                  </p>
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Statement Balance (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={statementBalance}
                    onChange={(e) => setStatementBalance(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm font-mono focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {statementBalance !== '' && (
                <div
                  className={`p-3 rounded-xl flex items-center justify-between text-xs font-semibold ${
                    Number(statementBalance) === Number(reconcilingAccount.current_balance)
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                      : 'bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800'
                  }`}
                >
                  <div className="flex items-center space-x-1.5">
                    {Number(statementBalance) === Number(reconcilingAccount.current_balance) ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                    )}
                    <span>
                      {Number(statementBalance) === Number(reconcilingAccount.current_balance)
                        ? 'Balances Match (100% Balanced)'
                        : 'Discrepancy Detected'}
                    </span>
                  </div>
                  <span className="font-mono">
                    {formatINR(Number(statementBalance) - Number(reconcilingAccount.current_balance))}
                  </span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Statement Date
                </label>
                <input
                  type="date"
                  value={statementDate}
                  onChange={(e) => setStatementDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reconciliation Notes
                </label>
                <input
                  type="text"
                  value={reconcileNotes}
                  onChange={(e) => setReconcileNotes(e.target.value)}
                  placeholder="e.g. Verified with November bank passbook"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm"
                />
              </div>

              <div className="pt-2 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setReconcileModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 font-semibold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reconcileMutation.isPending}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-md shadow-emerald-500/20 disabled:opacity-50"
                >
                  {reconcileMutation.isPending ? 'Reconciling...' : 'Confirm Reconciliation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 4. Audit History / Passbook Modal */}
      {historyModalOpen && historyAccount && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="max-w-xl w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center space-x-2">
                <History className="w-5 h-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Balance Audit History – {historyAccount.name}
                </h2>
              </div>
              <button onClick={() => setHistoryModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-1 text-xs">
              {historyLoading ? (
                <p className="text-center text-slate-400 py-6">Loading audit history...</p>
              ) : historyList.length === 0 ? (
                <p className="text-center text-slate-400 py-6">No manual adjustments recorded.</p>
              ) : (
                historyList.map((adj) => {
                  const amtNum = Number(adj.adjustment_amount);
                  return (
                    <div
                      key={adj.id}
                      className="p-3.5 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span
                            className={`inline-block px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                              adj.adjustment_type === 'reconciliation'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                                : adj.adjustment_type === 'opening_balance'
                                ? 'bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400'
                                : 'bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400'
                            }`}
                          >
                            {adj.adjustment_type.replace('_', ' ')}
                          </span>
                          <span className="text-slate-400 text-[11px]">
                            {new Date(adj.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {adj.reason}
                        </p>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {formatINR(adj.previous_balance)} → {formatINR(adj.new_balance)}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={`font-mono font-bold text-sm ${
                            amtNum >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-red-600 dark:text-red-400'
                          }`}
                        >
                          {amtNum >= 0 ? '+' : ''}
                          {formatINR(amtNum)}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white font-semibold text-xs"
              >
                Close Audit Log
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
