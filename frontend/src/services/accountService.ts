import { api } from './api';
import {
  Account,
  AccountAdjustment,
  AccountType,
  FinancialSummary,
  ReconcileResult,
} from '../types/account';

export const accountService = {
  async getAccounts(includeArchived = false, accountType?: AccountType): Promise<Account[]> {
    let url = `/api/v1/accounts?include_archived=${includeArchived}`;
    if (accountType) {
      url += `&account_type=${accountType}`;
    }
    return api.request<Account[]>(url);
  },

  async getFinancialSummary(): Promise<FinancialSummary> {
    return api.request<FinancialSummary>('/api/v1/accounts/summary');
  },

  async getAccount(id: string): Promise<Account> {
    return api.request<Account>(`/api/v1/accounts/${id}`);
  },

  async createAccount(data: {
    name: string;
    type: AccountType;
    bank_name?: string;
    account_number_last4?: string;
    opening_balance?: number;
    credit_limit?: number;
    billing_cycle_day?: number;
    color?: string;
    icon?: string;
    is_default?: boolean;
    notes?: string;
  }): Promise<Account> {
    return api.request<Account>('/api/v1/accounts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateAccount(
    id: string,
    data: {
      name?: string;
      type?: AccountType;
      bank_name?: string;
      account_number_last4?: string;
      credit_limit?: number;
      billing_cycle_day?: number;
      color?: string;
      icon?: string;
      is_default?: boolean;
      is_archived?: boolean;
      notes?: string;
    }
  ): Promise<Account> {
    return api.request<Account>(`/api/v1/accounts/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
  },

  async adjustBalance(
    id: string,
    newBalance: number,
    reason: string
  ): Promise<AccountAdjustment> {
    return api.request<AccountAdjustment>(`/api/v1/accounts/${id}/adjust-balance`, {
      method: 'POST',
      body: JSON.stringify({
        new_balance: newBalance,
        reason,
        adjustment_type: 'manual_correction',
      }),
    });
  },

  async reconcileAccount(
    id: string,
    statementBalance: number,
    statementDate?: string,
    notes?: string
  ): Promise<ReconcileResult> {
    return api.request<ReconcileResult>(`/api/v1/accounts/${id}/reconcile`, {
      method: 'POST',
      body: JSON.stringify({
        statement_balance: statementBalance,
        statement_date: statementDate,
        notes,
      }),
    });
  },

  async setDefault(id: string): Promise<Account> {
    return api.request<Account>(`/api/v1/accounts/${id}/default`, {
      method: 'PUT',
    });
  },

  async toggleArchive(id: string): Promise<Account> {
    return api.request<Account>(`/api/v1/accounts/${id}/archive`, {
      method: 'PUT',
    });
  },

  async getAdjustmentHistory(id: string): Promise<AccountAdjustment[]> {
    return api.request<AccountAdjustment[]>(`/api/v1/accounts/${id}/history`);
  },
};
