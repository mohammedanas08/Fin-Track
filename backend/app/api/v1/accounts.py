import uuid
from decimal import Decimal
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session
from app.api.deps import get_current_user, get_db
from app.models.account import Account, AccountAdjustment, AccountType, AdjustmentType
from app.models.user import User
from app.schemas.account import (
    AccountAdjustmentResponse,
    AccountCreateRequest,
    AccountReconcileRequest,
    AccountResponse,
    AccountUpdateRequest,
    BalanceAdjustmentRequest,
    FinancialSummaryResponse,
    ReconcileResultResponse,
    TypeSummary,
)

router = APIRouter()


@router.get("", response_model=List[AccountResponse])
def list_accounts(
    include_archived: bool = Query(default=False, description="Whether to include archived accounts"),
    account_type: Optional[AccountType] = Query(default=None, description="Filter by account type"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List all accounts belonging to the authenticated user."""
    query = db.query(Account).filter(Account.user_id == current_user.id)
    if not include_archived:
        query = query.filter(Account.is_archived == False)
    if account_type:
        query = query.filter(Account.type == account_type)
    
    # Sort default first, then by type, then by name
    accounts = query.order_by(Account.is_default.desc(), Account.type, Account.name).all()
    return accounts


@router.get("/summary", response_model=FinancialSummaryResponse)
def get_financial_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Get financial summary across all active user accounts.
    Business Rule: Credit card liabilities must be displayed separately from available funds.
    """
    accounts = db.query(Account).filter(
        Account.user_id == current_user.id,
        Account.is_archived == False
    ).all()

    total_available_funds = Decimal("0.00")
    total_credit_card_liabilities = Decimal("0.00")
    total_credit_limit = Decimal("0.00")

    breakdown: dict[str, TypeSummary] = {}
    for acc_type in AccountType:
        breakdown[acc_type.value] = TypeSummary(count=0, total_balance=Decimal("0.00"))

    for acc in accounts:
        acc_type_key = acc.type.value
        breakdown[acc_type_key].count += 1
        breakdown[acc_type_key].total_balance += acc.current_balance

        if acc.type == AccountType.CREDIT_CARD:
            # Credit card current_balance represents outstanding liability
            total_credit_card_liabilities += acc.current_balance
            if acc.credit_limit:
                total_credit_limit += acc.credit_limit
        else:
            # Positive liquid funds
            total_available_funds += acc.current_balance

    available_credit = max(Decimal("0.00"), total_credit_limit - total_credit_card_liabilities)
    net_worth = total_available_funds - total_credit_card_liabilities

    return FinancialSummaryResponse(
        currency=current_user.default_currency or "INR",
        total_available_funds=total_available_funds,
        total_credit_card_liabilities=total_credit_card_liabilities,
        total_credit_limit=total_credit_limit,
        available_credit=available_credit,
        net_worth=net_worth,
        breakdown_by_type=breakdown,
        total_accounts_count=len(accounts)
    )


@router.post("", response_model=AccountResponse, status_code=status.HTTP_201_CREATED)
def create_account(
    request: AccountCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Create a new account or wallet.
    Business Rule: If opening balance is non-zero, creates an initial audit adjustment record.
    """
    # Check duplicate account name for this user
    existing = db.query(Account).filter(
        Account.user_id == current_user.id,
        Account.name.ilike(request.name.strip()),
        Account.is_archived == False
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An active account with name '{request.name}' already exists"
        )

    # Check if this is the user's first account, if so make it default automatically
    existing_count = db.query(Account).filter(Account.user_id == current_user.id).count()
    should_be_default = request.is_default or (existing_count == 0)

    if should_be_default:
        # Unset default on all other accounts of this user
        db.query(Account).filter(Account.user_id == current_user.id).update({"is_default": False})

    new_account = Account(
        user_id=current_user.id,
        name=request.name.strip(),
        type=request.type,
        bank_name=request.bank_name.strip() if request.bank_name else None,
        account_number_last4=request.account_number_last4.strip() if request.account_number_last4 else None,
        currency=request.currency or current_user.default_currency or "INR",
        opening_balance=request.opening_balance,
        current_balance=request.opening_balance,
        credit_limit=request.credit_limit,
        billing_cycle_day=request.billing_cycle_day,
        color=request.color or "#2563EB",
        icon=request.icon or "landmark",
        is_default=should_be_default,
        is_archived=False,
        notes=request.notes.strip() if request.notes else None
    )
    db.add(new_account)
    db.flush()

    # Record opening balance adjustment if not 0
    if request.opening_balance != Decimal("0.00"):
        adj = AccountAdjustment(
            account_id=new_account.id,
            user_id=current_user.id,
            previous_balance=Decimal("0.00"),
            new_balance=request.opening_balance,
            adjustment_amount=request.opening_balance,
            reason="Initial opening balance creation",
            adjustment_type=AdjustmentType.OPENING_BALANCE
        )
        db.add(adj)

    db.commit()
    db.refresh(new_account)
    return new_account


@router.get("/{account_id}", response_model=AccountResponse)
def get_account(
    account_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve details for a specific account."""
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")
    return account


@router.put("/{account_id}", response_model=AccountResponse)
def update_account(
    account_id: uuid.UUID,
    request: AccountUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Update details of an existing account."""
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    if request.name is not None and request.name.strip():
        # Check name uniqueness among other active accounts
        existing = db.query(Account).filter(
            Account.user_id == current_user.id,
            Account.id != account_id,
            Account.name.ilike(request.name.strip()),
            Account.is_archived == False
        ).first()
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Another active account with name '{request.name}' already exists"
            )
        account.name = request.name.strip()

    if request.type is not None:
        account.type = request.type
    if request.bank_name is not None:
        account.bank_name = request.bank_name.strip() if request.bank_name else None
    if request.account_number_last4 is not None:
        account.account_number_last4 = request.account_number_last4.strip() if request.account_number_last4 else None
    if request.credit_limit is not None:
        account.credit_limit = request.credit_limit
    if request.billing_cycle_day is not None:
        account.billing_cycle_day = request.billing_cycle_day
    if request.color is not None:
        account.color = request.color
    if request.icon is not None:
        account.icon = request.icon
    if request.notes is not None:
        account.notes = request.notes.strip() if request.notes else None

    if request.is_default is True:
        db.query(Account).filter(Account.user_id == current_user.id).update({"is_default": False})
        account.is_default = True

    if request.is_archived is not None:
        if request.is_archived and account.is_default:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot archive the default account. Please set another account as default first."
            )
        account.is_archived = request.is_archived

    db.commit()
    db.refresh(account)
    return account


@router.post("/{account_id}/adjust-balance", response_model=AccountAdjustmentResponse)
def adjust_account_balance(
    account_id: uuid.UUID,
    request: BalanceAdjustmentRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Manually adjust account balance.
    Business Rule: Every balance adjustment must create a corresponding financial record.
    """
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    if account.is_archived:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot adjust balance of an archived account")

    previous = account.current_balance
    new_bal = request.new_balance
    adjustment_amount = new_bal - previous

    # Update account balance
    account.current_balance = new_bal

    # Create mandatory audit adjustment record
    adj = AccountAdjustment(
        account_id=account.id,
        user_id=current_user.id,
        previous_balance=previous,
        new_balance=new_bal,
        adjustment_amount=adjustment_amount,
        reason=request.reason.strip(),
        adjustment_type=request.adjustment_type or AdjustmentType.MANUAL_CORRECTION
    )
    db.add(adj)
    db.commit()
    db.refresh(adj)
    return adj


@router.post("/{account_id}/reconcile", response_model=ReconcileResultResponse)
def reconcile_account(
    account_id: uuid.UUID,
    request: AccountReconcileRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Reconcile account balance against actual statement balance.
    If discrepancy exists, creates a reconciliation adjustment record and updates balance.
    """
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    if account.is_archived:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot reconcile an archived account")

    previous = account.current_balance
    statement_bal = request.statement_balance
    discrepancy = statement_bal - previous

    if discrepancy == Decimal("0.00"):
        return ReconcileResultResponse(
            account_id=account.id,
            previous_balance=previous,
            statement_balance=statement_bal,
            discrepancy=Decimal("0.00"),
            is_balanced=True,
            message="Account balance is perfectly matched with statement. No adjustment necessary.",
            adjustment=None
        )

    # Discrepancy detected: update balance and create reconciliation adjustment record
    account.current_balance = statement_bal
    reason_text = request.notes.strip() if request.notes else "Statement balance reconciliation"
    if request.statement_date:
        reason_text = f"{reason_text} (as of {request.statement_date})"

    adj = AccountAdjustment(
        account_id=account.id,
        user_id=current_user.id,
        previous_balance=previous,
        new_balance=statement_bal,
        adjustment_amount=discrepancy,
        reason=reason_text,
        adjustment_type=AdjustmentType.RECONCILIATION
    )
    db.add(adj)
    db.commit()
    db.refresh(adj)

    return ReconcileResultResponse(
        account_id=account.id,
        previous_balance=previous,
        statement_balance=statement_bal,
        discrepancy=discrepancy,
        is_balanced=False,
        message=f"Discrepancy of {'+' if discrepancy > 0 else ''}₹{discrepancy} detected and reconciled.",
        adjustment=AccountAdjustmentResponse.model_validate(adj)
    )


@router.put("/{account_id}/default", response_model=AccountResponse)
def set_default_account(
    account_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Set the specified account as the user's primary/default account."""
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    if account.is_archived:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Cannot set an archived account as default")

    db.query(Account).filter(Account.user_id == current_user.id).update({"is_default": False})
    account.is_default = True
    db.commit()
    db.refresh(account)
    return account


@router.put("/{account_id}/archive", response_model=AccountResponse)
def toggle_archive_account(
    account_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Toggle archive status of an account."""
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    if not account.is_archived and account.is_default:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot archive default account. Please designate another account as default first."
        )

    account.is_archived = not account.is_archived
    db.commit()
    db.refresh(account)
    return account


@router.get("/{account_id}/history", response_model=List[AccountAdjustmentResponse])
def get_account_adjustment_history(
    account_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve all auditable adjustments made to this account."""
    account = db.query(Account).filter(
        Account.id == account_id,
        Account.user_id == current_user.id
    ).first()
    if not account:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Account not found")

    adjustments = db.query(AccountAdjustment).filter(
        AccountAdjustment.account_id == account_id,
        AccountAdjustment.user_id == current_user.id
    ).order_by(AccountAdjustment.created_at.desc()).all()
    return adjustments
