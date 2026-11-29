import enum
import uuid
from datetime import datetime, timezone
from decimal import Decimal
from sqlalchemy import Boolean, Column, DateTime, Enum, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class AccountType(str, enum.Enum):
    CASH = "cash"
    BANK = "bank"
    SAVINGS = "savings"
    WALLET = "digital_wallet"
    CREDIT_CARD = "credit_card"
    OTHER = "other"


class AdjustmentType(str, enum.Enum):
    MANUAL_CORRECTION = "manual_correction"
    RECONCILIATION = "reconciliation"
    OPENING_BALANCE = "opening_balance"


class Account(Base):
    __tablename__ = "accounts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String(100), nullable=False)
    type = Column(Enum(AccountType), default=AccountType.BANK, nullable=False, index=True)
    bank_name = Column(String(100), nullable=True)
    account_number_last4 = Column(String(10), nullable=True)
    currency = Column(String(10), default="INR", nullable=False)
    
    # Financial Balances stored with high precision Decimal (2 decimal places)
    opening_balance = Column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    current_balance = Column(Numeric(14, 2), default=Decimal("0.00"), nullable=False)
    
    # Credit card specific fields
    credit_limit = Column(Numeric(14, 2), nullable=True)
    billing_cycle_day = Column(Integer, nullable=True)
    
    # UI Customizations
    color = Column(String(30), default="#2563EB", nullable=False)
    icon = Column(String(50), default="landmark", nullable=False)
    
    is_default = Column(Boolean, default=False, nullable=False)
    is_archived = Column(Boolean, default=False, nullable=False, index=True)
    notes = Column(Text, nullable=True)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    user = relationship("User", backref="accounts")
    adjustments = relationship("AccountAdjustment", back_populates="account", cascade="all, delete-orphan", order_by="desc(AccountAdjustment.created_at)")


class AccountAdjustment(Base):
    __tablename__ = "account_adjustments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4, index=True)
    account_id = Column(UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    
    previous_balance = Column(Numeric(14, 2), nullable=False)
    new_balance = Column(Numeric(14, 2), nullable=False)
    adjustment_amount = Column(Numeric(14, 2), nullable=False)  # new_balance - previous_balance
    
    reason = Column(String(255), nullable=False)
    adjustment_type = Column(Enum(AdjustmentType), default=AdjustmentType.MANUAL_CORRECTION, nullable=False)
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)

    account = relationship("Account", back_populates="adjustments")
