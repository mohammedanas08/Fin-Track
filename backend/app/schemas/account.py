import uuid
from datetime import datetime
from decimal import Decimal
from typing import Dict, List, Optional
from pydantic import BaseModel, ConfigDict, Field
from app.models.account import AccountType, AdjustmentType


class AccountAdjustmentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    account_id: uuid.UUID
    user_id: uuid.UUID
    previous_balance: Decimal
    new_balance: Decimal
    adjustment_amount: Decimal
    reason: str
    adjustment_type: AdjustmentType
    created_at: datetime


class AccountCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    type: AccountType = AccountType.BANK
    bank_name: Optional[str] = Field(default=None, max_length=100)
    account_number_last4: Optional[str] = Field(default=None, max_length=10)
    opening_balance: Decimal = Field(default=Decimal("0.00"))
    credit_limit: Optional[Decimal] = Field(default=None)
    billing_cycle_day: Optional[int] = Field(default=None, ge=1, le=31)
    currency: str = Field(default="INR", max_length=10)
    color: Optional[str] = Field(default="#2563EB", max_length=30)
    icon: Optional[str] = Field(default="landmark", max_length=50)
    is_default: bool = False
    notes: Optional[str] = None


class AccountUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=100)
    type: Optional[AccountType] = None
    bank_name: Optional[str] = Field(default=None, max_length=100)
    account_number_last4: Optional[str] = Field(default=None, max_length=10)
    credit_limit: Optional[Decimal] = None
    billing_cycle_day: Optional[int] = Field(default=None, ge=1, le=31)
    color: Optional[str] = Field(default=None, max_length=30)
    icon: Optional[str] = Field(default=None, max_length=50)
    is_default: Optional[bool] = None
    is_archived: Optional[bool] = None
    notes: Optional[str] = None


class AccountResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    name: str
    type: AccountType
    bank_name: Optional[str]
    account_number_last4: Optional[str]
    currency: str
    opening_balance: Decimal
    current_balance: Decimal
    credit_limit: Optional[Decimal]
    billing_cycle_day: Optional[int]
    color: str
    icon: str
    is_default: bool
    is_archived: bool
    notes: Optional[str]
    created_at: datetime
    updated_at: datetime


class BalanceAdjustmentRequest(BaseModel):
    new_balance: Decimal = Field(..., description="Target new verified balance")
    reason: str = Field(..., min_length=3, max_length=255, description="Auditable reason for balance adjustment")
    adjustment_type: AdjustmentType = Field(default=AdjustmentType.MANUAL_CORRECTION)


class AccountReconcileRequest(BaseModel):
    statement_balance: Decimal = Field(..., description="Actual balance reported by the physical bank/statement")
    statement_date: Optional[str] = Field(default=None, description="Date of bank statement (YYYY-MM-DD)")
    notes: Optional[str] = Field(default="Statement balance reconciliation", max_length=255)


class ReconcileResultResponse(BaseModel):
    account_id: uuid.UUID
    previous_balance: Decimal
    statement_balance: Decimal
    discrepancy: Decimal
    is_balanced: bool
    message: str
    adjustment: Optional[AccountAdjustmentResponse] = None


class TypeSummary(BaseModel):
    count: int
    total_balance: Decimal


class FinancialSummaryResponse(BaseModel):
    currency: str
    total_available_funds: Decimal  # Cash, Bank, Savings, Digital Wallet, Other (positive)
    total_credit_card_liabilities: Decimal  # Credit card outstanding
    total_credit_limit: Decimal
    available_credit: Decimal
    net_worth: Decimal  # Available funds - Credit card liabilities
    breakdown_by_type: Dict[str, TypeSummary]
    total_accounts_count: int
