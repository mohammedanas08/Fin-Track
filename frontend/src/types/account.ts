export type AccountType =
  | 'cash'
  | 'bank'
  | 'savings'
  | 'digital_wallet'
  | 'credit_card'
  | 'other';

export type AdjustmentType =
  | 'manual_correction'
  | 'reconciliation'
  | 'opening_balance';

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  bank_name: string | null;
  account_number_last4: string | null;
  currency: string;
  opening_balance: string | number;
  current_balance: string | number;
  credit_limit: string | number | null;
  billing_cycle_day: number | null;
  color: string;
  icon: string;
  is_default: boolean;
  is_archived: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface AccountAdjustment {
  id: string;
  account_id: string;
  user_id: string;
  previous_balance: string | number;
  new_balance: string | number;
  adjustment_amount: string | number;
  reason: string;
  adjustment_type: AdjustmentType;
  created_at: string;
}

export interface TypeSummary {
  count: number;
  total_balance: string | number;
}

export interface FinancialSummary {
  currency: string;
  total_available_funds: string | number;
  total_credit_card_liabilities: string | number;
  total_credit_limit: string | number;
  available_credit: string | number;
  net_worth: string | number;
  breakdown_by_type: Record<string, TypeSummary>;
  total_accounts_count: number;
}

export interface ReconcileResult {
  account_id: string;
  previous_balance: string | number;
  statement_balance: string | number;
  discrepancy: string | number;
  is_balanced: boolean;
  message: string;
  adjustment?: AccountAdjustment;
}
