import uuid
from decimal import Decimal
import pytest
from fastapi.testclient import TestClient
from app.main import app

client = TestClient(app)


@pytest.fixture(scope="module")
def user_tokens():
    # Register and login a fresh unique user per test run
    unique_suffix = uuid.uuid4().hex[:6]
    email = f"phase3.{unique_suffix}@fintrack.org"
    password = "TesterPass123!"
    
    # Register
    reg_resp = client.post("/api/v1/auth/register", json={
        "email": email,
        "password": password,
        "full_name": f"Tester {unique_suffix}",
        "default_currency": "INR"
    })
    assert reg_resp.status_code == 201
    
    # Login
    resp = client.post("/api/v1/auth/login", json={
        "email": email,
        "password": password
    })
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_account_creation_and_user_example_funds(user_tokens):
    """
    Test creating the exact portfolio from the prompt:
    - Cash: ₹3,000
    - SBI Bank: ₹15,000
    - Savings account: ₹10,000
    - Digital wallet: ₹2,000
    Expected Total available funds = ₹30,000
    Plus Credit Card: ₹5,000 outstanding (limit ₹50,000)
    """
    # 1. Cash
    cash_resp = client.post("/api/v1/accounts", json={
        "name": "Physical Cash Wallet",
        "type": "cash",
        "opening_balance": 3000.00,
        "color": "#16A34A",
        "icon": "banknote"
    }, headers=user_tokens)
    assert cash_resp.status_code == 201
    cash_id = cash_resp.json()["id"]

    # 2. SBI Bank
    sbi_resp = client.post("/api/v1/accounts", json={
        "name": "SBI Regular Bank",
        "type": "bank",
        "bank_name": "State Bank of India",
        "account_number_last4": "5521",
        "opening_balance": 15000.00,
        "color": "#2563EB",
        "icon": "landmark"
    }, headers=user_tokens)
    assert sbi_resp.status_code == 201
    sbi_id = sbi_resp.json()["id"]

    # 3. Savings Account
    sav_resp = client.post("/api/v1/accounts", json={
        "name": "Emergency Savings Account",
        "type": "savings",
        "bank_name": "HDFC Bank",
        "account_number_last4": "9901",
        "opening_balance": 10000.00,
        "color": "#4F46E5",
        "icon": "piggy-bank"
    }, headers=user_tokens)
    assert sav_resp.status_code == 201

    # 4. Digital Wallet
    wallet_resp = client.post("/api/v1/accounts", json={
        "name": "Paytm Wallet",
        "type": "digital_wallet",
        "opening_balance": 2000.00,
        "color": "#06B6D4",
        "icon": "wallet"
    }, headers=user_tokens)
    assert wallet_resp.status_code == 201

    # 5. Credit Card (Liability)
    cc_resp = client.post("/api/v1/accounts", json={
        "name": "SBI SimplyCLICK Credit Card",
        "type": "credit_card",
        "bank_name": "SBI Cards",
        "account_number_last4": "4432",
        "opening_balance": 5000.00,
        "credit_limit": 50000.00,
        "billing_cycle_day": 15,
        "color": "#DC2626",
        "icon": "credit-card"
    }, headers=user_tokens)
    assert cc_resp.status_code == 201
    cc_id = cc_resp.json()["id"]

    # 6. Verify Financial Summary
    summary_resp = client.get("/api/v1/accounts/summary", headers=user_tokens)
    assert summary_resp.status_code == 200
    summary = summary_resp.json()

    # Total available funds must strictly equal ₹30,000 (Cash + Bank + Savings + Wallet)
    assert float(summary["total_available_funds"]) == 30000.00
    
    # Credit card liabilities must be displayed separately from available funds
    assert float(summary["total_credit_card_liabilities"]) == 5000.00
    assert float(summary["total_credit_limit"]) == 50000.00
    assert float(summary["available_credit"]) == 45000.00

    # Net Worth = ₹30,000 - ₹5,000 = ₹25,000
    assert float(summary["net_worth"]) == 25000.00


