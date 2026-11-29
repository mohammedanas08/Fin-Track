# FinTrack – Database Design & Reference

> **Stack:** Neon PostgreSQL (serverless) · SQLAlchemy 2.x (async ORM) · Alembic (migrations)  
> **Currency:** Indian Rupee (INR ₹) stored as `BIGINT` paise (1 INR = 100 paise)  
> **Primary Keys:** UUID v4 everywhere — no serial integers

---

## Table of Contents

1. [Design Decisions](#1-design-decisions)
2. [Neon Configuration](#2-neon-configuration)
3. [Entity-Relationship Overview](#3-entity-relationship-overview)
4. [Table Definitions](#4-table-definitions)
   - 4.1 [users](#41-users)
   - 4.2 [user_sessions](#42-user_sessions)
   - 4.3 [accounts](#43-accounts)
   - 4.4 [categories](#44-categories)
   - 4.5 [transactions](#45-transactions)
   - 4.6 [budget_periods](#46-budget_periods)
   - 4.7 [budgets](#47-budgets)
   - 4.8 [savings_goals](#48-savings_goals)
   - 4.9 [savings_contributions](#49-savings_contributions)
   - 4.10 [borrowed_lent](#410-borrowed_lent)
   - 4.11 [receipts](#411-receipts)
   - 4.12 [sync_queue](#412-sync_queue)
   - 4.13 [audit_logs](#413-audit_logs)
5. [Enum Types](#5-enum-types)
6. [Indexing Strategy](#6-indexing-strategy)
7. [Soft Deletes Pattern](#7-soft-deletes-pattern)
8. [Alembic Migration Strategy](#8-alembic-migration-strategy)
9. [SQLAlchemy ORM Models](#9-sqlalchemy-orm-models)
10. [Connection Pooling with pgBouncer](#10-connection-pooling-with-pgbouncer)
11. [Row-Level Security](#11-row-level-security)
12. [Seed Data & Defaults](#12-seed-data--defaults)

---

## 1. Design Decisions

### 1.1 UUID vs Serial IDs

All tables use `UUID` (v4) as primary keys. Rationale:

| Factor | UUID | Serial / BIGSERIAL |
|--------|------|--------------------|
| Offline generation | ✅ Client can generate before sync | ❌ Requires round-trip to DB |
| Merge safety | ✅ No collision across devices | ❌ Conflicts during import |
| URL exposure | ✅ Opaque, non-enumerable | ❌ Leaks row count |
| Performance | ⚠️ Slight index bloat (16 bytes) | ✅ Smaller (8 bytes) |
| Distributed inserts | ✅ No lock contention | ❌ Sequence bottleneck |

**Winner: UUID** — the offline-first PWA design requires client-side ID generation before the network sync. The minor storage overhead is acceptable on Neon's free tier.

```sql
-- PostgreSQL native UUID generation
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
-- gen_random_uuid() used as DEFAULT in every table
```

### 1.2 Monetary Values

All amounts stored as `BIGINT` representing **paise** (smallest INR unit):

```
₹1,500.75  →  stored as  150075  (BIGINT)
```

This avoids floating-point rounding errors entirely. Display layer divides by 100.

### 1.3 Soft Deletes

Every user-facing table has a `deleted_at TIMESTAMPTZ` column. Records are never hard-deleted; instead `deleted_at` is set to the current timestamp. All application queries filter `WHERE deleted_at IS NULL`. See [Section 7](#7-soft-deletes-pattern) for the full pattern.

### 1.4 Timestamps

All timestamps use `TIMESTAMPTZ` (timestamp with time zone) stored in UTC. The application layer converts to `Asia/Kolkata` (IST, UTC+5:30) for display.

### 1.5 Naming Conventions

| Convention | Example |
|-----------|---------|
| Table names | `snake_case`, plural | `transactions` |
| Column names | `snake_case` | `created_at` |
| Index names | `idx_{table}_{columns}` | `idx_transactions_user_date` |
| FK names | `fk_{table}_{ref_table}` | `fk_transactions_accounts` |
| Check names | `ck_{table}_{constraint}` | `ck_transactions_amount_positive` |

---

## 2. Neon Configuration

### 2.1 Connection Strings

Neon provides two endpoints per branch:

```bash
# Direct connection (use for migrations, long-running scripts)
DATABASE_URL=postgresql+asyncpg://user:password@ep-xxx.ap-southeast-1.aws.neon.tech/fintrack?sslmode=require

# Pooled connection via pgBouncer (use for application queries)
DATABASE_POOL_URL=postgresql+asyncpg://user:password@ep-xxx-pooler.ap-southeast-1.aws.neon.tech/fintrack?sslmode=require
```

> **Important:** Alembic migrations MUST use the **direct** (non-pooled) connection. pgBouncer does not support DDL statements reliably in transaction mode.

### 2.2 Environment Variables

```bash
# .env.local  (never commit — add to .gitignore)
NEON_DATABASE_URL=postgresql+asyncpg://...@ep-xxx.aws.neon.tech/fintrack?sslmode=require
NEON_DATABASE_POOL_URL=postgresql+asyncpg://...@ep-xxx-pooler.aws.neon.tech/fintrack?sslmode=require

# Alembic uses synchronous driver for migrations
ALEMBIC_DATABASE_URL=postgresql+psycopg2://...@ep-xxx.aws.neon.tech/fintrack?sslmode=require
```

### 2.3 Neon Branches

| Branch | Purpose | Reset Policy |
|--------|---------|-------------|
| `main` | Production database | Never reset |
| `dev` | Development (branched from main) | Weekly reset from main |
| `preview/pr-{n}` | Per-PR ephemeral branch | Auto-deleted on PR close |
| `test` | Automated test runs | Reset before each CI run |

```bash
# Create a dev branch (Neon CLI)
neonctl branches create --name dev --parent main --project-id <proj-id>

# Create per-PR branch
neonctl branches create --name preview/pr-42 --parent main
```

### 2.4 SSL Configuration

```python
# backend/app/db/engine.py
from sqlalchemy.ext.asyncio import create_async_engine
import ssl

ssl_context = ssl.create_default_context()
ssl_context.check_hostname = False
ssl_context.verify_mode = ssl.CERT_NONE  # Neon uses valid certs; set True in prod

engine = create_async_engine(
    settings.DATABASE_POOL_URL,
    pool_size=5,           # pgBouncer handles real pooling
    max_overflow=0,
    pool_pre_ping=True,    # Detect stale Neon connections after scale-to-zero
    pool_recycle=300,      # Recycle connections every 5 minutes
    connect_args={
        "ssl": ssl_context,
        "server_settings": {
            "application_name": "fintrack-api",
            "timezone": "UTC",
        }
    },
)
```

---

## 3. Entity-Relationship Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         FinTrack ERD (high-level)                       │
└─────────────────────────────────────────────────────────────────────────┘

  users
  ┌─────────────────────┐
  │ id (PK, UUID)       │◄──────────────────────────────────────────┐
  │ email               │                                           │
  │ display_name        │                                           │
  └──────────┬──────────┘                                           │
             │ 1                                                     │
             │                                                       │
    ┌────────┴───────────────────────────────────────────────┐      │
    │                                                        │      │
    ▼ N                   ▼ N              ▼ N               ▼ N    │
  user_sessions         accounts        categories         audit_logs
  ┌────────────┐        ┌────────────┐  ┌────────────┐
  │ id         │        │ id (PK)    │  │ id (PK)    │
  │ user_id FK │        │ user_id FK │  │ user_id FK │
  │ token_hash │        │ type       │  │ name       │
  │ expires_at │        │ balance    │  │ type       │
  └────────────┘        └─────┬──────┘  └─────┬──────┘
                              │ 1             │ 1
                              │               │
                              ▼ N             ▼ N
                           transactions (unified income/expense)
                           ┌──────────────────────────────────────┐
                           │ id (PK, UUID)                        │
                           │ user_id      FK → users              │
                           │ account_id   FK → accounts           │
                           │ category_id  FK → categories         │
                           │ type         ENUM(income, expense)   │
                           │ amount       BIGINT (paise)          │
                           │ date         DATE                    │
                           └──────────────────┬───────────────────┘
                                              │ 1
                                              ▼ N
                                           receipts
                                           ┌────────────┐
                                           │ id (PK)    │
                                           │ tx_id FK   │
                                           │ blob_url   │
                                           └────────────┘

  budget_periods ──1──► budgets ──N──► (tracks vs categories)
  ┌─────────────┐       ┌────────────────────────────────────┐
  │ id (PK)     │       │ id (PK)                            │
  │ user_id FK  │       │ user_id FK                         │
  │ month       │       │ period_id FK → budget_periods      │
  │ year        │       │ category_id FK → categories        │
  └─────────────┘       │ amount_limit BIGINT                │
                        └────────────────────────────────────┘

  savings_goals ──1──► savings_contributions
  ┌─────────────────┐  ┌────────────────────────────────────┐
  │ id (PK)         │  │ id (PK)                            │
  │ user_id FK      │  │ goal_id FK → savings_goals         │
  │ target_amount   │  │ amount BIGINT                      │
  │ current_amount  │  │ contributed_at                     │
  └─────────────────┘  └────────────────────────────────────┘

  borrowed_lent
  ┌─────────────────────────────────┐
  │ id (PK)                         │
  │ user_id FK → users              │
  │ type ENUM(borrowed, lent)       │
  │ party_name                      │
  │ amount BIGINT                   │
  │ settled_at TIMESTAMPTZ          │
  └─────────────────────────────────┘

  sync_queue
  ┌──────────────────────────────────────┐
  │ id (PK)                              │
  │ user_id FK → users                   │
  │ entity_type (table name)             │
  │ entity_id (UUID of affected row)     │
  │ operation ENUM(insert,update,delete) │
  │ payload JSONB                        │
  │ synced_at TIMESTAMPTZ                │
  └──────────────────────────────────────┘
```

---

## 4. Table Definitions

---

### 4.1 `users`

The root entity. Every other table references this via `user_id`.

#### Relationship Diagram

```
users (1) ──────────────────────────────────────────── (N) user_sessions
     (1) ──────────────────────────────────────────── (N) accounts
     (1) ──────────────────────────────────────────── (N) categories
     (1) ──────────────────────────────────────────── (N) transactions
     (1) ──────────────────────────────────────────── (N) budget_periods
     (1) ──────────────────────────────────────────── (N) savings_goals
     (1) ──────────────────────────────────────────── (N) borrowed_lent
     (1) ──────────────────────────────────────────── (N) audit_logs
```

#### CREATE TABLE

```sql
CREATE TABLE users (
    id                  UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    email               TEXT            NOT NULL,
    email_verified      BOOLEAN         NOT NULL DEFAULT FALSE,
    password_hash       TEXT            NOT NULL,                 -- Argon2id hash
    display_name        TEXT            NOT NULL,
    avatar_url          TEXT,                                     -- Vercel Blob URL
    phone               TEXT,                                     -- optional E.164 format
    timezone            TEXT            NOT NULL DEFAULT 'Asia/Kolkata',
    currency            CHAR(3)         NOT NULL DEFAULT 'INR',
    locale              TEXT            NOT NULL DEFAULT 'en-IN',
    failed_login_count  SMALLINT        NOT NULL DEFAULT 0,
    locked_until        TIMESTAMPTZ,                              -- account lockout
    last_login_at       TIMESTAMPTZ,
    created_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,                              -- soft delete

    CONSTRAINT uq_users_email  UNIQUE (email),
    CONSTRAINT ck_users_email  CHECK  (email ~* '^[^@]+@[^@]+\.[^@]+$'),
    CONSTRAINT ck_users_currency CHECK (currency IN ('INR')),    -- extend later
    CONSTRAINT ck_users_failed_login CHECK (failed_login_count >= 0)
);

-- Partial unique index: enforce unique email only on non-deleted rows
CREATE UNIQUE INDEX uq_users_email_active ON users (email)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_users_deleted_at ON users (deleted_at)
    WHERE deleted_at IS NOT NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key, UUID v4 auto-generated |
| `email` | TEXT | NOT NULL | Unique login email address |
| `email_verified` | BOOLEAN | NOT NULL | Whether email OTP was confirmed |
| `password_hash` | TEXT | NOT NULL | Argon2id hash; never stored plaintext |
| `display_name` | TEXT | NOT NULL | User's chosen display name |
| `avatar_url` | TEXT | NULL | Vercel Blob URL for profile picture |
| `phone` | TEXT | NULL | Optional E.164 formatted phone |
| `timezone` | TEXT | NOT NULL | IANA timezone, default `Asia/Kolkata` |
| `currency` | CHAR(3) | NOT NULL | ISO 4217 code, currently only `INR` |
| `locale` | TEXT | NOT NULL | BCP-47 locale for formatting |
| `failed_login_count` | SMALLINT | NOT NULL | Count of consecutive failed logins |
| `locked_until` | TIMESTAMPTZ | NULL | Lockout expiry; NULL means not locked |
| `last_login_at` | TIMESTAMPTZ | NULL | Timestamp of last successful login |
| `created_at` | TIMESTAMPTZ | NOT NULL | Row creation timestamp (UTC) |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last modification timestamp (UTC) |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker; NULL = active |

---

### 4.2 `user_sessions`

Stores refresh tokens for JWT-based authentication (httpOnly cookie).

#### Relationship Diagram

```
users (1) ──────────────────── (N) user_sessions
```

#### CREATE TABLE

```sql
CREATE TABLE user_sessions (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL,
    token_hash      TEXT        NOT NULL,   -- SHA-256 of the actual refresh token
    device_name     TEXT,                   -- "iPhone 14", "Chrome on Windows"
    device_type     TEXT,                   -- "mobile" | "desktop" | "tablet"
    ip_address      INET,                   -- last seen IP
    user_agent      TEXT,                   -- last seen User-Agent
    issued_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at      TIMESTAMPTZ NOT NULL,   -- 30 days after issued_at
    revoked_at      TIMESTAMPTZ,            -- NULL = active session
    last_used_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_sessions_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT uq_sessions_token UNIQUE (token_hash),
    CONSTRAINT ck_sessions_expiry CHECK (expires_at > issued_at)
);

CREATE INDEX idx_sessions_user_id    ON user_sessions (user_id);
CREATE INDEX idx_sessions_token_hash ON user_sessions (token_hash);
CREATE INDEX idx_sessions_expires_at ON user_sessions (expires_at)
    WHERE revoked_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` (CASCADE delete) |
| `token_hash` | TEXT | NOT NULL | SHA-256 of the refresh token string |
| `device_name` | TEXT | NULL | Human-readable device description |
| `device_type` | TEXT | NULL | `mobile`, `desktop`, or `tablet` |
| `ip_address` | INET | NULL | IPv4/IPv6 address of last use |
| `user_agent` | TEXT | NULL | Browser/app User-Agent string |
| `issued_at` | TIMESTAMPTZ | NOT NULL | When the session was created |
| `expires_at` | TIMESTAMPTZ | NOT NULL | When the refresh token expires |
| `revoked_at` | TIMESTAMPTZ | NULL | When session was explicitly revoked |
| `last_used_at` | TIMESTAMPTZ | NOT NULL | Sliding window last activity |

---

### 4.3 `accounts`

Financial accounts owned by a user: bank accounts, cash wallets, digital wallets, credit cards.

#### Relationship Diagram

```
users (1) ──────────────────── (N) accounts (1) ──── (N) transactions
                                              (1) ──── (N) borrowed_lent
```

#### CREATE TABLE

```sql
CREATE TYPE account_type AS ENUM (
    'bank',
    'cash',
    'wallet',          -- UPI wallets: Paytm, PhonePe, etc.
    'credit_card'
);

CREATE TABLE accounts (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID            NOT NULL,
    name            TEXT            NOT NULL,          -- "HDFC Savings", "Cash Wallet"
    type            account_type    NOT NULL,
    balance_paise   BIGINT          NOT NULL DEFAULT 0, -- current balance in paise
    color           CHAR(7)         NOT NULL DEFAULT '#6366F1', -- hex color for UI
    icon            TEXT            NOT NULL DEFAULT 'wallet',  -- lucide icon name
    is_default      BOOLEAN         NOT NULL DEFAULT FALSE,
    -- Bank-specific fields
    bank_name       TEXT,           -- "HDFC Bank", "SBI"
    account_number  TEXT,           -- last 4 digits only (masked)
    ifsc_code       TEXT,           -- branch IFSC
    -- Credit card-specific fields
    credit_limit_paise  BIGINT,     -- NULL for non-credit-card
    billing_day         SMALLINT,   -- day of month billing cycle ends (1-31)
    due_day             SMALLINT,   -- payment due day each month
    -- Metadata
    notes           TEXT,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT fk_accounts_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_accounts_color CHECK (color ~* '^#[0-9A-Fa-f]{6}$'),
    CONSTRAINT ck_accounts_billing_day CHECK (billing_day BETWEEN 1 AND 31),
    CONSTRAINT ck_accounts_due_day     CHECK (due_day     BETWEEN 1 AND 31),
    CONSTRAINT ck_accounts_credit_limit CHECK (
        credit_limit_paise IS NULL OR credit_limit_paise > 0
    )
);

CREATE INDEX idx_accounts_user_id  ON accounts (user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_accounts_type     ON accounts (user_id, type) WHERE deleted_at IS NULL;
-- Only one default account per user
CREATE UNIQUE INDEX uq_accounts_default ON accounts (user_id)
    WHERE is_default = TRUE AND deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `name` | TEXT | NOT NULL | Display name e.g. "HDFC Savings" |
| `type` | account_type | NOT NULL | `bank`, `cash`, `wallet`, `credit_card` |
| `balance_paise` | BIGINT | NOT NULL | Current balance in paise (may be negative for credit) |
| `color` | CHAR(7) | NOT NULL | Hex color string for UI cards |
| `icon` | TEXT | NOT NULL | Lucide icon name string |
| `is_default` | BOOLEAN | NOT NULL | Whether this is the default account |
| `bank_name` | TEXT | NULL | Bank name (bank/credit_card only) |
| `account_number` | TEXT | NULL | Last 4 digits for display (masked) |
| `ifsc_code` | TEXT | NULL | IFSC branch code |
| `credit_limit_paise` | BIGINT | NULL | Credit limit in paise (credit_card only) |
| `billing_day` | SMALLINT | NULL | Day of month billing cycle closes |
| `due_day` | SMALLINT | NULL | Payment due day each month |
| `notes` | TEXT | NULL | Free-form user notes |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.4 `categories`

Hierarchical transaction categories with system defaults and user-defined custom categories.

#### Relationship Diagram

```
categories (1) ──── (N) categories (self-referential parent)
users      (1) ──── (N) categories
categories (1) ──── (N) transactions
categories (1) ──── (N) budgets
```

#### CREATE TABLE

```sql
CREATE TYPE category_kind AS ENUM ('income', 'expense', 'both');

CREATE TABLE categories (
    id          UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID,                           -- NULL = system/default category
    parent_id   UUID,                           -- NULL = top-level category
    name        TEXT            NOT NULL,
    kind        category_kind   NOT NULL DEFAULT 'expense',
    color       CHAR(7)         NOT NULL DEFAULT '#8B5CF6',
    icon        TEXT            NOT NULL DEFAULT 'tag',
    is_system   BOOLEAN         NOT NULL DEFAULT FALSE,  -- system categories can't be deleted
    sort_order  SMALLINT        NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,

    CONSTRAINT fk_categories_user   FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_categories_parent FOREIGN KEY (parent_id)
        REFERENCES categories (id) ON DELETE SET NULL,
    CONSTRAINT ck_categories_color  CHECK (color ~* '^#[0-9A-Fa-f]{6}$'),
    -- System categories must have no user_id
    CONSTRAINT ck_categories_system CHECK (
        (is_system = TRUE  AND user_id IS NULL) OR
        (is_system = FALSE)
    )
);

CREATE INDEX idx_categories_user_id  ON categories (user_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_categories_parent   ON categories (parent_id);
CREATE INDEX idx_categories_kind     ON categories (kind)     WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX uq_categories_name_user ON categories (user_id, LOWER(name))
    WHERE deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NULL | FK → `users.id`; NULL for system categories |
| `parent_id` | UUID | NULL | FK → `categories.id`; NULL = top-level |
| `name` | TEXT | NOT NULL | Category name e.g. "Food & Dining" |
| `kind` | category_kind | NOT NULL | `income`, `expense`, or `both` |
| `color` | CHAR(7) | NOT NULL | Hex color for UI badge |
| `icon` | TEXT | NOT NULL | Lucide icon name |
| `is_system` | BOOLEAN | NOT NULL | System categories can't be deleted |
| `sort_order` | SMALLINT | NOT NULL | Display order within parent |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete (user categories only) |

---

### 4.5 `transactions`

The core table. Unified income and expense records differentiated by `type` enum.

#### Relationship Diagram

```
users       (1) ──── (N) transactions
accounts    (1) ──── (N) transactions
categories  (1) ──── (N) transactions
transactions(1) ──── (N) receipts
transactions(1) ──── (1) borrowed_lent  [optional linkage]
```

#### CREATE TABLE

```sql
CREATE TYPE transaction_type   AS ENUM ('income', 'expense', 'transfer');
CREATE TYPE transaction_status AS ENUM ('completed', 'pending', 'cancelled', 'recurring');

CREATE TABLE transactions (
    id                  UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID                NOT NULL,
    account_id          UUID                NOT NULL,
    category_id         UUID,                               -- nullable: uncategorized
    type                transaction_type    NOT NULL,
    status              transaction_status  NOT NULL DEFAULT 'completed',
    amount_paise        BIGINT              NOT NULL,       -- always positive
    description         TEXT,                               -- merchant / note
    notes               TEXT,                               -- longer user notes
    date                DATE                NOT NULL,       -- transaction date (IST)
    time                TIME,                               -- optional time of day
    -- Transfer-specific: when type = 'transfer'
    to_account_id       UUID,                               -- destination account
    -- Recurring transaction template
    is_recurring        BOOLEAN             NOT NULL DEFAULT FALSE,
    recurring_rule      JSONB,              -- {frequency, interval, end_date, ...}
    parent_tx_id        UUID,              -- FK to recurring template transaction
    -- Geo-tagging
    merchant_name       TEXT,
    latitude            NUMERIC(9, 6),
    longitude           NUMERIC(9, 6),
    -- Import tracking
    imported_from       TEXT,              -- 'csv_import', 'manual', 'ocr'
    external_ref_id     TEXT,             -- bank statement reference number
    -- Soft delete
    created_at          TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT fk_transactions_user        FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_transactions_account     FOREIGN KEY (account_id)
        REFERENCES accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_transactions_category    FOREIGN KEY (category_id)
        REFERENCES categories (id) ON DELETE SET NULL,
    CONSTRAINT fk_transactions_to_account  FOREIGN KEY (to_account_id)
        REFERENCES accounts (id) ON DELETE RESTRICT,
    CONSTRAINT fk_transactions_parent      FOREIGN KEY (parent_tx_id)
        REFERENCES transactions (id) ON DELETE SET NULL,
    CONSTRAINT ck_transactions_amount      CHECK (amount_paise > 0),
    CONSTRAINT ck_transactions_transfer    CHECK (
        (type = 'transfer' AND to_account_id IS NOT NULL) OR
        (type != 'transfer' AND to_account_id IS NULL)
    ),
    CONSTRAINT ck_transactions_location    CHECK (
        (latitude IS NULL AND longitude IS NULL) OR
        (latitude IS NOT NULL AND longitude IS NOT NULL)
    ),
    CONSTRAINT ck_transactions_lat_range   CHECK (latitude  BETWEEN -90  AND 90),
    CONSTRAINT ck_transactions_lng_range   CHECK (longitude BETWEEN -180 AND 180)
);

-- Primary access pattern: user's transactions by date descending
CREATE INDEX idx_transactions_user_date
    ON transactions (user_id, date DESC)
    WHERE deleted_at IS NULL;

-- Filter by account
CREATE INDEX idx_transactions_account
    ON transactions (account_id, date DESC)
    WHERE deleted_at IS NULL;

-- Filter by category (budgets, reports)
CREATE INDEX idx_transactions_category
    ON transactions (category_id, date DESC)
    WHERE deleted_at IS NULL AND category_id IS NOT NULL;

-- Filter by type
CREATE INDEX idx_transactions_user_type_date
    ON transactions (user_id, type, date DESC)
    WHERE deleted_at IS NULL;

-- Search by description / merchant
CREATE INDEX idx_transactions_description_trgm
    ON transactions USING GIN (description gin_trgm_ops)
    WHERE deleted_at IS NULL;

-- Recurring template lookup
CREATE INDEX idx_transactions_recurring
    ON transactions (user_id, is_recurring)
    WHERE is_recurring = TRUE AND deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `account_id` | UUID | NOT NULL | FK → `accounts.id` (source account) |
| `category_id` | UUID | NULL | FK → `categories.id`; NULL = uncategorized |
| `type` | transaction_type | NOT NULL | `income`, `expense`, or `transfer` |
| `status` | transaction_status | NOT NULL | `completed`, `pending`, `cancelled`, `recurring` |
| `amount_paise` | BIGINT | NOT NULL | Transaction amount in paise, always positive |
| `description` | TEXT | NULL | Merchant name or short description |
| `notes` | TEXT | NULL | Longer user notes |
| `date` | DATE | NOT NULL | Transaction date (IST date) |
| `time` | TIME | NULL | Exact time if known |
| `to_account_id` | UUID | NULL | FK → `accounts.id` for transfers only |
| `is_recurring` | BOOLEAN | NOT NULL | Whether this is a recurring template |
| `recurring_rule` | JSONB | NULL | iCal-style recurrence rule JSON |
| `parent_tx_id` | UUID | NULL | FK → `transactions.id` for generated recurrences |
| `merchant_name` | TEXT | NULL | Normalized merchant name |
| `latitude` | NUMERIC(9,6) | NULL | GPS latitude at time of transaction |
| `longitude` | NUMERIC(9,6) | NULL | GPS longitude at time of transaction |
| `imported_from` | TEXT | NULL | Source: `csv_import`, `manual`, `ocr` |
| `external_ref_id` | TEXT | NULL | Bank statement reference ID |
| `created_at` | TIMESTAMPTZ | NOT NULL | Row creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.6 `budget_periods`

Defines a budget planning period (typically monthly). Periods are anchored to a user, month, and year.

#### Relationship Diagram

```
users          (1) ──── (N) budget_periods (1) ──── (N) budgets
```

#### CREATE TABLE

```sql
CREATE TABLE budget_periods (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id     UUID        NOT NULL,
    month       SMALLINT    NOT NULL,   -- 1-12
    year        SMALLINT    NOT NULL,   -- e.g. 2025
    start_date  DATE        NOT NULL,   -- first day of month
    end_date    DATE        NOT NULL,   -- last day of month
    notes       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at  TIMESTAMPTZ,

    CONSTRAINT fk_budget_periods_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_budget_periods_month CHECK (month BETWEEN 1 AND 12),
    CONSTRAINT ck_budget_periods_year  CHECK (year  BETWEEN 2000 AND 2100),
    CONSTRAINT ck_budget_periods_dates CHECK (start_date <= end_date)
);

CREATE UNIQUE INDEX uq_budget_periods_user_month_year
    ON budget_periods (user_id, month, year)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_budget_periods_user ON budget_periods (user_id, year DESC, month DESC)
    WHERE deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `month` | SMALLINT | NOT NULL | Calendar month (1–12) |
| `year` | SMALLINT | NOT NULL | Calendar year (2000–2100) |
| `start_date` | DATE | NOT NULL | First day of this budget period |
| `end_date` | DATE | NOT NULL | Last day of this budget period |
| `notes` | TEXT | NULL | Free-form notes for the period |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.7 `budgets`

Per-category spending limits within a budget period.

#### Relationship Diagram

```
budget_periods (1) ──── (N) budgets
categories     (1) ──── (N) budgets
users          (1) ──── (N) budgets
```

#### CREATE TABLE

```sql
CREATE TABLE budgets (
    id              UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID        NOT NULL,
    period_id       UUID        NOT NULL,
    category_id     UUID        NOT NULL,
    amount_limit_paise  BIGINT  NOT NULL,   -- budget ceiling in paise
    -- Computed/cached spend (updated by trigger or application)
    spent_paise     BIGINT      NOT NULL DEFAULT 0,
    alert_threshold NUMERIC(5,2) NOT NULL DEFAULT 80.00,  -- alert at 80%
    alert_sent      BOOLEAN     NOT NULL DEFAULT FALSE,
    notes           TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT fk_budgets_user     FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_budgets_period   FOREIGN KEY (period_id)
        REFERENCES budget_periods (id) ON DELETE CASCADE,
    CONSTRAINT fk_budgets_category FOREIGN KEY (category_id)
        REFERENCES categories (id) ON DELETE RESTRICT,
    CONSTRAINT ck_budgets_limit    CHECK (amount_limit_paise > 0),
    CONSTRAINT ck_budgets_spent    CHECK (spent_paise >= 0),
    CONSTRAINT ck_budgets_threshold CHECK (alert_threshold BETWEEN 0 AND 100)
);

CREATE UNIQUE INDEX uq_budgets_period_category
    ON budgets (period_id, category_id)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_budgets_user_period
    ON budgets (user_id, period_id)
    WHERE deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `period_id` | UUID | NOT NULL | FK → `budget_periods.id` |
| `category_id` | UUID | NOT NULL | FK → `categories.id` |
| `amount_limit_paise` | BIGINT | NOT NULL | Spending limit for this category in paise |
| `spent_paise` | BIGINT | NOT NULL | Cached cumulative spend in paise |
| `alert_threshold` | NUMERIC(5,2) | NOT NULL | Percentage (0–100) to trigger alert |
| `alert_sent` | BOOLEAN | NOT NULL | Whether threshold alert was already sent |
| `notes` | TEXT | NULL | Optional notes |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.8 `savings_goals`

User-defined savings targets (e.g., "Emergency Fund ₹1,00,000" or "Goa Trip ₹25,000").

#### Relationship Diagram

```
users         (1) ──── (N) savings_goals (1) ──── (N) savings_contributions
accounts      (1) ──── (N) savings_goals  [optional linked account]
```

#### CREATE TABLE

```sql
CREATE TYPE savings_goal_status AS ENUM ('active', 'paused', 'completed', 'cancelled');

CREATE TABLE savings_goals (
    id                  UUID                PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID                NOT NULL,
    account_id          UUID,               -- optional: linked savings account
    name                TEXT                NOT NULL,       -- "Emergency Fund"
    description         TEXT,
    target_amount_paise BIGINT              NOT NULL,
    current_amount_paise BIGINT             NOT NULL DEFAULT 0,
    status              savings_goal_status NOT NULL DEFAULT 'active',
    target_date         DATE,               -- optional deadline
    color               CHAR(7)             NOT NULL DEFAULT '#10B981',
    icon                TEXT                NOT NULL DEFAULT 'piggy-bank',
    created_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT fk_savings_goals_user    FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_savings_goals_account FOREIGN KEY (account_id)
        REFERENCES accounts (id) ON DELETE SET NULL,
    CONSTRAINT ck_savings_goals_target  CHECK (target_amount_paise > 0),
    CONSTRAINT ck_savings_goals_current CHECK (current_amount_paise >= 0),
    CONSTRAINT ck_savings_goals_color   CHECK (color ~* '^#[0-9A-Fa-f]{6}$')
);

CREATE INDEX idx_savings_goals_user ON savings_goals (user_id, status)
    WHERE deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `account_id` | UUID | NULL | FK → `accounts.id` (optional linked account) |
| `name` | TEXT | NOT NULL | Goal name e.g. "Emergency Fund" |
| `description` | TEXT | NULL | Longer description |
| `target_amount_paise` | BIGINT | NOT NULL | Target amount in paise |
| `current_amount_paise` | BIGINT | NOT NULL | Current saved amount in paise |
| `status` | savings_goal_status | NOT NULL | `active`, `paused`, `completed`, `cancelled` |
| `target_date` | DATE | NULL | Optional deadline date |
| `color` | CHAR(7) | NOT NULL | Hex color for UI |
| `icon` | TEXT | NOT NULL | Lucide icon name |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.9 `savings_contributions`

Individual deposits/withdrawals toward a savings goal.

#### Relationship Diagram

```
savings_goals (1) ──── (N) savings_contributions
users         (1) ──── (N) savings_contributions
```

#### CREATE TABLE

```sql
CREATE TYPE contribution_direction AS ENUM ('deposit', 'withdrawal');

CREATE TABLE savings_contributions (
    id              UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    goal_id         UUID                    NOT NULL,
    user_id         UUID                    NOT NULL,
    direction       contribution_direction  NOT NULL DEFAULT 'deposit',
    amount_paise    BIGINT                  NOT NULL,
    notes           TEXT,
    contributed_at  TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    created_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT fk_contributions_goal FOREIGN KEY (goal_id)
        REFERENCES savings_goals (id) ON DELETE CASCADE,
    CONSTRAINT fk_contributions_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_contributions_amount CHECK (amount_paise > 0)
);

CREATE INDEX idx_contributions_goal   ON savings_contributions (goal_id, contributed_at DESC)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_contributions_user   ON savings_contributions (user_id, contributed_at DESC)
    WHERE deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `goal_id` | UUID | NOT NULL | FK → `savings_goals.id` |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `direction` | contribution_direction | NOT NULL | `deposit` or `withdrawal` |
| `amount_paise` | BIGINT | NOT NULL | Amount in paise (always positive) |
| `notes` | TEXT | NULL | Optional contribution note |
| `contributed_at` | TIMESTAMPTZ | NOT NULL | When the contribution was made |
| `created_at` | TIMESTAMPTZ | NOT NULL | Row creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.10 `borrowed_lent`

Tracks money borrowed from others or lent to others. Supports partial settlements.

#### Relationship Diagram

```
users    (1) ──── (N) borrowed_lent
accounts (1) ──── (N) borrowed_lent  [account the money came from / went to]
```

#### CREATE TABLE

```sql
CREATE TYPE borrowed_lent_type   AS ENUM ('borrowed', 'lent');
CREATE TYPE borrowed_lent_status AS ENUM ('active', 'partially_settled', 'settled', 'forgiven');

CREATE TABLE borrowed_lent (
    id                  UUID                    PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID                    NOT NULL,
    account_id          UUID,                   -- account involved in the transaction
    type                borrowed_lent_type      NOT NULL,
    party_name          TEXT                    NOT NULL,  -- "Rahul Sharma"
    party_phone         TEXT,                              -- optional contact
    party_upi           TEXT,                              -- optional UPI ID
    amount_paise        BIGINT                  NOT NULL,  -- original amount
    settled_paise       BIGINT                  NOT NULL DEFAULT 0,  -- amount settled so far
    status              borrowed_lent_status    NOT NULL DEFAULT 'active',
    description         TEXT,                              -- reason for borrowing/lending
    due_date            DATE,                              -- optional repayment date
    settled_at          TIMESTAMPTZ,                       -- when fully settled
    reminder_enabled    BOOLEAN                 NOT NULL DEFAULT TRUE,
    next_reminder_at    TIMESTAMPTZ,
    notes               TEXT,
    created_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ             NOT NULL DEFAULT NOW(),
    deleted_at          TIMESTAMPTZ,

    CONSTRAINT fk_borrowed_lent_user    FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_borrowed_lent_account FOREIGN KEY (account_id)
        REFERENCES accounts (id) ON DELETE SET NULL,
    CONSTRAINT ck_borrowed_lent_amount  CHECK (amount_paise > 0),
    CONSTRAINT ck_borrowed_lent_settled CHECK (settled_paise >= 0),
    CONSTRAINT ck_borrowed_lent_settled_lte CHECK (settled_paise <= amount_paise),
    CONSTRAINT ck_borrowed_lent_settled_at CHECK (
        (status = 'settled' AND settled_at IS NOT NULL) OR
        (status != 'settled')
    )
);

CREATE INDEX idx_borrowed_lent_user_status
    ON borrowed_lent (user_id, status, type)
    WHERE deleted_at IS NULL;

CREATE INDEX idx_borrowed_lent_due_date
    ON borrowed_lent (user_id, due_date)
    WHERE due_date IS NOT NULL AND status = 'active' AND deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `account_id` | UUID | NULL | FK → `accounts.id` (source/dest account) |
| `type` | borrowed_lent_type | NOT NULL | `borrowed` = you owe; `lent` = they owe you |
| `party_name` | TEXT | NOT NULL | Name of the other party |
| `party_phone` | TEXT | NULL | Optional phone for contact |
| `party_upi` | TEXT | NULL | Optional UPI ID for payment |
| `amount_paise` | BIGINT | NOT NULL | Original transaction amount in paise |
| `settled_paise` | BIGINT | NOT NULL | Amount settled so far in paise |
| `status` | borrowed_lent_status | NOT NULL | `active`, `partially_settled`, `settled`, `forgiven` |
| `description` | TEXT | NULL | Reason for the borrowing/lending |
| `due_date` | DATE | NULL | Expected repayment date |
| `settled_at` | TIMESTAMPTZ | NULL | Timestamp of full settlement |
| `reminder_enabled` | BOOLEAN | NOT NULL | Whether to send due date reminders |
| `next_reminder_at` | TIMESTAMPTZ | NULL | Scheduled next reminder timestamp |
| `notes` | TEXT | NULL | Additional notes |
| `created_at` | TIMESTAMPTZ | NOT NULL | Creation timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.11 `receipts`

Receipt images attached to transactions, stored as Vercel Blob private URLs.

#### Relationship Diagram

```
transactions (1) ──── (N) receipts
users        (1) ──── (N) receipts
```

#### CREATE TABLE

```sql
CREATE TYPE receipt_source AS ENUM ('camera', 'gallery', 'ocr_scan', 'email_import');

CREATE TABLE receipts (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID            NOT NULL,
    transaction_id  UUID            NOT NULL,
    blob_url        TEXT            NOT NULL,    -- Vercel Blob private URL
    blob_pathname   TEXT            NOT NULL,    -- Vercel Blob pathname key
    file_name       TEXT            NOT NULL,    -- original file name
    mime_type       TEXT            NOT NULL,    -- image/jpeg, image/png, application/pdf
    file_size_bytes BIGINT          NOT NULL,
    source          receipt_source  NOT NULL DEFAULT 'gallery',
    -- OCR extracted data
    ocr_text        TEXT,                        -- raw OCR output
    ocr_amount_paise BIGINT,                     -- OCR-detected amount
    ocr_date        DATE,                        -- OCR-detected date
    ocr_merchant    TEXT,                        -- OCR-detected merchant
    ocr_processed   BOOLEAN         NOT NULL DEFAULT FALSE,
    -- Metadata
    sort_order      SMALLINT        NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
    deleted_at      TIMESTAMPTZ,

    CONSTRAINT fk_receipts_user        FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT fk_receipts_transaction FOREIGN KEY (transaction_id)
        REFERENCES transactions (id) ON DELETE CASCADE,
    CONSTRAINT ck_receipts_mime CHECK (
        mime_type IN ('image/jpeg', 'image/png', 'image/webp',
                      'image/heic', 'application/pdf')
    ),
    CONSTRAINT ck_receipts_size CHECK (file_size_bytes > 0),
    CONSTRAINT ck_receipts_ocr_amount CHECK (
        ocr_amount_paise IS NULL OR ocr_amount_paise > 0
    )
);

CREATE INDEX idx_receipts_transaction ON receipts (transaction_id)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_receipts_user ON receipts (user_id, created_at DESC)
    WHERE deleted_at IS NULL;
CREATE INDEX idx_receipts_ocr_pending ON receipts (created_at)
    WHERE ocr_processed = FALSE AND deleted_at IS NULL;
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `transaction_id` | UUID | NOT NULL | FK → `transactions.id` (CASCADE delete) |
| `blob_url` | TEXT | NOT NULL | Vercel Blob private download URL |
| `blob_pathname` | TEXT | NOT NULL | Vercel Blob pathname for deletion |
| `file_name` | TEXT | NOT NULL | Original filename |
| `mime_type` | TEXT | NOT NULL | MIME type of the receipt file |
| `file_size_bytes` | BIGINT | NOT NULL | File size in bytes |
| `source` | receipt_source | NOT NULL | How the receipt was captured |
| `ocr_text` | TEXT | NULL | Full raw OCR text output |
| `ocr_amount_paise` | BIGINT | NULL | Amount detected by OCR (paise) |
| `ocr_date` | DATE | NULL | Date detected by OCR |
| `ocr_merchant` | TEXT | NULL | Merchant name detected by OCR |
| `ocr_processed` | BOOLEAN | NOT NULL | Whether OCR has run |
| `sort_order` | SMALLINT | NOT NULL | Display order for multiple receipts |
| `created_at` | TIMESTAMPTZ | NOT NULL | Upload timestamp |
| `updated_at` | TIMESTAMPTZ | NOT NULL | Last update timestamp |
| `deleted_at` | TIMESTAMPTZ | NULL | Soft-delete marker |

---

### 4.12 `sync_queue`

Offline-first PWA queue. When the client is offline, mutations are written to IndexedDB (Dexie.js). On reconnect, the client pushes the queue to this server-side table which the backend processes in order.

#### Relationship Diagram

```
users (1) ──── (N) sync_queue
```

#### CREATE TABLE

```sql
CREATE TYPE sync_operation AS ENUM ('insert', 'update', 'delete');
CREATE TYPE sync_status    AS ENUM ('pending', 'processing', 'completed', 'failed', 'conflict');

CREATE TABLE sync_queue (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID            NOT NULL,
    client_id       TEXT            NOT NULL,       -- device/browser identifier
    entity_type     TEXT            NOT NULL,       -- table name: 'transactions', 'accounts', etc.
    entity_id       UUID            NOT NULL,       -- UUID of the affected row
    operation       sync_operation  NOT NULL,
    payload         JSONB           NOT NULL,       -- full or partial row JSON
    client_created_at TIMESTAMPTZ   NOT NULL,       -- when the client recorded this
    sequence_number BIGINT          NOT NULL,       -- client-side sequence (per device)
    status          sync_status     NOT NULL DEFAULT 'pending',
    error_message   TEXT,                           -- reason if status = 'failed'
    conflict_data   JSONB,                          -- server state at conflict time
    retry_count     SMALLINT        NOT NULL DEFAULT 0,
    processed_at    TIMESTAMPTZ,                    -- when server processed this
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    CONSTRAINT fk_sync_queue_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ck_sync_entity_type CHECK (
        entity_type IN (
            'transactions', 'accounts', 'categories',
            'budgets', 'savings_goals', 'savings_contributions',
            'borrowed_lent', 'receipts'
        )
    ),
    CONSTRAINT ck_sync_retry CHECK (retry_count >= 0)
);

CREATE INDEX idx_sync_queue_user_pending
    ON sync_queue (user_id, client_created_at)
    WHERE status = 'pending';

CREATE INDEX idx_sync_queue_processing
    ON sync_queue (status, created_at)
    WHERE status IN ('pending', 'processing');

CREATE INDEX idx_sync_queue_entity
    ON sync_queue (entity_type, entity_id);
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NOT NULL | FK → `users.id` |
| `client_id` | TEXT | NOT NULL | Stable device/browser identifier |
| `entity_type` | TEXT | NOT NULL | Target table name |
| `entity_id` | UUID | NOT NULL | UUID of the affected row |
| `operation` | sync_operation | NOT NULL | `insert`, `update`, or `delete` |
| `payload` | JSONB | NOT NULL | Row data as JSON |
| `client_created_at` | TIMESTAMPTZ | NOT NULL | Client-side timestamp of the mutation |
| `sequence_number` | BIGINT | NOT NULL | Monotonic client sequence per device |
| `status` | sync_status | NOT NULL | Processing state |
| `error_message` | TEXT | NULL | Error detail if `failed` |
| `conflict_data` | JSONB | NULL | Server-state snapshot at conflict time |
| `retry_count` | SMALLINT | NOT NULL | Number of retry attempts |
| `processed_at` | TIMESTAMPTZ | NULL | When server processed the entry |
| `created_at` | TIMESTAMPTZ | NOT NULL | Server-side receipt timestamp |

---

### 4.13 `audit_logs`

Immutable log of significant actions. Used for security audit trail and debugging. Rows are **never** updated or deleted.

#### Relationship Diagram

```
users (1) ──── (N) audit_logs   [actor]
```

#### CREATE TABLE

```sql
CREATE TYPE audit_action AS ENUM (
    'login', 'logout', 'login_failed', 'account_locked',
    'password_changed', 'email_changed', 'profile_updated',
    'transaction_created', 'transaction_updated', 'transaction_deleted',
    'account_created', 'account_updated', 'account_deleted',
    'budget_created', 'budget_updated', 'budget_deleted',
    'savings_goal_created', 'savings_goal_updated', 'savings_goal_deleted',
    'borrowed_lent_created', 'borrowed_lent_settled',
    'receipt_uploaded', 'receipt_deleted',
    'data_exported', 'data_imported',
    'session_revoked', 'sync_conflict'
);

CREATE TABLE audit_logs (
    id              UUID            PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID,                           -- NULL for system events
    action          audit_action    NOT NULL,
    entity_type     TEXT,                           -- affected table name
    entity_id       UUID,                           -- affected row UUID
    old_data        JSONB,                          -- row state before change
    new_data        JSONB,                          -- row state after change
    ip_address      INET,
    user_agent      TEXT,
    session_id      UUID,                           -- FK-less reference to user_sessions.id
    metadata        JSONB,                          -- extra context (e.g. {reason: "..."})
    created_at      TIMESTAMPTZ     NOT NULL DEFAULT NOW(),

    -- No FK on user_id: logs must survive user deletion
    -- No soft delete: audit logs are immutable
    CONSTRAINT ck_audit_entity CHECK (
        (entity_type IS NULL AND entity_id IS NULL) OR
        (entity_type IS NOT NULL)
    )
);

-- Partitioned by month for scalability (optional future enhancement)
CREATE INDEX idx_audit_logs_user       ON audit_logs (user_id, created_at DESC)
    WHERE user_id IS NOT NULL;
CREATE INDEX idx_audit_logs_action     ON audit_logs (action, created_at DESC);
CREATE INDEX idx_audit_logs_entity     ON audit_logs (entity_type, entity_id, created_at DESC)
    WHERE entity_type IS NOT NULL;
CREATE INDEX idx_audit_logs_created_at ON audit_logs (created_at DESC);
```

#### Column Reference

| Column | Type | Nullable | Description |
|--------|------|----------|-------------|
| `id` | UUID | NOT NULL | Primary key |
| `user_id` | UUID | NULL | Actor; NULL for system-generated events |
| `action` | audit_action | NOT NULL | Type of action performed |
| `entity_type` | TEXT | NULL | Affected table name |
| `entity_id` | UUID | NULL | Affected row UUID |
| `old_data` | JSONB | NULL | Snapshot of row state before mutation |
| `new_data` | JSONB | NULL | Snapshot of row state after mutation |
| `ip_address` | INET | NULL | Client IP address |
| `user_agent` | TEXT | NULL | Client User-Agent string |
| `session_id` | UUID | NULL | Soft reference to `user_sessions.id` |
| `metadata` | JSONB | NULL | Arbitrary extra context |
| `created_at` | TIMESTAMPTZ | NOT NULL | Event timestamp (immutable) |

---

## 5. Enum Types

All custom PostgreSQL enum types used across tables:

```sql
-- Run once during initial migration
CREATE TYPE account_type            AS ENUM ('bank', 'cash', 'wallet', 'credit_card');
CREATE TYPE category_kind           AS ENUM ('income', 'expense', 'both');
CREATE TYPE transaction_type        AS ENUM ('income', 'expense', 'transfer');
CREATE TYPE transaction_status      AS ENUM ('completed', 'pending', 'cancelled', 'recurring');
CREATE TYPE savings_goal_status     AS ENUM ('active', 'paused', 'completed', 'cancelled');
CREATE TYPE contribution_direction  AS ENUM ('deposit', 'withdrawal');
CREATE TYPE borrowed_lent_type      AS ENUM ('borrowed', 'lent');
CREATE TYPE borrowed_lent_status    AS ENUM ('active', 'partially_settled', 'settled', 'forgiven');
CREATE TYPE receipt_source          AS ENUM ('camera', 'gallery', 'ocr_scan', 'email_import');
CREATE TYPE sync_operation          AS ENUM ('insert', 'update', 'delete');
CREATE TYPE sync_status             AS ENUM ('pending', 'processing', 'completed', 'failed', 'conflict');
CREATE TYPE audit_action            AS ENUM (
    'login', 'logout', 'login_failed', 'account_locked',
    'password_changed', 'email_changed', 'profile_updated',
    'transaction_created', 'transaction_updated', 'transaction_deleted',
    'account_created', 'account_updated', 'account_deleted',
    'budget_created', 'budget_updated', 'budget_deleted',
    'savings_goal_created', 'savings_goal_updated', 'savings_goal_deleted',
    'borrowed_lent_created', 'borrowed_lent_settled',
    'receipt_uploaded', 'receipt_deleted',
    'data_exported', 'data_imported',
    'session_revoked', 'sync_conflict'
);
```

> **Adding new enum values:** Use `ALTER TYPE <name> ADD VALUE '<new_value>';` — this is safe and does not require a table rewrite in PostgreSQL.

---

## 6. Indexing Strategy

### 6.1 Index Naming Convention

```
idx_{table}_{columns}        -- standard B-tree index
idx_{table}_{column}_trgm    -- GIN trigram index for text search
uq_{table}_{columns}         -- unique index (partial or full)
```

### 6.2 Partial Indexes (most important for FinTrack)

Partial indexes with `WHERE deleted_at IS NULL` dramatically reduce index size since the majority of active rows are not deleted:

```sql
-- Example: transactions active-only index
CREATE INDEX idx_transactions_user_date
    ON transactions (user_id, date DESC)
    WHERE deleted_at IS NULL;
-- This index only contains active rows — 10x smaller than full index after a year of data
```

### 6.3 Composite Index Order Rule

Columns are ordered: **equality filters first, range/sort columns last**.

```sql
-- Query: WHERE user_id = $1 AND type = $2 ORDER BY date DESC
-- Correct composite index order:
CREATE INDEX idx_transactions_user_type_date
    ON transactions (user_id, type, date DESC);
-- NOT: (date, user_id, type) — this misses the equality filters
```

### 6.4 Full-Text Search Indexes

```sql
-- Enable pg_trgm extension
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Transaction description fuzzy search
CREATE INDEX idx_transactions_description_trgm
    ON transactions USING GIN (description gin_trgm_ops)
    WHERE deleted_at IS NULL;

-- Party name search in borrowed_lent
CREATE INDEX idx_borrowed_lent_party_trgm
    ON borrowed_lent USING GIN (party_name gin_trgm_ops)
    WHERE deleted_at IS NULL;

-- Category name search
CREATE INDEX idx_categories_name_trgm
    ON categories USING GIN (name gin_trgm_ops)
    WHERE deleted_at IS NULL;
```

### 6.5 Complete Index Inventory

| Table | Index | Type | Purpose |
|-------|-------|------|---------|
| `users` | `uq_users_email_active` | Unique Partial | Unique email per active user |
| `users` | `idx_users_deleted_at` | B-tree Partial | Find soft-deleted users |
| `user_sessions` | `idx_sessions_user_id` | B-tree | Sessions by user |
| `user_sessions` | `idx_sessions_token_hash` | B-tree | Token lookup |
| `user_sessions` | `idx_sessions_expires_at` | B-tree Partial | Active expiry check |
| `accounts` | `idx_accounts_user_id` | B-tree Partial | Accounts by user |
| `accounts` | `idx_accounts_type` | B-tree Partial | Filter by account type |
| `accounts` | `uq_accounts_default` | Unique Partial | One default per user |
| `categories` | `idx_categories_user_id` | B-tree Partial | Categories by user |
| `categories` | `idx_categories_parent` | B-tree | Hierarchy traversal |
| `categories` | `idx_categories_kind` | B-tree Partial | Filter income/expense |
| `categories` | `uq_categories_name_user` | Unique Partial | Unique name per user |
| `categories` | `idx_categories_name_trgm` | GIN | Fuzzy name search |
| `transactions` | `idx_transactions_user_date` | B-tree Partial | Primary list query |
| `transactions` | `idx_transactions_account` | B-tree Partial | Account statement |
| `transactions` | `idx_transactions_category` | B-tree Partial | Category reports |
| `transactions` | `idx_transactions_user_type_date` | B-tree Partial | Income/expense filter |
| `transactions` | `idx_transactions_description_trgm` | GIN | Full-text search |
| `transactions` | `idx_transactions_recurring` | B-tree Partial | Recurring templates |
| `budget_periods` | `uq_budget_periods_user_month_year` | Unique Partial | One period per month |
| `budget_periods` | `idx_budget_periods_user` | B-tree Partial | Periods by user |
| `budgets` | `uq_budgets_period_category` | Unique Partial | One budget per category per period |
| `budgets` | `idx_budgets_user_period` | B-tree Partial | Budgets for a period |
| `savings_goals` | `idx_savings_goals_user` | B-tree Partial | Goals by user and status |
| `savings_contributions` | `idx_contributions_goal` | B-tree Partial | Contributions by goal |
| `savings_contributions` | `idx_contributions_user` | B-tree Partial | Contributions by user |
| `borrowed_lent` | `idx_borrowed_lent_user_status` | B-tree Partial | Active borrowed/lent |
| `borrowed_lent` | `idx_borrowed_lent_due_date` | B-tree Partial | Upcoming due dates |
| `borrowed_lent` | `idx_borrowed_lent_party_trgm` | GIN | Party name search |
| `receipts` | `idx_receipts_transaction` | B-tree Partial | Receipts for a transaction |
| `receipts` | `idx_receipts_user` | B-tree Partial | All user receipts |
| `receipts` | `idx_receipts_ocr_pending` | B-tree Partial | OCR processing queue |
| `sync_queue` | `idx_sync_queue_user_pending` | B-tree Partial | Pending items by user |
| `sync_queue` | `idx_sync_queue_processing` | B-tree Partial | Active processing |
| `sync_queue` | `idx_sync_queue_entity` | B-tree | Entity lookup |
| `audit_logs` | `idx_audit_logs_user` | B-tree Partial | User audit trail |
| `audit_logs` | `idx_audit_logs_action` | B-tree | Action-type queries |
| `audit_logs` | `idx_audit_logs_entity` | B-tree Partial | Entity audit history |
| `audit_logs` | `idx_audit_logs_created_at` | B-tree | Chronological queries |

---

## 7. Soft Deletes Pattern

### 7.1 Why Soft Deletes

- **Audit trail:** Deleted data is preserved for compliance and undo.
- **Offline sync:** A device offline when deletion occurs must receive the delete event.
- **Data integrity:** Foreign key cascades are avoided; orphan detection is simpler.
- **Recovery:** Users can recover accidentally deleted items within a grace period.

### 7.2 Application Layer Pattern

All queries must include `WHERE deleted_at IS NULL` or use a SQLAlchemy base query:

```python
# backend/app/db/base.py
from sqlalchemy import Column, DateTime, func
from sqlalchemy.orm import DeclarativeBase, declared_attr

class SoftDeleteMixin:
    deleted_at = Column(DateTime(timezone=True), nullable=True, index=True)

    @classmethod
    def active_query(cls, session):
        """Returns a query that excludes soft-deleted rows."""
        return session.query(cls).filter(cls.deleted_at.is_(None))


# Usage in service layer
async def get_transactions(user_id: UUID, db: AsyncSession):
    result = await db.execute(
        select(Transaction)
        .where(Transaction.user_id == user_id)
        .where(Transaction.deleted_at.is_(None))
        .order_by(Transaction.date.desc())
    )
    return result.scalars().all()


async def soft_delete_transaction(tx_id: UUID, db: AsyncSession):
    await db.execute(
        update(Transaction)
        .where(Transaction.id == tx_id)
        .values(deleted_at=func.now(), updated_at=func.now())
    )
    await db.commit()
```

### 7.3 Hard Delete (Admin / GDPR Purge)

A scheduled job runs monthly to hard-delete rows soft-deleted more than 90 days ago:

```sql
-- Monthly GDPR purge job (run via Vercel Cron → FastAPI endpoint)
DELETE FROM transactions
WHERE deleted_at IS NOT NULL
  AND deleted_at < NOW() - INTERVAL '90 days';

-- After purge, run VACUUM on heavily-written tables
VACUUM ANALYZE transactions;
```

### 7.4 Cascade Behavior Summary

| Parent Table | Child Table | On Parent Soft-Delete |
|-------------|------------|----------------------|
| `users` | `accounts` | Also soft-delete all accounts |
| `users` | `transactions` | Also soft-delete all transactions |
| `accounts` | `transactions` | Prevent: account must be empty first |
| `transactions` | `receipts` | Cascade soft-delete to receipts |
| `savings_goals` | `savings_contributions` | Cascade soft-delete |
| `budget_periods` | `budgets` | Cascade soft-delete |

This cascade is handled at the **application layer**, not the database layer, to ensure `deleted_at` timestamps are properly set.

---

## 8. Alembic Migration Strategy

### 8.1 Setup

```bash
# Install
pip install alembic asyncpg sqlalchemy psycopg2-binary

# Initialize (run once from backend/)
alembic init alembic
```

### 8.2 `alembic.ini` Configuration

```ini
[alembic]
script_location = alembic
file_template = %%(year)d%%(month).2d%%(day).2d_%%(hour).2d%%(minute).2d_%%(rev)s_%%(slug)s
timezone = UTC

# Use DIRECT connection (not pooled) for migrations
sqlalchemy.url = %(ALEMBIC_DATABASE_URL)s
```

### 8.3 `alembic/env.py` for Async SQLAlchemy

```python
# alembic/env.py
import asyncio
from logging.config import fileConfig
from sqlalchemy import pool
from sqlalchemy.ext.asyncio import async_engine_from_config
from alembic import context
from app.db.models import Base  # import all models

config = context.config
fileConfig(config.config_file_name)
target_metadata = Base.metadata


def run_migrations_offline():
    url = config.get_main_option("sqlalchemy.url")
    context.configure(url=url, target_metadata=target_metadata,
                      literal_binds=True, compare_type=True)
    with context.begin_transaction():
        context.run_migrations()


def do_run_migrations(connection):
    context.configure(connection=connection, target_metadata=target_metadata,
                      compare_type=True, compare_server_default=True)
    with context.begin_transaction():
        context.run_migrations()


async def run_migrations_online():
    # NOTE: Use synchronous psycopg2 driver for Alembic
    # (replace asyncpg with psycopg2 in URL)
    url = config.get_main_option("sqlalchemy.url").replace(
        "postgresql+asyncpg://", "postgresql+psycopg2://"
    )
    connectable = async_engine_from_config(
        config.get_section(config.config_ini_section),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
        url=url,
    )
    async with connectable.connect() as connection:
        await connection.run_sync(do_run_migrations)
    await connectable.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    asyncio.run(run_migrations_online())
```

### 8.4 Migration Workflow

```bash
# 1. Create a new migration (auto-generate from model changes)
alembic revision --autogenerate -m "add_receipts_ocr_columns"

# 2. Review the generated migration file in alembic/versions/
# ALWAYS review auto-generated migrations before applying!

# 3. Apply to development
ALEMBIC_DATABASE_URL=$NEON_DEV_URL alembic upgrade head

# 4. Apply to production (after PR merge)
ALEMBIC_DATABASE_URL=$NEON_PROD_URL alembic upgrade head

# 5. Rollback last migration
alembic downgrade -1

# 6. Show migration history
alembic history --verbose

# 7. Show current revision
alembic current
```

### 8.5 Migration File Structure

```
backend/
└── alembic/
    ├── env.py
    ├── script.py.mako
    └── versions/
        ├── 20250101_0000_abc123_initial_schema.py
        ├── 20250115_1430_def456_add_ocr_columns.py
        ├── 20250201_0900_ghi789_add_audit_logs.py
        └── ...
```

### 8.6 Initial Migration Template

```python
# alembic/versions/20250101_0000_abc123_initial_schema.py
"""Initial schema

Revision ID: abc123
Revises:
Create Date: 2025-01-01 00:00:00.000000
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = 'abc123'
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Extensions
    op.execute('CREATE EXTENSION IF NOT EXISTS "pgcrypto"')
    op.execute('CREATE EXTENSION IF NOT EXISTS "pg_trgm"')

    # Enum types
    op.execute("""
        CREATE TYPE account_type AS ENUM ('bank', 'cash', 'wallet', 'credit_card')
    """)
    # ... more enum types ...

    # Tables (in dependency order)
    op.create_table('users',
        sa.Column('id', postgresql.UUID(as_uuid=True),
                  server_default=sa.text('gen_random_uuid()'), primary_key=True),
        sa.Column('email', sa.Text(), nullable=False),
        # ... more columns ...
    )
    op.create_index('uq_users_email_active', 'users', ['email'],
                    unique=True,
                    postgresql_where=sa.text('deleted_at IS NULL'))
    # ... more tables and indexes ...


def downgrade() -> None:
    op.drop_table('audit_logs')
    op.drop_table('sync_queue')
    # ... in reverse order ...
    op.execute('DROP TYPE IF EXISTS account_type CASCADE')
    # ...
```

### 8.7 Deploy-time Migration

```bash
# vercel.json — run migration as part of build
{
  "buildCommand": "cd backend && pip install -r requirements.txt && alembic upgrade head && cd ../frontend && npm run build"
}
```

> **Safety:** Always run migrations against a Neon branch first, verify, then run against production.

---

## 9. SQLAlchemy ORM Models

### 9.1 Base Class

```python
# backend/app/db/base.py
import uuid
from datetime import datetime
from sqlalchemy import DateTime, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    pass


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(),
        onupdate=func.now(), nullable=False
    )
    deleted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True, index=True
    )


class UUIDMixin:
    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
```

### 9.2 User Model

```python
# backend/app/db/models/user.py
from sqlalchemy import Boolean, SmallInteger, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, UUIDMixin, TimestampMixin


class User(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(Text, nullable=False)
    email_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    display_name: Mapped[str] = mapped_column(Text, nullable=False)
    avatar_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    phone: Mapped[str | None] = mapped_column(Text, nullable=True)
    timezone: Mapped[str] = mapped_column(Text, default="Asia/Kolkata")
    currency: Mapped[str] = mapped_column(String(3), default="INR")
    locale: Mapped[str] = mapped_column(Text, default="en-IN")
    failed_login_count: Mapped[int] = mapped_column(SmallInteger, default=0)

    # Relationships
    sessions: Mapped[list["UserSession"]] = relationship(back_populates="user")
    accounts: Mapped[list["Account"]] = relationship(back_populates="user")
    transactions: Mapped[list["Transaction"]] = relationship(back_populates="user")
```

### 9.3 Transaction Model

```python
# backend/app/db/models/transaction.py
import enum
import uuid
from datetime import date, time
from decimal import Decimal
from sqlalchemy import BigInteger, Boolean, Date, Enum, ForeignKey, Numeric, Text, Time
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship
from app.db.base import Base, UUIDMixin, TimestampMixin


class TransactionType(str, enum.Enum):
    income   = "income"
    expense  = "expense"
    transfer = "transfer"


class TransactionStatus(str, enum.Enum):
    completed = "completed"
    pending   = "pending"
    cancelled = "cancelled"
    recurring = "recurring"


class Transaction(UUIDMixin, TimestampMixin, Base):
    __tablename__ = "transactions"

    user_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False
    )
    account_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("accounts.id", ondelete="RESTRICT"), nullable=False
    )
    category_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("categories.id", ondelete="SET NULL"), nullable=True
    )
    type: Mapped[TransactionType] = mapped_column(
        Enum(TransactionType, name="transaction_type"), nullable=False
    )
    status: Mapped[TransactionStatus] = mapped_column(
        Enum(TransactionStatus, name="transaction_status"), default=TransactionStatus.completed
    )
    amount_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    recurring_rule: Mapped[dict | None] = mapped_column(JSONB, nullable=True)
    is_recurring: Mapped[bool] = mapped_column(Boolean, default=False)

    # Relationships
    user: Mapped["User"] = relationship(back_populates="transactions")
    account: Mapped["Account"] = relationship(foreign_keys=[account_id])
    category: Mapped["Category | None"] = relationship()
    receipts: Mapped[list["Receipt"]] = relationship(back_populates="transaction")

    @property
    def amount_inr(self) -> Decimal:
        """Returns amount as INR with 2 decimal places."""
        return Decimal(self.amount_paise) / 100
```

---

## 10. Connection Pooling with pgBouncer

### 10.1 Architecture

```
  FastAPI (Vercel Functions)
  │
  │  pool_size=5, max_overflow=0
  │  (SQLAlchemy manages a small pool per function instance)
  │
  ▼
  Neon pgBouncer (Pooler Endpoint)
  │  ep-xxx-pooler.aws.neon.tech:5432
  │  mode: transaction
  │  pool_size: 10 per database (Neon free tier)
  │
  ▼
  Neon Postgres (Compute)
  │  ep-xxx.aws.neon.tech:5432
  │  Autoscales 0.25–1 CU
  │  Scale-to-zero after 5 min idle
```

### 10.2 Pool Mode

Neon pgBouncer uses **transaction** pooling mode:

- Each database transaction borrows a connection and returns it immediately.
- **Incompatible with:** `SET` local variables, prepared statements, advisory locks.
- **Compatible with:** Standard CRUD, `BEGIN`/`COMMIT`, most SQLAlchemy operations.

```python
# Disable prepared statements when using pgBouncer transaction mode
engine = create_async_engine(
    settings.DATABASE_POOL_URL,
    connect_args={
        "prepared_statement_cache_size": 0,  # Required for pgBouncer
        "ssl": ssl_context,
    }
)
```

### 10.3 `pool_pre_ping` for Scale-to-Zero

Neon computes scale to zero after 5 minutes of inactivity. The first request after scale-to-zero takes ~500ms to cold-start the compute. `pool_pre_ping=True` ensures stale connections are discarded:

```python
engine = create_async_engine(
    settings.DATABASE_POOL_URL,
    pool_pre_ping=True,     # Test connection before using it
    pool_recycle=300,       # Recycle connections every 5 minutes
)
```

### 10.4 Vercel Serverless Considerations

Vercel Functions are stateless and ephemeral. Each function invocation may start a new process, creating new DB connections. Without pgBouncer, this would exhaust Postgres connection limits quickly.

```python
# backend/app/db/engine.py

# WRONG for serverless:
# pool_size=20, max_overflow=10 → 30 connections per function instance × N instances

# CORRECT for serverless with pgBouncer:
engine = create_async_engine(
    settings.DATABASE_POOL_URL,  # Use POOLER endpoint
    pool_size=2,                  # 2 connections per function instance
    max_overflow=0,               # No overflow
    pool_timeout=10,              # Fail fast if no connection available
    pool_pre_ping=True,
)
```

---

## 11. Row-Level Security

Application-level row ownership is enforced by always filtering on `user_id` in SQLAlchemy queries. Additionally, PostgreSQL Row Level Security (RLS) can be enabled as a defense-in-depth measure:

```sql
-- Enable RLS on sensitive tables
ALTER TABLE transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE accounts     ENABLE ROW LEVEL SECURITY;
ALTER TABLE receipts     ENABLE ROW LEVEL SECURITY;

-- Policy: users can only see their own rows
-- (Application sets app.current_user_id via SET LOCAL before queries)
CREATE POLICY user_isolation ON transactions
    USING (user_id = current_setting('app.current_user_id')::UUID);

CREATE POLICY user_isolation ON accounts
    USING (user_id = current_setting('app.current_user_id')::UUID);
```

```python
# In request middleware: set the session variable
async def set_rls_user(db: AsyncSession, user_id: UUID):
    await db.execute(
        text("SET LOCAL app.current_user_id = :uid"),
        {"uid": str(user_id)}
    )
```

> **Note:** RLS is an optional hardening layer. The primary isolation is application-level `WHERE user_id = :user_id` filtering in all queries.

---

## 12. Seed Data & Defaults

### 12.1 Default System Categories

```sql
-- System categories (user_id = NULL, is_system = TRUE)
INSERT INTO categories (id, user_id, name, kind, color, icon, is_system, sort_order) VALUES
-- Income categories
(gen_random_uuid(), NULL, 'Salary',           'income',  '#10B981', 'briefcase',    TRUE, 1),
(gen_random_uuid(), NULL, 'Freelance',        'income',  '#06B6D4', 'laptop',       TRUE, 2),
(gen_random_uuid(), NULL, 'Business',         'income',  '#8B5CF6', 'store',        TRUE, 3),
(gen_random_uuid(), NULL, 'Investments',      'income',  '#F59E0B', 'trending-up',  TRUE, 4),
(gen_random_uuid(), NULL, 'Rental Income',    'income',  '#EF4444', 'home',         TRUE, 5),
(gen_random_uuid(), NULL, 'Gift',             'income',  '#EC4899', 'gift',         TRUE, 6),
(gen_random_uuid(), NULL, 'Other Income',     'income',  '#6B7280', 'plus-circle',  TRUE, 99),
-- Expense categories
(gen_random_uuid(), NULL, 'Food & Dining',    'expense', '#F97316', 'utensils',     TRUE, 1),
(gen_random_uuid(), NULL, 'Groceries',        'expense', '#84CC16', 'shopping-cart',TRUE, 2),
(gen_random_uuid(), NULL, 'Transport',        'expense', '#3B82F6', 'car',          TRUE, 3),
(gen_random_uuid(), NULL, 'Fuel',             'expense', '#6366F1', 'fuel',         TRUE, 4),
(gen_random_uuid(), NULL, 'Shopping',         'expense', '#EC4899', 'shopping-bag', TRUE, 5),
(gen_random_uuid(), NULL, 'Utilities',        'expense', '#14B8A6', 'zap',          TRUE, 6),
(gen_random_uuid(), NULL, 'Mobile Recharge',  'expense', '#8B5CF6', 'smartphone',   TRUE, 7),
(gen_random_uuid(), NULL, 'Internet',         'expense', '#06B6D4', 'wifi',         TRUE, 8),
(gen_random_uuid(), NULL, 'Healthcare',       'expense', '#EF4444', 'heart',        TRUE, 9),
(gen_random_uuid(), NULL, 'Education',        'expense', '#F59E0B', 'graduation-cap',TRUE,10),
(gen_random_uuid(), NULL, 'Entertainment',    'expense', '#A855F7', 'film',         TRUE, 11),
(gen_random_uuid(), NULL, 'Subscriptions',    'expense', '#10B981', 'repeat',       TRUE, 12),
(gen_random_uuid(), NULL, 'EMI',              'expense', '#EF4444', 'credit-card',  TRUE, 13),
(gen_random_uuid(), NULL, 'Insurance',        'expense', '#64748B', 'shield',       TRUE, 14),
(gen_random_uuid(), NULL, 'Travel',           'expense', '#0EA5E9', 'plane',        TRUE, 15),
(gen_random_uuid(), NULL, 'Rent',             'expense', '#DC2626', 'home',         TRUE, 16),
(gen_random_uuid(), NULL, 'Household',        'expense', '#78716C', 'wrench',       TRUE, 17),
(gen_random_uuid(), NULL, 'Personal Care',    'expense', '#F472B6', 'scissors',     TRUE, 18),
(gen_random_uuid(), NULL, 'Charity',          'expense', '#16A34A', 'heart-handshake',TRUE,19),
(gen_random_uuid(), NULL, 'Other Expense',    'expense', '#6B7280', 'more-horizontal',TRUE,99);
```

### 12.2 New User Setup (Application Layer)

When a new user registers, the backend:

1. Creates `users` row.
2. Creates a default `accounts` row of type `cash` named "Cash Wallet" with `is_default = TRUE`.
3. Copies system categories (cloned to user scope) — or references system categories directly.

```python
async def setup_new_user(user_id: UUID, db: AsyncSession):
    # Create default cash account
    default_account = Account(
        user_id=user_id,
        name="Cash Wallet",
        type=AccountType.cash,
        balance_paise=0,
        is_default=True,
        color="#6366F1",
        icon="wallet",
    )
    db.add(default_account)
    await db.commit()
```

---

## Appendix: Quick Reference

### Key Relationships Map

```
users
 ├── user_sessions          (1:N, CASCADE DELETE)
 ├── accounts               (1:N, CASCADE DELETE)
 │    └── transactions      (account_id FK, RESTRICT DELETE)
 ├── categories             (1:N, CASCADE DELETE)
 │    └── transactions      (category_id FK, SET NULL on delete)
 ├── transactions           (1:N, CASCADE DELETE)
 │    ├── receipts          (1:N, CASCADE DELETE)
 │    └── [parent_tx_id]    (self-ref, SET NULL on delete)
 ├── budget_periods         (1:N, CASCADE DELETE)
 │    └── budgets           (1:N, CASCADE DELETE)
 ├── savings_goals          (1:N, CASCADE DELETE)
 │    └── savings_contributions (1:N, CASCADE DELETE)
 ├── borrowed_lent          (1:N, CASCADE DELETE)
 ├── sync_queue             (1:N, CASCADE DELETE)
 └── audit_logs             (1:N, NO FK — intentional)
```

### Amount Conversion Reference

```python
# Paise ↔ INR conversion
INR_1 = 100          # paise
INR_100 = 10_000     # paise
INR_1_000 = 100_000  # paise = ₹1,000

def to_inr(paise: int) -> str:
    """Format paise as INR currency string."""
    return f"₹{paise / 100:,.2f}"

def to_paise(inr: float) -> int:
    """Convert INR float to paise integer (round to nearest)."""
    return round(inr * 100)
```

### Common Query Patterns

```python
# 1. Monthly expense summary by category
SELECT
    c.name           AS category,
    c.icon           AS icon,
    SUM(t.amount_paise) AS total_paise
FROM transactions t
JOIN categories c ON c.id = t.category_id
WHERE t.user_id    = :user_id
  AND t.type       = 'expense'
  AND t.date      >= :start_date
  AND t.date      <= :end_date
  AND t.deleted_at IS NULL
  AND c.deleted_at IS NULL
GROUP BY c.id, c.name, c.icon
ORDER BY total_paise DESC;

-- 2. Budget utilization for a period
SELECT
    b.id,
    c.name                          AS category,
    b.amount_limit_paise,
    COALESCE(SUM(t.amount_paise),0) AS spent_paise,
    ROUND(
        COALESCE(SUM(t.amount_paise),0)::NUMERIC
        / b.amount_limit_paise * 100, 2
    )                               AS utilization_pct
FROM budgets b
JOIN categories c    ON c.id = b.category_id
LEFT JOIN transactions t
       ON t.category_id = b.category_id
      AND t.user_id     = b.user_id
      AND t.type        = 'expense'
      AND t.date BETWEEN :start_date AND :end_date
      AND t.deleted_at  IS NULL
WHERE b.period_id   = :period_id
  AND b.user_id     = :user_id
  AND b.deleted_at  IS NULL
GROUP BY b.id, b.amount_limit_paise, c.name;

-- 3. Net worth by account
SELECT
    a.name,
    a.type,
    a.balance_paise,
    a.credit_limit_paise,
    CASE
        WHEN a.type = 'credit_card'
        THEN a.credit_limit_paise - a.balance_paise  -- available credit
        ELSE a.balance_paise
    END AS effective_balance_paise
FROM accounts a
WHERE a.user_id    = :user_id
  AND a.deleted_at IS NULL
ORDER BY a.type, a.name;
```

---

*Last updated: November 2026 · FinTrack v1.0 Database Schema*
