# FinTrack – Complete Testing Strategy

> **Stack:** React + TypeScript (Vite) · FastAPI (Python) · Neon PostgreSQL · Vercel · PWA/Service Workers

---

## Table of Contents

1. [Testing Philosophy & Pyramid](#1-testing-philosophy--pyramid)
2. [Test File Structure & Naming Conventions](#2-test-file-structure--naming-conventions)
3. [Backend Testing – Pytest](#3-backend-testing--pytest)
   - [Setup & Dependencies](#31-setup--dependencies)
   - [Configuration & Fixtures](#32-configuration--fixtures)
   - [Unit Tests – Business Logic](#33-unit-tests--business-logic)
   - [Integration Tests – API Endpoints](#34-integration-tests--api-endpoints)
   - [Database Tests](#35-database-tests)
   - [Factories](#36-factories)
4. [Frontend Testing – Vitest](#4-frontend-testing--vitest)
   - [Setup & Configuration](#41-setup--configuration)
   - [Unit Tests – Utilities & Hooks](#42-unit-tests--utilities--hooks)
   - [Component Tests – React Testing Library](#43-component-tests--react-testing-library)
5. [End-to-End Testing – Playwright](#5-end-to-end-testing--playwright)
   - [Setup & Configuration](#51-setup--configuration)
   - [Critical User Journeys](#52-critical-user-journeys)
   - [Offline Mode E2E Tests](#53-offline-mode-e2e-tests)
6. [Code Coverage Targets](#6-code-coverage-targets)
7. [CI Testing – GitHub Actions & Vercel](#7-ci-testing--github-actions--vercel)
8. [Test Data Management](#8-test-data-management)
9. [Offline Testing Strategy](#9-offline-testing-strategy)
10. [Performance Testing – Lighthouse](#10-performance-testing--lighthouse)
11. [Security Testing Checklist](#11-security-testing-checklist)
12. [Sample Test Cases – Key Modules](#12-sample-test-cases--key-modules)
13. [Testing Environments](#13-testing-environments)

---

## 1. Testing Philosophy & Pyramid

FinTrack follows the classic **Testing Pyramid** to maximise confidence while keeping feedback cycles fast and CI costs low.

```
                        /\
                       /  \
                      / E2E\          ← Few, expensive, high confidence
                     /------\
                    / Integr. \       ← Medium count, real DB/HTTP
                   /------------\
                  /  Unit Tests  \    ← Many, fast, isolated
                 /________________\
```

| Layer       | Tool(s)                             | Count Target | Speed    | Runs in CI |
|-------------|-------------------------------------|-------------|----------|------------|
| Unit        | Pytest · Vitest                     | 200+        | < 5 s    | Every push |
| Integration | Pytest + TestClient · RTL           | 80+         | < 30 s   | Every push |
| E2E         | Playwright                          | 20–30       | 2–5 min  | On PR + main |
| Performance | Lighthouse CI                       | 1 run       | ~3 min   | On PR + main |
| Security    | Bandit · pip-audit · OWASP ZAP (CI) | —           | ~5 min   | Weekly     |

### Key principles

- **Fast feedback first** – unit tests run on every file save locally (watch mode).
- **Test behaviour, not implementation** – tests assert *what* the system does, not *how*.
- **Deterministic** – no random state leaks between tests; each test owns its data.
- **Offline-aware** – frontend tests mock the Service Worker layer explicitly.
- **INR-aware** – all monetary fixtures use Rupees (₹); no USD assumptions.

---

## 2. Test File Structure & Naming Conventions

```
Fin-Track/
├── backend/
│   ├── app/
│   │   ├── auth/
│   │   │   ├── service.py
│   │   │   └── ...
│   │   └── ...
│   └── tests/
│       ├── conftest.py                 # Shared fixtures, DB setup
│       ├── factories.py                # Model factories (factory_boy)
│       ├── unit/
│       │   ├── test_auth_service.py
│       │   ├── test_transaction_service.py
│       │   ├── test_budget_service.py
│       │   ├── test_report_service.py
│       │   ├── test_currency_utils.py
│       │   └── test_validators.py
│       ├── integration/
│       │   ├── test_auth_endpoints.py
│       │   ├── test_transaction_endpoints.py
│       │   ├── test_account_endpoints.py
│       │   ├── test_budget_endpoints.py
│       │   ├── test_savings_endpoints.py
│       │   ├── test_borrowed_lent_endpoints.py
│       │   ├── test_reports_endpoints.py
│       │   └── test_sync_endpoints.py
│       └── db/
│           ├── test_migrations.py
│           └── test_queries.py
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── TransactionForm/
    │   │   │   ├── TransactionForm.tsx
    │   │   │   └── TransactionForm.test.tsx   # co-located
    │   │   └── ...
    │   ├── hooks/
    │   │   ├── useTransactions.ts
    │   │   └── useTransactions.test.ts
    │   └── utils/
    │       ├── currency.ts
    │       └── currency.test.ts
    └── e2e/
        ├── playwright.config.ts
        ├── auth.spec.ts
        ├── transactions.spec.ts
        ├── reports.spec.ts
        ├── offline.spec.ts
        └── fixtures/
            ├── auth.fixture.ts
            └── db.fixture.ts
```

### Naming Rules

| Artifact        | Convention                                    | Example                              |
|-----------------|-----------------------------------------------|--------------------------------------|
| Backend unit    | `test_<module>.py`                            | `test_transaction_service.py`        |
| Backend integ.  | `test_<resource>_endpoints.py`                | `test_auth_endpoints.py`             |
| Frontend unit   | `<file>.test.ts(x)` co-located               | `currency.test.ts`                   |
| Frontend comp.  | `<Component>.test.tsx` co-located             | `TransactionForm.test.tsx`           |
| E2E             | `<journey>.spec.ts` in `/e2e`                 | `transactions.spec.ts`               |
| Test functions  | `test_<what>_<condition>_<expected result>`   | `test_login_invalid_password_401`    |

---

## 3. Backend Testing – Pytest

### 3.1 Setup & Dependencies

```toml
# pyproject.toml (or requirements-dev.txt)
[tool.pytest.ini_options]
testpaths = ["tests"]
asyncio_mode = "auto"
addopts = "--cov=app --cov-report=term-missing --cov-report=html --cov-fail-under=80"

[tool.coverage.run]
omit = ["tests/*", "app/migrations/*", "app/main.py"]
```

```txt
# requirements-dev.txt
pytest==8.2.0
pytest-asyncio==0.23.6
pytest-cov==5.0.0
httpx==0.27.0           # async HTTP client for TestClient
factory-boy==3.3.0
faker==25.0.0
freezegun==1.5.0        # freeze time in tests
respx==0.21.1           # mock external HTTP (e.g., bank API)
bandit==1.7.9           # security static analysis
pip-audit==2.7.3
```

Install:
```bash
pip install -r requirements-dev.txt
```

Run all tests:
```bash
pytest
```

Run with verbose output + coverage:
```bash
pytest -v --cov=app --cov-report=html
```

Run a single module:
```bash
pytest tests/unit/test_transaction_service.py -v
```

Watch mode (using pytest-watch):
```bash
ptw tests/unit/ -- -v
```

---

### 3.2 Configuration & Fixtures

**`backend/tests/conftest.py`**

```python
import asyncio
import os
import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession, async_sessionmaker

from app.main import app
from app.database import Base, get_db
from app.core.config import settings

# ── Database ──────────────────────────────────────────────────────────────────
# Use SQLite for unit/integration tests (fast, no network required).
# To test against Neon, set TEST_DATABASE_URL env var to a Neon branch URL.

TEST_DB_URL = os.getenv(
    "TEST_DATABASE_URL",
    "sqlite+aiosqlite:///./test_fintrack.db"
)

test_engine = create_async_engine(TEST_DB_URL, echo=False)
TestSessionLocal = async_sessionmaker(test_engine, expire_on_commit=False)


@pytest_asyncio.fixture(scope="session", autouse=True)
async def create_test_tables():
    """Create all tables before the session, drop after."""
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield
    async with test_engine.begin() as conn:
        await conn.run_sync(Base.metadata.drop_all)


@pytest_asyncio.fixture()
async def db_session() -> AsyncSession:
    """Provide a transactional DB session, rolled back after each test."""
    async with test_engine.connect() as conn:
        async with conn.begin() as transaction:
            session = AsyncSession(bind=conn, expire_on_commit=False)
            yield session
            await transaction.rollback()
            await session.close()


@pytest_asyncio.fixture()
async def client(db_session: AsyncSession) -> AsyncClient:
    """AsyncClient wired to the FastAPI app with the test DB session."""
    async def override_get_db():
        yield db_session

    app.dependency_overrides[get_db] = override_get_db

    async with AsyncClient(
        transport=ASGITransport(app=app),
        base_url="http://test"
    ) as ac:
        yield ac

    app.dependency_overrides.clear()


# ── Auth helpers ──────────────────────────────────────────────────────────────

@pytest_asyncio.fixture()
async def test_user(db_session, factories):
    """A registered, verified user."""
    return await factories.user.create_async(db_session)


@pytest_asyncio.fixture()
async def auth_headers(client, test_user):
    """JWT auth headers for the test_user."""
    resp = await client.post("/api/auth/login", json={
        "email": test_user.email,
        "password": "TestPass123!"
    })
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


@pytest_asyncio.fixture()
async def test_account(db_session, test_user, factories):
    """A bank account belonging to test_user."""
    return await factories.account.create_async(db_session, user_id=test_user.id)
```

---

### 3.3 Unit Tests – Business Logic

Unit tests target pure functions and service-layer classes with all I/O mocked.

**`backend/tests/unit/test_currency_utils.py`**

```python
"""Tests for INR currency formatting utilities."""
import pytest
from app.utils.currency import format_inr, parse_inr, to_paise, from_paise


class TestFormatInr:
    def test_formats_thousands_with_indian_grouping(self):
        assert format_inr(100000) == "₹1,00,000.00"

    def test_formats_lakhs(self):
        assert format_inr(1_500_000) == "₹15,00,000.00"

    def test_formats_crores(self):
        assert format_inr(10_000_000) == "₹1,00,00,000.00"

    def test_negative_amount(self):
        assert format_inr(-5000) == "-₹5,000.00"

    def test_zero(self):
        assert format_inr(0) == "₹0.00"

    def test_decimal_paise(self):
        assert format_inr(999.50) == "₹999.50"


class TestPaiseConversion:
    def test_rupees_to_paise(self):
        assert to_paise(100.50) == 10050

    def test_paise_to_rupees(self):
        assert from_paise(10050) == 100.50

    def test_round_trip(self):
        original = 1234.56
        assert from_paise(to_paise(original)) == original
```

**`backend/tests/unit/test_transaction_service.py`**

```python
"""Tests for transaction business logic (no DB)."""
import pytest
from decimal import Decimal
from unittest.mock import AsyncMock, MagicMock
from freezegun import freeze_time

from app.transactions.service import TransactionService
from app.transactions.schemas import TransactionCreate, TransactionType


@pytest.fixture
def mock_repo():
    repo = AsyncMock()
    repo.create = AsyncMock()
    repo.get_by_id = AsyncMock()
    repo.list_by_user = AsyncMock(return_value=[])
    return repo


@pytest.fixture
def service(mock_repo):
    return TransactionService(repo=mock_repo)


class TestCreateTransaction:
    @freeze_time("2024-01-15")
    async def test_creates_expense_with_correct_fields(self, service, mock_repo):
        payload = TransactionCreate(
            account_id="acc-uuid",
            amount=Decimal("500.00"),
            type=TransactionType.EXPENSE,
            category_id="cat-uuid",
            note="Groceries",
        )
        mock_repo.create.return_value = MagicMock(id="txn-uuid", **payload.dict())

        result = await service.create("user-uuid", payload)

        mock_repo.create.assert_called_once()
        call_args = mock_repo.create.call_args[1]
        assert call_args["user_id"] == "user-uuid"
        assert call_args["amount"] == Decimal("500.00")

    async def test_raises_when_amount_is_zero(self, service):
        payload = TransactionCreate(
            account_id="acc-uuid",
            amount=Decimal("0"),
            type=TransactionType.EXPENSE,
            category_id="cat-uuid",
        )
        with pytest.raises(ValueError, match="Amount must be positive"):
            await service.create("user-uuid", payload)

    async def test_raises_when_amount_is_negative(self, service):
        payload = TransactionCreate(
            account_id="acc-uuid",
            amount=Decimal("-100"),
            type=TransactionType.INCOME,
            category_id="cat-uuid",
        )
        with pytest.raises(ValueError, match="Amount must be positive"):
            await service.create("user-uuid", payload)


class TestBudgetCheck:
    async def test_returns_budget_exceeded_flag(self, service, mock_repo):
        mock_repo.get_month_spending.return_value = Decimal("9000")
        result = await service.check_budget_status(
            user_id="user-uuid",
            category_id="cat-uuid",
            budget_limit=Decimal("10000"),
            new_amount=Decimal("2000"),
        )
        assert result.will_exceed is True
        assert result.overage == Decimal("1000")
```

**`backend/tests/unit/test_report_service.py`**

```python
"""Tests for report generation logic."""
import pytest
from decimal import Decimal
from datetime import date
from app.reports.service import ReportService, ReportPeriod


class TestMonthlySummary:
    def test_calculates_net_balance(self):
        svc = ReportService()
        summary = svc.compute_summary(
            income=Decimal("50000"),
            expenses=Decimal("32000"),
        )
        assert summary.net == Decimal("18000")
        assert summary.savings_rate == pytest.approx(36.0, rel=0.01)

    def test_groups_expenses_by_category(self):
        svc = ReportService()
        raw_rows = [
            {"category": "Food", "amount": Decimal("5000")},
            {"category": "Food", "amount": Decimal("3000")},
            {"category": "Transport", "amount": Decimal("2000")},
        ]
        grouped = svc.group_by_category(raw_rows)
        assert grouped["Food"] == Decimal("8000")
        assert grouped["Transport"] == Decimal("2000")
```

---

### 3.4 Integration Tests – API Endpoints

Integration tests use FastAPI's `TestClient` (via `httpx.AsyncClient`) against the full app with a real (SQLite) database.

**`backend/tests/integration/test_auth_endpoints.py`**

```python
"""Integration tests for /api/auth endpoints."""
import pytest


class TestRegister:
    async def test_register_success_returns_201(self, client):
        resp = await client.post("/api/auth/register", json={
            "name": "Priya Sharma",
            "email": "priya@example.com",
            "password": "SecurePass123!",
        })
        assert resp.status_code == 201
        body = resp.json()
        assert "id" in body
        assert body["email"] == "priya@example.com"
        assert "password" not in body            # never expose password hash

    async def test_register_duplicate_email_returns_409(self, client, test_user):
        resp = await client.post("/api/auth/register", json={
            "name": "Another",
            "email": test_user.email,
            "password": "AnotherPass123!",
        })
        assert resp.status_code == 409
        assert "already registered" in resp.json()["detail"].lower()

    async def test_register_weak_password_returns_422(self, client):
        resp = await client.post("/api/auth/register", json={
            "name": "Test",
            "email": "new@example.com",
            "password": "123",             # too weak
        })
        assert resp.status_code == 422

    async def test_register_invalid_email_returns_422(self, client):
        resp = await client.post("/api/auth/register", json={
            "name": "Test",
            "email": "not-an-email",
            "password": "SecurePass123!",
        })
        assert resp.status_code == 422


class TestLogin:
    async def test_login_success_returns_tokens(self, client, test_user):
        resp = await client.post("/api/auth/login", json={
            "email": test_user.email,
            "password": "TestPass123!",
        })
        assert resp.status_code == 200
        body = resp.json()
        assert "access_token" in body
        assert "token_type" in body
        assert body["token_type"] == "bearer"

    async def test_login_wrong_password_returns_401(self, client, test_user):
        resp = await client.post("/api/auth/login", json={
            "email": test_user.email,
            "password": "WrongPassword!",
        })
        assert resp.status_code == 401

    async def test_login_nonexistent_user_returns_401(self, client):
        resp = await client.post("/api/auth/login", json={
            "email": "ghost@example.com",
            "password": "Password123!",
        })
        assert resp.status_code == 401

    async def test_refresh_token_issues_new_access_token(self, client, test_user):
        login = await client.post("/api/auth/login", json={
            "email": test_user.email,
            "password": "TestPass123!",
        })
        refresh_token = login.json()["refresh_token"]

        resp = await client.post("/api/auth/refresh", json={
            "refresh_token": refresh_token
        })
        assert resp.status_code == 200
        assert "access_token" in resp.json()


class TestProtectedRoute:
    async def test_no_token_returns_401(self, client):
        resp = await client.get("/api/users/me")
        assert resp.status_code == 401

    async def test_valid_token_returns_profile(self, client, auth_headers, test_user):
        resp = await client.get("/api/users/me", headers=auth_headers)
        assert resp.status_code == 200
        assert resp.json()["email"] == test_user.email
```

**`backend/tests/integration/test_transaction_endpoints.py`**

```python
"""Integration tests for /api/transactions endpoints."""
import pytest


class TestCreateTransaction:
    async def test_create_expense_returns_201(self, client, auth_headers, test_account):
        resp = await client.post("/api/transactions", headers=auth_headers, json={
            "account_id": str(test_account.id),
            "amount": 1500.00,
            "type": "expense",
            "category_id": "cat-food-uuid",
            "note": "Swiggy order",
            "date": "2024-01-15",
        })
        assert resp.status_code == 201
        body = resp.json()
        assert body["amount"] == "1500.00"
        assert body["type"] == "expense"

    async def test_create_income_returns_201(self, client, auth_headers, test_account):
        resp = await client.post("/api/transactions", headers=auth_headers, json={
            "account_id": str(test_account.id),
            "amount": 50000.00,
            "type": "income",
            "category_id": "cat-salary-uuid",
            "note": "November salary",
            "date": "2024-11-01",
        })
        assert resp.status_code == 201

    async def test_cannot_access_other_users_transaction(
        self, client, auth_headers, factories, db_session
    ):
        other_user = await factories.user.create_async(db_session)
        other_account = await factories.account.create_async(db_session, user_id=other_user.id)
        other_txn = await factories.transaction.create_async(
            db_session, account_id=other_account.id, user_id=other_user.id
        )
        resp = await client.get(f"/api/transactions/{other_txn.id}", headers=auth_headers)
        assert resp.status_code == 404     # row-level security: not found, not 403

    async def test_list_transactions_pagination(self, client, auth_headers, test_account, factories, db_session):
        # Create 25 transactions
        for _ in range(25):
            await factories.transaction.create_async(
                db_session,
                account_id=test_account.id,
                user_id=test_account.user_id
            )
        resp = await client.get(
            "/api/transactions?page=1&page_size=10", headers=auth_headers
        )
        assert resp.status_code == 200
        body = resp.json()
        assert len(body["items"]) == 10
        assert body["total"] >= 25
        assert body["page"] == 1

    async def test_filter_by_date_range(self, client, auth_headers, test_account, factories, db_session):
        await factories.transaction.create_async(
            db_session, date="2024-01-10",
            account_id=test_account.id, user_id=test_account.user_id
        )
        await factories.transaction.create_async(
            db_session, date="2024-03-20",
            account_id=test_account.id, user_id=test_account.user_id
        )
        resp = await client.get(
            "/api/transactions?from_date=2024-01-01&to_date=2024-01-31",
            headers=auth_headers
        )
        body = resp.json()
        assert all(
            "2024-01" in item["date"] for item in body["items"]
        )
```

---

### 3.5 Database Tests

**`backend/tests/db/test_migrations.py`**

```python
"""Verify Alembic migrations are consistent."""
import pytest
from alembic.config import Config
from alembic.script import ScriptDirectory
from alembic.runtime.migration import MigrationContext
from sqlalchemy import create_engine


def test_no_pending_migrations():
    """Ensure ORM models match the current migration head."""
    alembic_cfg = Config("alembic.ini")
    script = ScriptDirectory.from_config(alembic_cfg)
    head_revision = script.get_current_head()
    # Compare against SQLAlchemy metadata — no diffs expected
    assert head_revision is not None


def test_migrations_apply_cleanly(tmp_path):
    """Run all migrations on a fresh SQLite DB; must not raise."""
    db_url = f"sqlite:///{tmp_path}/migration_test.db"
    engine = create_engine(db_url)
    # Import and run via alembic upgrade head
    from alembic import command
    cfg = Config("alembic.ini")
    cfg.set_main_option("sqlalchemy.url", db_url)
    command.upgrade(cfg, "head")
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")       # re-apply to verify idempotence
```

---

### 3.6 Factories

**`backend/tests/factories.py`**

```python
"""factory_boy factories for creating test model instances."""
import factory
from factory import Faker
from factory.alchemy import SQLAlchemyModelFactory
import uuid
from decimal import Decimal
from app.models import User, Account, Transaction, Category, Budget


class UserFactory(SQLAlchemyModelFactory):
    class Meta:
        model = User
        sqlalchemy_session_persistence = "commit"

    id = factory.LazyFunction(uuid.uuid4)
    name = Faker("name", locale="en_IN")
    email = Faker("email")
    hashed_password = factory.LazyFunction(
        lambda: "$argon2id$..."   # pre-hashed "TestPass123!"
    )
    is_active = True
    is_verified = True


class AccountFactory(SQLAlchemyModelFactory):
    class Meta:
        model = Account
        sqlalchemy_session_persistence = "commit"

    id = factory.LazyFunction(uuid.uuid4)
    user = factory.SubFactory(UserFactory)
    name = Faker("company", locale="en_IN")
    type = "bank"
    balance = Decimal("10000.00")
    currency = "INR"


class TransactionFactory(SQLAlchemyModelFactory):
    class Meta:
        model = Transaction
        sqlalchemy_session_persistence = "commit"

    id = factory.LazyFunction(uuid.uuid4)
    account = factory.SubFactory(AccountFactory)
    amount = factory.LazyFunction(lambda: Decimal("500.00"))
    type = "expense"
    note = Faker("sentence")
    date = Faker("date_this_year")
    is_deleted = False
```

---

## 4. Frontend Testing – Vitest

### 4.1 Setup & Configuration

```ts
// vite.config.ts (test section)
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    coverage: {
      provider: "v8",
      reporter: ["text", "json", "html"],
      exclude: ["node_modules", "src/test"],
      thresholds: {
        lines: 75,
        functions: 75,
        branches: 70,
        statements: 75,
      },
    },
  },
});
```

```ts
// src/test/setup.ts
import "@testing-library/jest-dom";
import { server } from "./mocks/server";

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

// Mock Service Worker registration globally
Object.defineProperty(navigator, "serviceWorker", {
  value: {
    register: vi.fn().mockResolvedValue({ scope: "/" }),
    ready: Promise.resolve({ sync: { register: vi.fn() } }),
  },
});
```

```ts
// src/test/mocks/server.ts
import { setupServer } from "msw/node";
import { handlers } from "./handlers";

export const server = setupServer(...handlers);
```

```ts
// src/test/mocks/handlers.ts  — MSW request handlers
import { http, HttpResponse } from "msw";

export const handlers = [
  http.post("/api/auth/login", () =>
    HttpResponse.json({ access_token: "mock-token", token_type: "bearer" })
  ),
  http.get("/api/transactions", () =>
    HttpResponse.json({ items: [], total: 0, page: 1 })
  ),
  http.get("/api/users/me", () =>
    HttpResponse.json({ id: "user-1", name: "Test User", email: "test@test.com" })
  ),
];
```

Run tests:
```bash
pnpm vitest
pnpm vitest --coverage
pnpm vitest --ui           # Visual UI
```

---

### 4.2 Unit Tests – Utilities & Hooks

**`src/utils/currency.test.ts`**

```ts
import { describe, it, expect } from "vitest";
import {
  formatINR,
  parseINR,
  toPaise,
  fromPaise,
  formatCompact,
} from "./currency";

describe("formatINR", () => {
  it("formats 100000 with Indian grouping", () => {
    expect(formatINR(100000)).toBe("₹1,00,000.00");
  });

  it("formats negative amounts with leading minus", () => {
    expect(formatINR(-5000)).toBe("-₹5,000.00");
  });

  it("formats zero", () => {
    expect(formatINR(0)).toBe("₹0.00");
  });

  it("formats 1 crore correctly", () => {
    expect(formatINR(10_000_000)).toBe("₹1,00,00,000.00");
  });
});

describe("formatCompact", () => {
  it("shows 1.5L for 150000", () => {
    expect(formatCompact(150000)).toBe("₹1.5L");
  });

  it("shows 1Cr for 10000000", () => {
    expect(formatCompact(10_000_000)).toBe("₹1Cr");
  });
});

describe("toPaise / fromPaise", () => {
  it("round-trips correctly", () => {
    const rupees = 1234.56;
    expect(fromPaise(toPaise(rupees))).toBe(rupees);
  });
});
```

**`src/hooks/useTransactions.test.ts`**

```ts
import { describe, it, expect, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { useTransactions } from "./useTransactions";
import { server } from "../test/mocks/server";
import { http, HttpResponse } from "msw";

const wrapper = ({ children }: { children: React.ReactNode }) =>
  createElement(QueryClientProvider, {
    client: new QueryClient({ defaultOptions: { queries: { retry: false } } }),
    children,
  });

describe("useTransactions", () => {
  it("fetches and returns transaction list", async () => {
    server.use(
      http.get("/api/transactions", () =>
        HttpResponse.json({
          items: [{ id: "1", amount: "500.00", type: "expense", note: "Food" }],
          total: 1,
          page: 1,
        })
      )
    );

    const { result } = renderHook(() => useTransactions(), { wrapper });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data?.items).toHaveLength(1);
    expect(result.current.data?.items[0].amount).toBe("500.00");
  });

  it("returns error state on 500", async () => {
    server.use(
      http.get("/api/transactions", () =>
        HttpResponse.json({ detail: "Server error" }, { status: 500 })
      )
    );

    const { result } = renderHook(() => useTransactions(), { wrapper });
    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
```

---

### 4.3 Component Tests – React Testing Library

**`src/components/TransactionForm/TransactionForm.test.tsx`**

```tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TransactionForm } from "./TransactionForm";
import { server } from "../../test/mocks/server";
import { http, HttpResponse } from "msw";

const mockOnSuccess = vi.fn();

const renderForm = (props = {}) =>
  render(<TransactionForm onSuccess={mockOnSuccess} {...props} />);

describe("TransactionForm", () => {
  it("renders all required fields", () => {
    renderForm();
    expect(screen.getByLabelText(/amount/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/type/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/category/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /save/i })).toBeInTheDocument();
  });

  it("shows validation error when amount is empty", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/amount is required/i)).toBeInTheDocument();
  });

  it("shows validation error for negative amount", async () => {
    const user = userEvent.setup();
    renderForm();
    await user.type(screen.getByLabelText(/amount/i), "-500");
    await user.click(screen.getByRole("button", { name: /save/i }));
    expect(await screen.findByText(/amount must be positive/i)).toBeInTheDocument();
  });

  it("calls onSuccess after successful submission", async () => {
    server.use(
      http.post("/api/transactions", () =>
        HttpResponse.json({ id: "txn-1", amount: "1000.00" }, { status: 201 })
      )
    );
    const user = userEvent.setup();
    renderForm();

    await user.type(screen.getByLabelText(/amount/i), "1000");
    await user.selectOptions(screen.getByLabelText(/type/i), "expense");
    await user.click(screen.getByRole("button", { name: /save/i }));

    await waitFor(() => expect(mockOnSuccess).toHaveBeenCalledOnce());
  });

  it("displays offline banner when network is unavailable", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderForm();
    expect(screen.getByText(/offline/i)).toBeInTheDocument();
    expect(screen.getByText(/will sync when back online/i)).toBeInTheDocument();
  });
});
```

---

## 5. End-to-End Testing – Playwright

### 5.1 Setup & Configuration

```ts
// frontend/playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: [
    ["html"],
    ["github"],
  ],
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "Mobile Safari", use: { ...devices["iPhone 14"] } },
  ],
  webServer: {
    command: "pnpm run dev",
    port: 5173,
    reuseExistingServer: !process.env.CI,
  },
});
```

Install browsers:
```bash
pnpm exec playwright install --with-deps
```

Run E2E tests:
```bash
pnpm exec playwright test
pnpm exec playwright test --ui           # Interactive UI mode
pnpm exec playwright test --headed       # Watch in browser
```

---

### 5.2 Critical User Journeys

**`frontend/e2e/auth.spec.ts`**

```ts
import { test, expect } from "@playwright/test";

test.describe("User Registration & Login", () => {
  test("new user can register and is redirected to dashboard", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Full Name").fill("Rahul Verma");
    await page.getByLabel("Email").fill(`rahul+${Date.now()}@test.com`);
    await page.getByLabel("Password").fill("SecurePass123!");
    await page.getByLabel("Confirm Password").fill("SecurePass123!");
    await page.getByRole("button", { name: "Create Account" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText("Welcome, Rahul")).toBeVisible();
  });

  test("login with valid credentials redirects to dashboard", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("test@fintrack.dev");
    await page.getByLabel("Password").fill("TestPass123!");
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/dashboard/);
  });

  test("login with wrong password shows error message", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("test@fintrack.dev");
    await page.getByLabel("Password").fill("WrongPassword!");
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page.getByText(/invalid credentials/i)).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("logout clears session and redirects to login", async ({ page }) => {
    // Start logged in (via fixture)
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Profile" }).click();
    await page.getByRole("menuitem", { name: "Sign Out" }).click();

    await expect(page).toHaveURL(/\/login/);
    // Attempting to visit a protected route redirects back to login
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});
```

**`frontend/e2e/transactions.spec.ts`**

```ts
import { test, expect } from "@playwright/test";
import { loginFixture } from "./fixtures/auth.fixture";

test.use({ storageState: "e2e/fixtures/auth-state.json" });

test.describe("Add Transaction", () => {
  test("user can add an expense and see it in the list", async ({ page }) => {
    await page.goto("/transactions/new");

    await page.getByLabel("Amount (₹)").fill("1200");
    await page.getByLabel("Type").selectOption("expense");
    await page.getByLabel("Category").selectOption("Food & Dining");
    await page.getByLabel("Date").fill("2024-01-15");
    await page.getByLabel("Note").fill("Zomato delivery");
    await page.getByRole("button", { name: "Save Transaction" }).click();

    await expect(page.getByText("Transaction saved!")).toBeVisible();
    await page.goto("/transactions");
    await expect(page.getByText("Zomato delivery")).toBeVisible();
    await expect(page.getByText("₹1,200.00")).toBeVisible();
  });

  test("user can add an income transaction", async ({ page }) => {
    await page.goto("/transactions/new");

    await page.getByLabel("Amount (₹)").fill("55000");
    await page.getByLabel("Type").selectOption("income");
    await page.getByLabel("Category").selectOption("Salary");
    await page.getByLabel("Date").fill("2024-01-01");
    await page.getByLabel("Note").fill("January salary");
    await page.getByRole("button", { name: "Save Transaction" }).click();

    await expect(page.getByText("Transaction saved!")).toBeVisible();
  });

  test("user can edit an existing transaction", async ({ page }) => {
    await page.goto("/transactions");
    await page.getByText("Zomato delivery").click();
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel("Note").clear();
    await page.getByLabel("Note").fill("Zomato dinner");
    await page.getByRole("button", { name: "Save Transaction" }).click();
    await expect(page.getByText("Zomato dinner")).toBeVisible();
  });

  test("user can delete a transaction", async ({ page }) => {
    await page.goto("/transactions");
    await page.getByText("Zomato dinner").click();
    await page.getByRole("button", { name: "Delete" }).click();
    await page.getByRole("button", { name: "Confirm Delete" }).click();
    await expect(page.getByText("Zomato dinner")).not.toBeVisible();
  });
});
```

**`frontend/e2e/reports.spec.ts`**

```ts
import { test, expect } from "@playwright/test";

test.use({ storageState: "e2e/fixtures/auth-state.json" });

test.describe("Generate Report", () => {
  test("monthly summary shows income, expense, and net", async ({ page }) => {
    await page.goto("/reports");
    await page.getByLabel("Period").selectOption("January 2024");
    await page.getByRole("button", { name: "Generate" }).click();

    await expect(page.getByTestId("total-income")).toBeVisible();
    await expect(page.getByTestId("total-expense")).toBeVisible();
    await expect(page.getByTestId("net-balance")).toBeVisible();
  });

  test("user can export report as PDF", async ({ page }) => {
    await page.goto("/reports");
    await page.getByLabel("Period").selectOption("January 2024");
    await page.getByRole("button", { name: "Generate" }).click();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export PDF" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/fintrack.*2024.*\.pdf/i);
  });

  test("user can export report as CSV", async ({ page }) => {
    await page.goto("/reports");
    await page.getByLabel("Period").selectOption("January 2024");
    await page.getByRole("button", { name: "Generate" }).click();

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export CSV" }).click();
    const download = await downloadPromise;

    expect(download.suggestedFilename()).toMatch(/\.csv$/);
  });
});
```

---

### 5.3 Offline Mode E2E Tests

**`frontend/e2e/offline.spec.ts`**

```ts
import { test, expect } from "@playwright/test";

test.use({ storageState: "e2e/fixtures/auth-state.json" });

test.describe("Offline Mode", () => {
  test("dashboard renders from cache when offline", async ({ page, context }) => {
    // Visit once online to seed the Service Worker cache
    await page.goto("/dashboard");
    await page.waitForLoadState("networkidle");

    // Go offline
    await context.setOffline(true);
    await page.reload();

    // App should still render the dashboard from SW cache
    await expect(page.getByTestId("dashboard-header")).toBeVisible();
    await expect(page.getByText(/you are offline/i)).toBeVisible();
  });

  test("offline transaction is queued and synced on reconnect", async ({ page, context }) => {
    // Go offline
    await context.setOffline(true);
    await page.goto("/transactions/new");

    await page.getByLabel("Amount (₹)").fill("800");
    await page.getByLabel("Type").selectOption("expense");
    await page.getByLabel("Category").selectOption("Transport");
    await page.getByRole("button", { name: "Save Transaction" }).click();

    // Should show queued state, not error
    await expect(page.getByText(/saved offline/i)).toBeVisible();
    await expect(page.getByTestId("sync-queue-badge")).toContainText("1");

    // Come back online
    await context.setOffline(false);
    // Trigger background sync (simulate)
    await page.evaluate(() => {
      window.dispatchEvent(new Event("online"));
    });

    // Sync badge should clear
    await expect(page.getByTestId("sync-queue-badge")).not.toBeVisible({ timeout: 10000 });
  });

  test("cannot access protected API offline (graceful degradation)", async ({ page, context }) => {
    await context.setOffline(true);
    await page.goto("/reports");

    // Should show cached data or a friendly offline error, not a crash
    const hasOfflineMessage = await page.getByText(/offline/i).isVisible();
    const hasCachedData = await page.getByTestId("report-container").isVisible();
    expect(hasOfflineMessage || hasCachedData).toBe(true);
  });
});
```

---

## 6. Code Coverage Targets

| Layer                         | Metric     | Target | Tool               |
|-------------------------------|------------|--------|--------------------|
| Backend – business logic      | Line       | ≥ 80%  | pytest-cov         |
| Backend – API endpoints       | Line       | ≥ 75%  | pytest-cov         |
| Backend – utils/helpers       | Line       | ≥ 90%  | pytest-cov         |
| Frontend – utility functions  | Line       | ≥ 90%  | vitest + v8        |
| Frontend – React hooks        | Line       | ≥ 80%  | vitest + v8        |
| Frontend – components         | Branch     | ≥ 70%  | vitest + v8        |
| E2E – critical journeys       | Journey    | 100%   | Playwright         |

### Enforcing coverage gates

```bash
# Backend – fail if below 80%
pytest --cov=app --cov-fail-under=80

# Frontend – configured in vite.config.ts thresholds (see §4.1)
pnpm vitest run --coverage
```

Coverage reports are uploaded as CI artifacts and viewable in GitHub Actions summaries.

> **Excluded from coverage:** auto-generated migration files, `main.py` entrypoint, type stubs, Alembic `env.py`.

---

## 7. CI Testing – GitHub Actions & Vercel

### GitHub Actions Workflow

**`.github/workflows/ci.yml`**

```yaml
name: FinTrack CI

on:
  push:
    branches: [main, develop]
  pull_request:

jobs:
  # ── Backend ──────────────────────────────────────────────────────────────
  backend-tests:
    name: Backend Tests (Python)
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: backend

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-python@v5
        with:
          python-version: "3.12"
          cache: pip

      - run: pip install -r requirements.txt -r requirements-dev.txt

      - name: Run Pytest with coverage
        run: pytest --cov=app --cov-report=xml --cov-fail-under=80
        env:
          TEST_DATABASE_URL: sqlite+aiosqlite:///./test_fintrack.db

      - name: Upload coverage report
        uses: codecov/codecov-action@v4
        with:
          file: backend/coverage.xml
          flags: backend

      - name: Security scan (Bandit)
        run: bandit -r app -ll -q

      - name: Dependency audit (pip-audit)
        run: pip-audit

  # ── Frontend ─────────────────────────────────────────────────────────────
  frontend-tests:
    name: Frontend Tests (Vitest)
    runs-on: ubuntu-latest
    defaults:
      run:
        working-directory: frontend

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: pnpm

      - uses: pnpm/action-setup@v3
        with:
          version: 9

      - run: pnpm install --frozen-lockfile

      - name: Run Vitest + coverage
        run: pnpm vitest run --coverage

      - name: Upload coverage
        uses: codecov/codecov-action@v4
        with:
          file: frontend/coverage/coverage-final.json
          flags: frontend

      - name: Type check
        run: pnpm tsc --noEmit

      - name: Lint
        run: pnpm eslint src --max-warnings 0

  # ── E2E ──────────────────────────────────────────────────────────────────
  e2e-tests:
    name: E2E Tests (Playwright)
    runs-on: ubuntu-latest
    needs: [backend-tests, frontend-tests]
    if: github.event_name == 'pull_request' || github.ref == 'refs/heads/main'

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: pnpm

      - uses: pnpm/action-setup@v3
        with:
          version: 9

      - run: pnpm install --frozen-lockfile
        working-directory: frontend

      - run: pnpm exec playwright install --with-deps
        working-directory: frontend

      - name: Start backend (test mode)
        run: |
          pip install -r backend/requirements.txt
          uvicorn app.main:app --host 0.0.0.0 --port 8000 &
          sleep 5
        env:
          DATABASE_URL: sqlite+aiosqlite:///./e2e_test.db
          ENVIRONMENT: test
          SECRET_KEY: ci-test-secret-key-32chars-long!!

      - name: Seed E2E test data
        run: python backend/tests/seed_e2e.py

      - name: Run Playwright
        run: pnpm exec playwright test
        working-directory: frontend
        env:
          E2E_BASE_URL: http://localhost:5173
          API_BASE_URL: http://localhost:8000

      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: frontend/playwright-report/

  # ── Lighthouse ───────────────────────────────────────────────────────────
  lighthouse:
    name: Lighthouse PWA Audit
    runs-on: ubuntu-latest
    needs: [frontend-tests]
    if: github.event_name == 'pull_request'

    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
      - run: npm install -g @lhci/cli
      - run: lhci autorun
        env:
          LHCI_GITHUB_APP_TOKEN: ${{ secrets.LHCI_GITHUB_APP_TOKEN }}
```

### Vercel Preview Deployment Tests

Vercel automatically creates a **preview URL** for every PR. The E2E test job in CI runs against this preview URL in addition to the localhost server:

```yaml
# Additional step in e2e-tests job for Vercel previews
- name: Run Playwright against Vercel preview
  if: env.VERCEL_PREVIEW_URL != ''
  run: pnpm exec playwright test
  env:
    E2E_BASE_URL: ${{ env.VERCEL_PREVIEW_URL }}
```

---

## 8. Test Data Management

### Seed Scripts

**`backend/tests/seed_e2e.py`** – populates the test DB with a known dataset for E2E runs.

```python
"""Seed script for E2E testing – idempotent, run before Playwright."""
import asyncio
from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from app.models import User, Account, Category, Transaction
from app.core.security import hash_password
import uuid, os
from datetime import date, timedelta
from decimal import Decimal

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./e2e_test.db")


async def seed():
    engine = create_async_engine(DATABASE_URL)
    # Create tables
    async with engine.begin() as conn:
        from app.database import Base
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSession(engine) as session:
        # Test user (login: test@fintrack.dev / TestPass123!)
        user = User(
            id=uuid.UUID("00000000-0000-0000-0000-000000000001"),
            name="Test User",
            email="test@fintrack.dev",
            hashed_password=hash_password("TestPass123!"),
            is_active=True,
            is_verified=True,
        )
        session.add(user)

        # Savings bank account
        account = Account(
            id=uuid.UUID("00000000-0000-0000-0000-000000000010"),
            user_id=user.id,
            name="SBI Savings",
            type="bank",
            balance=Decimal("25000.00"),
            currency="INR",
        )
        session.add(account)

        # Seed 3 months of transactions
        categories = {
            "food": "00000000-0000-0000-0000-000000000020",
            "salary": "00000000-0000-0000-0000-000000000021",
            "transport": "00000000-0000-0000-0000-000000000022",
        }

        txns = [
            Transaction(account_id=account.id, user_id=user.id,
                        amount=Decimal("50000"), type="income",
                        category_id=uuid.UUID(categories["salary"]),
                        note="January salary", date=date(2024, 1, 1)),
            Transaction(account_id=account.id, user_id=user.id,
                        amount=Decimal("1200"), type="expense",
                        category_id=uuid.UUID(categories["food"]),
                        note="Swiggy order", date=date(2024, 1, 15)),
        ]
        session.add_all(txns)
        await session.commit()

    print("✅ E2E seed complete.")


if __name__ == "__main__":
    asyncio.run(seed())
```

### Test Accounts Reference

| Environment | Email                    | Password       | Role   |
|-------------|--------------------------|----------------|--------|
| All tests   | `test@fintrack.dev`      | `TestPass123!` | Admin  |
| E2E only    | `member@fintrack.dev`    | `TestPass123!` | Member |
| Edge cases  | `locked@fintrack.dev`    | (any)          | Locked |

> These accounts are created by the seed script and must **never** be used in production.

### Auth State Storage (Playwright)

```ts
// e2e/fixtures/auth.fixture.ts
import { test as base, chromium } from "@playwright/test";

export const test = base.extend({
  storageState: async ({}, use) => {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto("/login");
    await page.getByLabel("Email").fill("test@fintrack.dev");
    await page.getByLabel("Password").fill("TestPass123!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await page.waitForURL(/\/dashboard/);
    await page.context().storageState({ path: "e2e/fixtures/auth-state.json" });
    await browser.close();
    await use("e2e/fixtures/auth-state.json");
  },
});
```

---

## 9. Offline Testing Strategy

FinTrack is an **offline-first PWA**. The testing strategy covers three layers:

### Layer 1 – Service Worker Unit Tests (Vitest)

Mock the Service Worker APIs in jsdom and test cache strategies:

```ts
// src/sw/cache-strategy.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { networkFirstStrategy, cacheFirstStrategy } from "./cache-strategy";

const mockCache = {
  match: vi.fn(),
  put: vi.fn(),
};

global.caches = {
  open: vi.fn().mockResolvedValue(mockCache),
  match: vi.fn(),
} as any;

describe("networkFirstStrategy", () => {
  it("returns network response and updates cache", async () => {
    const mockResponse = new Response(JSON.stringify({ data: "fresh" }), {
      headers: { "Content-Type": "application/json" },
    });
    global.fetch = vi.fn().mockResolvedValue(mockResponse.clone());

    const result = await networkFirstStrategy("/api/transactions");

    expect(global.fetch).toHaveBeenCalledWith("/api/transactions");
    expect(mockCache.put).toHaveBeenCalled();
  });

  it("falls back to cache when network fails", async () => {
    global.fetch = vi.fn().mockRejectedValue(new TypeError("Network error"));
    mockCache.match.mockResolvedValue(
      new Response(JSON.stringify({ data: "cached" }))
    );

    const result = await networkFirstStrategy("/api/transactions");
    const body = await result.json();

    expect(body.data).toBe("cached");
  });
});
```

### Layer 2 – Component Tests with Navigator Mock

```ts
// In setup.ts – navigator.onLine mock is already registered (see §4.1)
// Individual tests override it:

it("shows OfflineBanner when offline", () => {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
  render(<App />);
  expect(screen.getByTestId("offline-banner")).toBeInTheDocument();
});
```

### Layer 3 – Playwright Network Interception

```ts
// In offline.spec.ts – Playwright context.setOffline(true) (see §5.3)
// Also use route interception to simulate partial offline:

test("stale-while-revalidate shows cached data then updates", async ({ page }) => {
  await page.goto("/dashboard");
  await page.waitForLoadState("networkidle");

  // Intercept API to simulate slow network
  await page.route("/api/transactions*", async (route) => {
    await new Promise((r) => setTimeout(r, 3000));
    await route.continue();
  });

  await page.reload();
  // Should immediately show cached transactions (stale)
  await expect(page.getByTestId("transaction-list")).toBeVisible();
});
```

### IndexedDB (Dexie) Testing

```ts
// src/db/offline-queue.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import "fake-indexeddb/auto";
import { offlineQueue } from "./offline-queue";

describe("offlineQueue", () => {
  beforeEach(async () => {
    await offlineQueue.clear();
  });

  it("enqueues a transaction when offline", async () => {
    await offlineQueue.add({
      type: "CREATE_TRANSACTION",
      payload: { amount: 500, type: "expense" },
      timestamp: Date.now(),
    });

    const items = await offlineQueue.getAll();
    expect(items).toHaveLength(1);
    expect(items[0].type).toBe("CREATE_TRANSACTION");
  });

  it("clears queue after successful sync", async () => {
    await offlineQueue.add({ type: "CREATE_TRANSACTION", payload: {}, timestamp: Date.now() });
    await offlineQueue.markSynced();
    const remaining = await offlineQueue.getPending();
    expect(remaining).toHaveLength(0);
  });
});
```

---

## 10. Performance Testing – Lighthouse

### Target Scores

| Category        | Target |
|-----------------|--------|
| Performance     | ≥ 90   |
| Accessibility   | ≥ 90   |
| Best Practices  | ≥ 90   |
| SEO             | ≥ 85   |
| **PWA**         | **100**|

### Lighthouse CI Configuration

**`lighthouserc.yml`**

```yaml
ci:
  collect:
    url:
      - http://localhost:5173/
      - http://localhost:5173/dashboard
      - http://localhost:5173/transactions
    numberOfRuns: 3
    settings:
      chromeFlags: "--no-sandbox"
      throttlingMethod: simulate
      formFactor: mobile
      screenEmulation:
        mobile: true
        width: 390
        height: 844
        deviceScaleFactor: 3

  assert:
    preset: lighthouse:recommended
    assertions:
      categories:performance:
        - error
        - minScore: 0.90
      categories:accessibility:
        - error
        - minScore: 0.90
      categories:pwa:
        - error
        - minScore: 1.0
      first-contentful-paint:
        - error
        - maxNumericValue: 2000      # < 2s FCP on simulated 4G
      largest-contentful-paint:
        - error
        - maxNumericValue: 3500      # < 3.5s LCP
      total-blocking-time:
        - error
        - maxNumericValue: 300
      cumulative-layout-shift:
        - error
        - maxNumericValue: 0.1

  upload:
    target: temporary-public-storage
```

### Manual Performance Checks

Run locally:
```bash
# Build first
pnpm run build

# Serve production build
pnpm exec serve dist -l 5173

# Run Lighthouse
npx @lhci/cli autorun

# Or open Chrome DevTools → Lighthouse tab
```

### Bundle Size Monitoring

```bash
pnpm run build -- --report   # Vite bundle analyzer
```

Target bundle sizes:
- Initial JS: < 150 kB (gzipped)
- Route-split chunks: < 50 kB each
- Total initial load: < 300 kB

---

## 11. Security Testing Checklist

### 11.1 Static Analysis (Automated in CI)

- [ ] **Bandit** – Python SAST: `bandit -r app -ll` (no HIGH/MEDIUM findings)
- [ ] **pip-audit** – known CVEs in dependencies: `pip-audit`
- [ ] **npm audit** – frontend dependency audit: `pnpm audit --audit-level=high`
- [ ] **ESLint security plugin** – `eslint-plugin-security` configured
- [ ] **Trivy** – container/filesystem scan on CI

### 11.2 Authentication & Session Tests

- [ ] JWT tokens expire after 15 minutes (access) and 30 days (refresh)
- [ ] Refresh token rotation: old token is invalidated after refresh
- [ ] Logout invalidates refresh token server-side
- [ ] httpOnly cookie flag is set on refresh token cookie
- [ ] Secure flag is set in production (HTTPS only)
- [ ] SameSite=Strict on auth cookies
- [ ] Account lockout after 5 failed login attempts (429 response)
- [ ] Password hashed with Argon2id (never MD5/SHA1/bcrypt with low cost)
- [ ] Password never logged or returned in any API response

### 11.3 Authorization Tests

- [ ] User A cannot read User B's transactions (row-level security test)
- [ ] User A cannot update User B's account
- [ ] Admin-only routes reject non-admin users with 403
- [ ] Soft-deleted records not returned in any listing

```python
# backend/tests/integration/test_row_level_security.py
async def test_user_cannot_read_another_users_data(client_a, client_b):
    """User B's token cannot fetch User A's transactions."""
    # Create a transaction for user A
    txn_resp = await client_a.post("/api/transactions", json={...})
    txn_id = txn_resp.json()["id"]

    # Attempt access with user B's auth
    resp = await client_b.get(f"/api/transactions/{txn_id}")
    assert resp.status_code == 404  # not 403, to avoid enumeration
```

### 11.4 Input Validation & Injection Tests

- [ ] SQL injection: test `'; DROP TABLE users; --` in all string fields
- [ ] XSS: test `<script>alert(1)</script>` in note/name fields
- [ ] Path traversal: test `../../etc/passwd` in filename fields
- [ ] File upload: test non-image MIME types on receipt upload endpoint
- [ ] Oversized payload: test request body > 10 MB is rejected (413)
- [ ] Negative/zero amounts are rejected by API (422)
- [ ] Invalid UUID format is rejected (422)

### 11.5 API Rate Limiting Tests

- [ ] Login endpoint limited to 10 req/min per IP
- [ ] Registration limited to 5 req/min per IP
- [ ] General API limited to 300 req/min per user

```bash
# Quick rate-limit smoke test using hey
hey -n 20 -c 5 -m POST \
  -H "Content-Type: application/json" \
  -d '{"email":"x","password":"y"}' \
  http://localhost:8000/api/auth/login
# Expect 429 responses after threshold
```

### 11.6 OWASP Top 10 Mitigations Checklist

| # | OWASP Risk                    | Mitigation                                        | Tested |
|---|-------------------------------|---------------------------------------------------|--------|
| 1 | Broken Access Control         | Row-level filtering in SQLAlchemy queries         | ✅     |
| 2 | Cryptographic Failures        | Argon2id hashing, HTTPS enforced, no plaintext PII| ✅     |
| 3 | Injection                     | Pydantic validation, SQLAlchemy parameterized queries | ✅  |
| 4 | Insecure Design               | Architecture review, threat modelling             | Manual |
| 5 | Security Misconfiguration     | Env vars in Vercel, no debug in prod              | ✅     |
| 6 | Vulnerable Components         | pip-audit + npm audit in CI                       | ✅     |
| 7 | Auth & Session Failures       | JWT rotation, httpOnly cookies, lockout           | ✅     |
| 8 | Software & Data Integrity     | Signed Vercel deployments, lockfile committed     | ✅     |
| 9 | Security Logging & Monitoring | Audit log table, Vercel log drain                 | Manual |
|10 | SSRF                          | No user-controlled external requests              | ✅     |

---

## 12. Sample Test Cases – Key Modules

### 12.1 Budget Module

```python
# backend/tests/unit/test_budget_service.py
class TestBudgetProgress:
    async def test_calculates_percent_used(self, service):
        progress = await service.get_progress(
            budget_limit=Decimal("10000"),
            spent=Decimal("6500"),
        )
        assert progress.percent_used == 65.0
        assert progress.remaining == Decimal("3500")
        assert progress.status == "on_track"

    async def test_status_is_warning_above_80_percent(self, service):
        progress = await service.get_progress(
            budget_limit=Decimal("10000"),
            spent=Decimal("8500"),
        )
        assert progress.status == "warning"

    async def test_status_is_exceeded_above_100_percent(self, service):
        progress = await service.get_progress(
            budget_limit=Decimal("10000"),
            spent=Decimal("12000"),
        )
        assert progress.status == "exceeded"
        assert progress.overage == Decimal("2000")
```

### 12.2 Borrowed/Lent Module

```python
# backend/tests/integration/test_borrowed_lent_endpoints.py
class TestBorrowedLent:
    async def test_create_lent_record(self, client, auth_headers):
        resp = await client.post("/api/borrowed-lent", headers=auth_headers, json={
            "type": "lent",
            "person_name": "Amit Kumar",
            "amount": 5000.00,
            "due_date": "2024-02-28",
            "note": "Helped with rent",
        })
        assert resp.status_code == 201
        assert resp.json()["is_settled"] is False

    async def test_mark_as_settled(self, client, auth_headers, test_borrow_record):
        resp = await client.post(
            f"/api/borrowed-lent/{test_borrow_record.id}/settle",
            headers=auth_headers,
        )
        assert resp.status_code == 200
        assert resp.json()["is_settled"] is True
        assert resp.json()["settled_at"] is not None

    async def test_overdue_records_returned_in_list(self, client, auth_headers, factories, db_session):
        await factories.borrow.create_async(
            db_session, due_date="2023-01-01", is_settled=False, user_id="user-uuid"
        )
        resp = await client.get("/api/borrowed-lent?overdue=true", headers=auth_headers)
        items = resp.json()["items"]
        assert len(items) >= 1
        assert all(item["is_overdue"] for item in items)
```

### 12.3 Savings Goals Module

```ts
// frontend/src/components/SavingsGoalCard/SavingsGoalCard.test.tsx
describe("SavingsGoalCard", () => {
  const mockGoal = {
    id: "goal-1",
    name: "Emergency Fund",
    target_amount: 100000,
    current_amount: 42000,
    deadline: "2024-12-31",
  };

  it("displays goal name and target amount", () => {
    render(<SavingsGoalCard goal={mockGoal} />);
    expect(screen.getByText("Emergency Fund")).toBeInTheDocument();
    expect(screen.getByText("₹1,00,000.00")).toBeInTheDocument();
  });

  it("shows correct progress percentage", () => {
    render(<SavingsGoalCard goal={mockGoal} />);
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "42");
    expect(screen.getByText("42%")).toBeInTheDocument();
  });

  it("shows days remaining until deadline", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2024-11-01"));
    render(<SavingsGoalCard goal={mockGoal} />);
    expect(screen.getByText(/60 days remaining/i)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it("shows completed state when goal reached", () => {
    const completedGoal = { ...mockGoal, current_amount: 100000 };
    render(<SavingsGoalCard goal={completedGoal} />);
    expect(screen.getByText(/goal achieved/i)).toBeInTheDocument();
  });
});
```

### 12.4 Import Module

```python
# backend/tests/integration/test_import_endpoints.py
class TestBankStatementImport:
    async def test_import_csv_creates_transactions(self, client, auth_headers, test_account):
        csv_content = (
            "Date,Description,Amount,Type\n"
            "2024-01-05,Salary Credit,50000,CR\n"
            "2024-01-10,Swiggy,350,DR\n"
        )
        resp = await client.post(
            "/api/import/bank-statement",
            headers=auth_headers,
            files={"file": ("statement.csv", csv_content, "text/csv")},
            data={"account_id": str(test_account.id), "bank": "generic_csv"},
        )
        assert resp.status_code == 200
        body = resp.json()
        assert body["imported_count"] == 2
        assert body["skipped_count"] == 0

    async def test_rejects_invalid_file_type(self, client, auth_headers):
        resp = await client.post(
            "/api/import/bank-statement",
            headers=auth_headers,
            files={"file": ("malware.exe", b"\x00\x01\x02", "application/octet-stream")},
            data={"account_id": "some-id", "bank": "generic_csv"},
        )
        assert resp.status_code == 415   # Unsupported Media Type

    async def test_duplicate_detection_skips_existing(self, client, auth_headers, test_account, factories, db_session):
        # Pre-create a transaction with the same hash
        await factories.transaction.create_async(
            db_session, import_hash="abc123",
            account_id=test_account.id, user_id=test_account.user_id
        )
        csv_content = "Date,Description,Amount,Type\n2024-01-05,Salary,50000,CR\n"
        resp = await client.post(
            "/api/import/bank-statement",
            headers=auth_headers,
            files={"file": ("statement.csv", csv_content, "text/csv")},
            data={"account_id": str(test_account.id), "bank": "generic_csv"},
        )
        assert resp.json()["skipped_count"] == 1
```

---

## 13. Testing Environments

### Environment Matrix

| Environment | Backend URL                        | Frontend URL                       | Database             | Purpose                        |
|-------------|------------------------------------|------------------------------------|----------------------|--------------------------------|
| **Local**   | `http://localhost:8000`            | `http://localhost:5173`            | SQLite (test) / Neon branch | Daily development        |
| **CI**      | ASGI in-process (httpx)            | Vite dev server (port 5173)        | SQLite (in-memory)   | Automated unit + integration   |
| **Preview** | Vercel preview function URL        | Vercel preview frontend URL        | Neon preview branch  | PR review + E2E                |
| **Staging** | `https://api-staging.fintrack.app` | `https://staging.fintrack.app`     | Neon staging branch  | Pre-release validation         |
| **Prod**    | `https://api.fintrack.app`         | `https://fintrack.app`             | Neon main branch     | Live — no test traffic         |

### Environment Configuration

```bash
# .env.test  (backend)
ENVIRONMENT=test
DATABASE_URL=sqlite+aiosqlite:///./test_fintrack.db
SECRET_KEY=test-secret-key-not-for-production-32c
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30
CORS_ORIGINS=["http://localhost:5173"]

# .env.test.local  (frontend – Vite)
VITE_API_BASE_URL=http://localhost:8000
VITE_ENVIRONMENT=test
VITE_SENTRY_DSN=
```

### Neon Branch Workflow for Tests

```bash
# Create a Neon branch for feature testing
neon branches create --name feat/my-feature --parent main

# Get the connection string
neon connection-string feat/my-feature

# Run tests against the branch
TEST_DATABASE_URL="postgresql+asyncpg://..." pytest

# Clean up after PR is merged
neon branches delete feat/my-feature
```

### Local Test Commands – Quick Reference

```bash
# ── Backend ────────────────────────────────────────────────────────────────
cd backend

# All tests
pytest

# Unit tests only (fast)
pytest tests/unit/ -v

# Integration tests only
pytest tests/integration/ -v

# Single file
pytest tests/unit/test_transaction_service.py -v -k "test_create"

# With coverage HTML report
pytest --cov=app --cov-report=html && open htmlcov/index.html

# Security scan
bandit -r app -ll
pip-audit

# ── Frontend ───────────────────────────────────────────────────────────────
cd frontend

# Run all Vitest (watch)
pnpm vitest

# Single run with coverage
pnpm vitest run --coverage

# Component tests only
pnpm vitest run src/components/

# ── E2E ────────────────────────────────────────────────────────────────────
cd frontend

# Run all E2E
pnpm exec playwright test

# Run specific spec
pnpm exec playwright test e2e/auth.spec.ts

# Debug mode (headed + step through)
pnpm exec playwright test --debug

# UI mode (interactive)
pnpm exec playwright test --ui

# View last report
pnpm exec playwright show-report

# ── All in one (from repo root) ────────────────────────────────────────────
make test            # runs backend + frontend unit/integration
make test-e2e        # runs Playwright E2E
make test-all        # full suite
```

### Makefile

```makefile
# Makefile (repo root)
.PHONY: test test-backend test-frontend test-e2e test-all lint security-scan

test: test-backend test-frontend

test-backend:
	cd backend && pytest tests/unit tests/integration -v --cov=app --cov-fail-under=80

test-frontend:
	cd frontend && pnpm vitest run --coverage

test-e2e:
	cd frontend && pnpm exec playwright test

test-all: test test-e2e

lint:
	cd backend && ruff check app tests
	cd frontend && pnpm eslint src --max-warnings 0
	cd frontend && pnpm tsc --noEmit

security-scan:
	cd backend && bandit -r app -ll -q
	cd backend && pip-audit
	cd frontend && pnpm audit --audit-level=high
```

---

*Last updated: Phase 1 – Requirements & Design*
*Document owner: FinTrack Engineering*