def test_balance_adjustment_creates_mandatory_record(user_tokens):
    """
    Business Rule: Every balance adjustment must create a corresponding financial record.
    """
    # Create test account
    acc_resp = client.post("/api/v1/accounts", json={
        "name": "Test Petty Cash",
        "type": "cash",
        "opening_balance": 1000.00
    }, headers=user_tokens)
    assert acc_resp.status_code == 201
    acc_id = acc_resp.json()["id"]

    # Adjust balance from ₹1000 to ₹1450 with reason
    adj_resp = client.post(f"/api/v1/accounts/{acc_id}/adjust-balance", json={
        "new_balance": 1450.00,
        "reason": "Found uncounted ₹450 cash in desk drawer",
        "adjustment_type": "manual_correction"
    }, headers=user_tokens)
    assert adj_resp.status_code == 200
    adj_data = adj_resp.json()
    assert float(adj_data["previous_balance"]) == 1000.00
    assert float(adj_data["new_balance"]) == 1450.00
    assert float(adj_data["adjustment_amount"]) == 450.00
    assert adj_data["reason"] == "Found uncounted ₹450 cash in desk drawer"

    # Verify account current balance is now ₹1450
    get_acc = client.get(f"/api/v1/accounts/{acc_id}", headers=user_tokens)
    assert float(get_acc.json()["current_balance"]) == 1450.00

    # Verify adjustment history includes both Opening Balance and the Adjustment
    history_resp = client.get(f"/api/v1/accounts/{acc_id}/history", headers=user_tokens)
    assert history_resp.status_code == 200
    history = history_resp.json()
    assert len(history) >= 2
    assert history[0]["reason"] == "Found uncounted ₹450 cash in desk drawer"


def test_account_reconciliation(user_tokens):
    """
    Test account reconciliation:
    FinTrack balance is ₹1450. Bank statement is ₹1400 (-₹50 bank fee).
    Reconcile must detect the discrepancy and log adjustment.
    """
    # Create account
    acc_resp = client.post("/api/v1/accounts", json={
        "name": "ICICI Reconcile Test",
        "type": "bank",
        "opening_balance": 1450.00
    }, headers=user_tokens)
    assert acc_resp.status_code == 201
    acc_id = acc_resp.json()["id"]

    # Reconcile with statement of ₹1400
    rec_resp = client.post(f"/api/v1/accounts/{acc_id}/reconcile", json={
        "statement_balance": 1400.00,
        "statement_date": "2026-11-29",
        "notes": "SMS charges deduction by bank"
    }, headers=user_tokens)
    assert rec_resp.status_code == 200
    rec_data = rec_resp.json()
    assert rec_data["is_balanced"] == False
    assert float(rec_data["discrepancy"]) == -50.00
    assert rec_data["adjustment"] is not None
    assert rec_data["adjustment"]["adjustment_type"] == "reconciliation"

    # Reconcile again with same balance (now balanced)
    balanced_resp = client.post(f"/api/v1/accounts/{acc_id}/reconcile", json={
        "statement_balance": 1400.00
    }, headers=user_tokens)
    assert balanced_resp.status_code == 200
    assert balanced_resp.json()["is_balanced"] == True
    assert float(balanced_resp.json()["discrepancy"]) == 0.00


def test_set_default_and_archive(user_tokens):
    """
    Test setting default account and archiving accounts.
    Cannot archive default account.
    """
    acc1_resp = client.post("/api/v1/accounts", json={
        "name": "Primary Salary A/c",
        "type": "bank",
        "opening_balance": 5000.00
    }, headers=user_tokens)
    assert acc1_resp.status_code == 201
    acc1 = acc1_resp.json()

    acc2_resp = client.post("/api/v1/accounts", json={
        "name": "Secondary Savings A/c",
        "type": "savings",
        "opening_balance": 2000.00
    }, headers=user_tokens)
    assert acc2_resp.status_code == 201
    acc2 = acc2_resp.json()

    # Set acc2 as default
    def_resp = client.put(f"/api/v1/accounts/{acc2['id']}/default", headers=user_tokens)
    assert def_resp.status_code == 200
    assert def_resp.json()["is_default"] == True

    # Verify acc1 is no longer default
    acc1_check = client.get(f"/api/v1/accounts/{acc1['id']}", headers=user_tokens)
    assert acc1_check.json()["is_default"] == False

    # Attempt to archive acc2 (must fail because it is default)
    fail_archive = client.put(f"/api/v1/accounts/{acc2['id']}/archive", headers=user_tokens)
    assert fail_archive.status_code == 400

    # Archive acc1 (should succeed)
    archive_acc1 = client.put(f"/api/v1/accounts/{acc1['id']}/archive", headers=user_tokens)
    assert archive_acc1.status_code == 200
    assert archive_acc1.json()["is_archived"] == True

    # Listing active accounts should not include acc1
    active_list = client.get("/api/v1/accounts?include_archived=false", headers=user_tokens).json()
    assert all(a["id"] != acc1["id"] for a in active_list)

    # Listing with include_archived=true should include acc1
    all_list = client.get("/api/v1/accounts?include_archived=true", headers=user_tokens).json()
    assert any(a["id"] == acc1["id"] for a in all_list)
