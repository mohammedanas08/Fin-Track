# FinTrack — System Architecture

> **Version:** 1.0.0  
> **Last Updated:** November 2026  
> **Status:** Design Phase

---

## Table of Contents

1. [System Architecture Overview](#1-system-architecture-overview)
2. [Frontend Architecture](#2-frontend-architecture)
3. [Backend Architecture](#3-backend-architecture)
4. [Database Layer](#4-database-layer)
5. [File Storage Architecture](#5-file-storage-architecture)
6. [Offline Architecture](#6-offline-architecture)
7. [CI/CD Pipeline](#7-cicd-pipeline)
8. [Environment Configuration](#8-environment-configuration)
9. [Security Architecture](#9-security-architecture)
10. [Performance Architecture](#10-performance-architecture)

---

## 1. System Architecture Overview

FinTrack is an **offline-first Progressive Web Application (PWA)** for personal finance management. It follows a modern JAMstack + serverless approach, with the frontend served as static assets via Vercel CDN and the backend running as Python FastAPI Vercel Functions.

### 1.1 High-Level System Diagram

```
┌─────────────────────────────────────────────────────────────────────────┐
│                            USER'S DEVICE                                │
│                                                                         │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                    Browser / PWA Shell                           │   │
│  │                                                                  │   │
│  │  ┌─────────────────┐    ┌────────────────┐   ┌───────────────┐  │   │
│  │  │  React+TS+Vite  │    │  Service Worker│   │  IndexedDB    │  │   │
│  │  │  (UI Layer)     │◄──►│  (Cache+Sync)  │◄─►│  (Dexie.js)  │  │   │
│  │  └────────┬────────┘    └───────┬────────┘   └───────────────┘  │   │
│  │           │                     │                                │   │
│  │  ┌────────▼────────┐    ┌───────▼────────┐                      │   │
│  │  │  Zustand Store  │    │  Sync Queue    │                      │   │
│  │  │  TanStack Query │    │  (Offline ops) │                      │   │
│  │  └────────┬────────┘    └───────┬────────┘                      │   │
│  └───────────┼─────────────────────┼────────────────────────────────┘  │
└──────────────┼─────────────────────┼────────────────────────────────────┘
               │  HTTPS              │  Background Sync
               ▼                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                          VERCEL EDGE NETWORK                             │
│                                                                          │
│  ┌──────────────────────┐         ┌───────────────────────────────────┐  │
│  │   Static CDN         │         │       Vercel Functions            │  │
│  │   (React SPA assets) │         │   (Python FastAPI endpoints)      │  │
│  │   - HTML/JS/CSS      │         │                                   │  │
│  │   - Service Worker   │         │  /api/auth/*   /api/accounts/*   │  │
│  │   - Manifest         │         │  /api/txns/*   /api/budgets/*    │  │
│  └──────────────────────┘         │  /api/reports/* /api/sync/*      │  │
│                                   └───────────────┬───────────────────┘  │
│                                                   │                      │
│  ┌────────────────────────────────────────────────▼──────────────────┐  │
│  │                      Vercel Blob Storage                           │  │
│  │                   (Private receipt images/PDFs)                   │  │
│  └────────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────┬──────────────────────┘
                                                    │  SSL/TLS
                                                    ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                           NEON POSTGRESQL                                │
│                                                                          │
│  ┌────────────────────┐    ┌─────────────────────────────────────────┐  │
│  │  pgBouncer Pooler  │    │          Neon Serverless DB              │  │
│  │  (Connection Pool) │───►│  users, accounts, transactions,         │  │
│  │                    │    │  budgets, savings, borrowed_lent,        │  │
│  └────────────────────┘    │  receipts, audit_logs, sync_queue        │  │
│                            └─────────────────────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Request Flow

```
┌───────────┐   1. HTTPS GET /     ┌──────────────────┐
│   User    │─────────────────────►│  Vercel CDN Edge │
│  Browser  │◄─────────────────────│  (Static Assets) │
└─────┬─────┘   2. HTML+JS+SW      └──────────────────┘
      │
      │  3. API calls (fetch with JWT Bearer)
      │
      ▼
┌──────────────────────┐  4. Route match  ┌────────────────────────┐
│  Vercel Edge Router  │─────────────────►│  FastAPI Vercel Fn     │
│  (vercel.json        │                  │  api/index.py          │
│   rewrites)          │◄─────────────────│  (Pydantic validation) │
└──────────────────────┘  5. JSON resp    └──────────┬─────────────┘
                                                     │
                                                     │ 6. SQLAlchemy async
                                                     ▼
                                          ┌────────────────────────┐
                                          │  Neon pgBouncer        │
                                          │  (Pooled connection)   │
                                          └────────────┬───────────┘
                                                       │
                                                       ▼
                                          ┌────────────────────────┐
                                          │  Neon Postgres DB      │
                                          └────────────────────────┘
```

### 1.3 Technology Stack Summary

| Layer              | Technology                    | Rationale                                                |
|--------------------|-------------------------------|----------------------------------------------------------|
| Frontend UI        | React 18 + TypeScript + Vite  | Type safety, fast HMR, ecosystem maturity                |
| Routing            | React Router v6               | File-system-aware routing, nested layouts                |
| State (server)     | TanStack Query v5             | Caching, background refresh, offline mutations           |
| State (client)     | Zustand v4                    | Minimal boilerplate, devtools support                    |
| Offline DB         | Dexie.js + IndexedDB          | Typed IndexedDB wrapper, queryable offline data          |
| PWA                | Service Workers (Workbox)     | Cache strategies, background sync                        |
| Backend            | Python FastAPI                | Async-native, auto OpenAPI docs, Pydantic validation     |
| Serverless         | Vercel Functions              | Zero-config deploy, free tier, global edge               |
| Database           | Neon PostgreSQL               | Serverless Postgres, branching, free tier                |
| ORM                | SQLAlchemy 2.0 (async)        | Async sessions, type annotations, Alembic migrations     |
| File Storage       | Vercel Blob                   | Integrated with Vercel, private URLs, free tier          |
| Auth               | JWT (httpOnly cookies)        | Stateless, secure cookie delivery                        |
| CI/CD              | GitHub → Vercel               | Auto-deploy on push, PR previews                         |

---

## 2. Frontend Architecture

### 2.1 Project Structure

```
frontend/
├── public/
│   ├── icons/                    # PWA icons (various sizes)
│   ├── manifest.json             # Web App Manifest
│   └── robots.txt
├── src/
│   ├── main.tsx                  # React entry point
│   ├── App.tsx                   # Root app + router setup
│   ├── vite-env.d.ts
│   │
│   ├── components/               # Reusable UI components
│   │   ├── common/               # Buttons, Inputs, Cards, Modals
│   │   │   ├── Button.tsx
│   │   │   ├── CurrencyInput.tsx # INR-formatted input
│   │   │   ├── DatePicker.tsx
│   │   │   ├── Modal.tsx
│   │   │   └── Skeleton.tsx
│   │   ├── layout/               # App shell components
│   │   │   ├── AppShell.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Topbar.tsx
│   │   │   └── BottomNav.tsx     # Mobile navigation
│   │   ├── charts/               # Data visualisation
│   │   │   ├── ExpensePieChart.tsx
│   │   │   ├── TrendLineChart.tsx
│   │   │   └── BudgetProgressBar.tsx
│   │   └── offline/
│   │       ├── OfflineBanner.tsx
│   │       └── SyncStatusBadge.tsx
│   │
│   ├── pages/                    # Route-level page components
│   │   ├── auth/
│   │   │   ├── LoginPage.tsx
│   │   │   └── RegisterPage.tsx
│   │   ├── dashboard/
│   │   │   └── DashboardPage.tsx
│   │   ├── transactions/
│   │   │   ├── TransactionsPage.tsx
│   │   │   ├── AddTransactionPage.tsx
│   │   │   └── TransactionDetailPage.tsx
│   │   ├── accounts/
│   │   │   ├── AccountsPage.tsx
│   │   │   └── AccountDetailPage.tsx
│   │   ├── budgets/
│   │   │   └── BudgetsPage.tsx
│   │   ├── savings/
│   │   │   └── SavingsPage.tsx
│   │   ├── borrowed-lent/
│   │   │   └── BorrowedLentPage.tsx
│   │   ├── reports/
│   │   │   └── ReportsPage.tsx
│   │   └── settings/
│   │       └── SettingsPage.tsx
│   │
│   ├── hooks/                    # Custom React hooks
│   │   ├── useAuth.ts
│   │   ├── useTransactions.ts    # TanStack Query wrappers
│   │   ├── useOfflineSync.ts
│   │   ├── useNetworkStatus.ts
│   │   └── useCurrency.ts        # INR formatting helpers
│   │
│   ├── store/                    # Zustand global stores
│   │   ├── authStore.ts
│   │   ├── uiStore.ts            # Theme, sidebar state
│   │   └── syncStore.ts          # Sync queue status
│   │
│   ├── services/                 # API layer
│   │   ├── api.ts                # Axios instance + interceptors
│   │   ├── authService.ts
│   │   ├── transactionService.ts
│   │   ├── accountService.ts
│   │   ├── budgetService.ts
│   │   ├── reportService.ts
│   │   └── syncService.ts
│   │
│   ├── db/                       # Dexie.js IndexedDB schema
│   │   ├── fintrackDB.ts         # Dexie database definition
│   │   ├── models.ts             # TypeScript interfaces for DB
│   │   └── sync.ts               # Sync queue helpers
│   │
│   ├── utils/
│   │   ├── currency.ts           # INR formatting (Intl.NumberFormat)
│   │   ├── date.ts               # Date helpers (date-fns)
│   │   ├── validators.ts
│   │   └── constants.ts
│   │
│   └── types/                    # TypeScript type definitions
│       ├── api.types.ts
│       ├── db.types.ts
│       └── domain.types.ts
│
├── sw.ts                         # Service Worker (Workbox)
├── index.html
├── vite.config.ts
├── tsconfig.json
└── package.json
```

### 2.2 Component Tree

```
App.tsx
├── BrowserRouter
│   ├── AuthProvider (Zustand + Context)
│   │   ├── Route: /login → <LoginPage>
│   │   ├── Route: /register → <RegisterPage>
│   │   │
│   │   └── ProtectedRoute → <AppShell>
│   │       ├── <Sidebar>  (desktop)
│   │       ├── <Topbar>
│   │       ├── <OfflineBanner>  (shows when offline)
│   │       ├── <SyncStatusBadge>
│   │       │
│   │       ├── Outlet (page content)
│   │       │   ├── Route: /           → <DashboardPage>
│   │       │   │   ├── <AccountSummaryCards>
│   │       │   │   ├── <RecentTransactions>
│   │       │   │   ├── <ExpensePieChart>
│   │       │   │   ├── <BudgetProgressCards>
│   │       │   │   └── <SavingsGoalWidgets>
│   │       │   │
│   │       │   ├── Route: /transactions → <TransactionsPage>
│   │       │   │   ├── <TransactionFilters>
│   │       │   │   ├── <TransactionList>
│   │       │   │   └── <Pagination>
│   │       │   │
│   │       │   ├── Route: /transactions/add → <AddTransactionPage>
│   │       │   │   ├── <TransactionTypeToggle>
│   │       │   │   ├── <CurrencyInput>
│   │       │   │   ├── <CategoryPicker>
│   │       │   │   ├── <AccountSelector>
│   │       │   │   ├── <DatePicker>
│   │       │   │   ├── <TagsInput>
│   │       │   │   └── <ReceiptUploader>
│   │       │   │
│   │       │   ├── Route: /accounts    → <AccountsPage>
│   │       │   ├── Route: /budgets     → <BudgetsPage>
│   │       │   ├── Route: /savings     → <SavingsPage>
│   │       │   ├── Route: /borrowed-lent → <BorrowedLentPage>
│   │       │   ├── Route: /reports     → <ReportsPage>
│   │       │   └── Route: /settings    → <SettingsPage>
│   │       │
│   │       └── <BottomNav>  (mobile)
│   │
│   └── Route: * → <NotFoundPage>
```

### 2.3 Routing Strategy

```
Route Structure (React Router v6):

/                          # Dashboard (default)
/login                     # Public — Auth pages
/register                  # Public — Auth pages
│
├── (Protected — requires JWT)
│
/transactions              # Transaction list (paginated, filterable)
/transactions/add          # Add income / expense form
/transactions/:id          # View / edit transaction detail
│
/accounts                  # Account overview
/accounts/add              # Add account
/accounts/:id              # Account statement
│
/budgets                   # Budget tracker with progress
/budgets/add               # Create budget period
│
/savings                   # Savings goals list
/savings/add               # Create savings goal
/savings/:id               # Goal detail + contribute
│
/borrowed-lent             # People owe me / I owe people
/borrowed-lent/add         # Record a borrow/lend event
/borrowed-lent/:id         # Detail + mark settled
│
/reports                   # Reports, statements, exports
│
/settings                  # Profile, notifications, app config
/settings/categories       # Custom category management
/settings/import           # Bank statement import
```

**Lazy Loading:** Every page-level route is lazy-loaded via `React.lazy()` + `Suspense` to minimise the initial bundle.

```tsx
// App.tsx — lazy route example
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage'));
const TransactionsPage = lazy(() => import('./pages/transactions/TransactionsPage'));
```

### 2.4 State Management Layers

```
┌─────────────────────────────────────────────────────────────────┐
│                       STATE MANAGEMENT                          │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │         LAYER 1 — Server State (TanStack Query)          │  │
│  │                                                          │  │
│  │  • Transactions list (paginated + filtered)              │  │
│  │  • Account balances                                      │  │
│  │  • Budget progress                                       │  │
│  │  • Reports data                                          │  │
│  │                                                          │  │
│  │  Behaviour:                                              │  │
│  │  - staleTime: 60 seconds (server data)                   │  │
│  │  - cacheTime: 5 minutes                                  │  │
│  │  - Optimistic updates for mutations                      │  │
│  │  - Background refetch on window focus                    │  │
│  │  - Retry: 3 attempts with exponential backoff            │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │          LAYER 2 — UI/Client State (Zustand)             │  │
│  │                                                          │  │
│  │  authStore:                                              │  │
│  │    - currentUser, isAuthenticated                        │  │
│  │    - accessToken (memory only)                           │  │
│  │                                                          │  │
│  │  uiStore:                                                │  │
│  │    - theme (light/dark)                                  │  │
│  │    - sidebarOpen (desktop)                               │  │
│  │    - activeModal                                         │  │
│  │    - selectedDateRange                                   │  │
│  │                                                          │  │
│  │  syncStore:                                              │  │
│  │    - pendingOpsCount                                     │  │
│  │    - lastSyncedAt                                        │  │
│  │    - isSyncing                                           │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │          LAYER 3 — Offline State (Dexie.js)              │  │
│  │                                                          │  │
│  │  IndexedDB stores:                                       │  │
│  │    - cached_transactions (mirror of last fetch)          │  │
│  │    - cached_accounts                                     │  │
│  │    - cached_categories                                   │  │
│  │    - sync_queue (pending mutations)                      │  │
│  │    - user_preferences                                    │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

**State Decision Matrix:**

| Data Type            | Storage              | Reason                                     |
|----------------------|----------------------|--------------------------------------------|
| Auth token           | Zustand (memory)     | Never persisted to localStorage            |
| Auth refresh token   | httpOnly cookie      | Server-managed, XSS-safe                   |
| User profile         | TanStack Query       | Server-sourced, cached                     |
| Transactions list    | TanStack Query + DB  | Server fetch with offline fallback         |
| UI preferences       | Zustand + IndexedDB  | Persist across sessions                    |
| Offline mutations    | Dexie sync_queue     | Survive app close                          |
| Form state           | React Hook Form      | Local component state only                 |

### 2.5 API Communication Layer

```
src/services/api.ts

Axios Instance:
  baseURL: import.meta.env.VITE_API_BASE_URL
  withCredentials: true  (sends httpOnly cookies)

Request Interceptor:
  - Attach Authorization: Bearer <accessToken> from Zustand
  - Set Content-Type: application/json

Response Interceptor:
  - On 401: attempt token refresh via /api/auth/refresh
  - On refresh success: retry original request
  - On refresh fail: clear auth state → redirect /login
  - On network error: check if offline → queue in Dexie sync_queue
```

---

## 3. Backend Architecture

### 3.1 FastAPI Application Structure

```
backend/
├── api/
│   └── index.py                  # Vercel Functions entry point
│
├── app/
│   ├── __init__.py
│   ├── main.py                   # FastAPI app factory
│   ├── config.py                 # Pydantic Settings (env vars)
│   ├── database.py               # SQLAlchemy async engine + sessions
│   │
│   ├── routers/                  # Route handlers (one per domain)
│   │   ├── auth.py               # /api/auth/*
│   │   ├── users.py              # /api/users/*
│   │   ├── accounts.py           # /api/accounts/*
│   │   ├── categories.py         # /api/categories/*
│   │   ├── transactions.py       # /api/transactions/*
│   │   ├── budgets.py            # /api/budgets/*
│   │   ├── savings.py            # /api/savings/*
│   │   ├── borrowed_lent.py      # /api/borrowed-lent/*
│   │   ├── receipts.py           # /api/receipts/*
│   │   ├── reports.py            # /api/reports/*
│   │   ├── import_data.py        # /api/import/*
│   │   └── sync.py               # /api/sync/*
│   │
│   ├── models/                   # SQLAlchemy ORM models
│   │   ├── base.py               # Declarative base, UUID mixin
│   │   ├── user.py
│   │   ├── account.py
│   │   ├── category.py
│   │   ├── transaction.py
│   │   ├── budget.py
│   │   ├── savings.py
│   │   ├── borrowed_lent.py
│   │   ├── receipt.py
│   │   └── audit_log.py
│   │
│   ├── schemas/                  # Pydantic request/response models
│   │   ├── auth.py
│   │   ├── user.py
│   │   ├── account.py
│   │   ├── transaction.py
│   │   ├── budget.py
│   │   ├── savings.py
│   │   ├── borrowed_lent.py
│   │   ├── receipt.py
│   │   └── reports.py
│   │
│   ├── services/                 # Business logic layer
│   │   ├── auth_service.py       # JWT, Argon2, session management
│   │   ├── transaction_service.py
│   │   ├── budget_service.py     # Budget vs spend calculations
│   │   ├── report_service.py     # PDF/Excel/CSV generation
│   │   ├── blob_service.py       # Vercel Blob integration
│   │   ├── import_service.py     # Bank statement CSV parsing
│   │   └── sync_service.py       # Offline queue reconciliation
│   │
│   ├── middleware/
│   │   ├── auth.py               # JWT verification middleware
│   │   ├── rate_limit.py         # slowapi rate limiting
│   │   └── audit.py              # Request audit logging
│   │
│   └── utils/
│       ├── currency.py           # INR helpers (paise conversions)
│       ├── date_utils.py
│       └── exceptions.py         # Custom HTTP exceptions
│
├── migrations/                   # Alembic migrations
│   ├── env.py
│   ├── script.py.mako
│   └── versions/
│       └── 0001_initial_schema.py
│
├── tests/                        # Pytest test suite
│   ├── conftest.py
│   ├── test_auth.py
│   ├── test_transactions.py
│   └── test_reports.py
│
├── alembic.ini
├── requirements.txt
└── vercel.json
```

### 3.2 FastAPI Application Factory

```python
# app/main.py

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.routers import (auth, users, accounts, categories,
                         transactions, budgets, savings,
                         borrowed_lent, receipts, reports,
                         import_data, sync)
from app.config import settings
from app.middleware.audit import AuditMiddleware

def create_app() -> FastAPI:
    app = FastAPI(
        title="FinTrack API",
        version="1.0.0",
        docs_url="/api/docs" if settings.DEBUG else None,
        redoc_url=None,
    )

    # CORS — allow only Vercel preview + production domains
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,   # e.g. ["https://fintrack.vercel.app"]
        allow_credentials=True,                 # required for cookies
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.add_middleware(AuditMiddleware)

    # Register routers
    for router in [auth, users, accounts, categories, transactions,
                   budgets, savings, borrowed_lent, receipts,
                   reports, import_data, sync]:
        app.include_router(router.router, prefix="/api")

    return app

app = create_app()
```

### 3.3 Vercel Functions Deployment Pattern

```
backend/
└── api/
    └── index.py        ← Single entry point for ALL routes
```

```python
# api/index.py

from app.main import app  # import the FastAPI app

# Vercel invokes this module as a Python WSGI/ASGI handler.
# The 'app' object is the ASGI application.
```

```json
// vercel.json (backend)
{
  "version": 2,
  "builds": [
    {
      "src": "api/index.py",
      "use": "@vercel/python",
      "config": { "maxLambdaSize": "50mb" }
    }
  ],
  "routes": [
    {
      "src": "/api/(.*)",
      "dest": "api/index.py"
    }
  ],
  "env": {
    "PYTHON_VERSION": "3.11"
  }
}
```

### 3.4 Serverless Considerations

| Concern               | Solution                                                           |
|-----------------------|--------------------------------------------------------------------|
| Cold starts           | Neon serverless driver avoids persistent connections being dropped |
| Connection exhaustion | pgBouncer pooler (transaction-mode), 1 pooled URL per function     |
| Stateless execution   | No in-memory state; all state in DB or cookies                     |
| Function timeout      | Vercel default 10s; long reports use streaming responses           |
| File upload           | Direct-to-Vercel-Blob via signed PUT URL; function only records URL|
| Background tasks      | Vercel Cron Jobs for recurring operations (see §7)                 |

```
Vercel Function lifecycle per request:

  Cold start (first req after idle):
  ┌─────────────────────────────────────────────────────────────┐
  │ 1. Python runtime init (~200-400ms)                         │
  │ 2. FastAPI app factory (import + middleware setup)          │
  │ 3. First DB connection established to pgBouncer             │
  │ 4. Request handled                                          │
  └─────────────────────────────────────────────────────────────┘

  Warm invocation (reused runtime container):
  ┌─────────────────────────────────────────────────────────────┐
  │ 1. Existing Python process handles request directly         │
  │ 2. pgBouncer connection may be reused                       │
  │ 3. Response in <100ms (simple CRUD)                         │
  └─────────────────────────────────────────────────────────────┘
```

### 3.5 Dependency Injection Pattern

```
Router → Service → Repository pattern:

  GET /api/transactions
       │
       ▼
  transactions.py router
       │  depends on: get_current_user (JWT check)
       │  depends on: get_async_session (DB session)
       │
       ▼
  transaction_service.py
       │  Applies business rules (ownership filter, pagination)
       │
       ▼
  SQLAlchemy async session
       │
       ▼
  Neon pgBouncer → Postgres
```

---

## 4. Database Layer

### 4.1 Neon PostgreSQL Architecture

```
Neon Project: fintrack
│
├── Main Branch (production)
│   └── Endpoint (read-write)
│       ├── Direct URL:  postgresql://user:pw@ep-xxx.ap-south-1.aws.neon.tech/fintrack
│       └── Pooled URL:  postgresql://user:pw@ep-xxx-pooler.ap-south-1.aws.neon.tech/fintrack
│
├── dev Branch (development)
│   └── Endpoint (read-write, forked from main)
│
└── staging Branch (staging)
    └── Endpoint (read-write, forked from main)
```

**Connection Strategy:**

| Use Case                            | Connection String       |
|-------------------------------------|-------------------------|
| Vercel Functions (serverless)       | Pooled (pgBouncer)      |
| Alembic migrations (long-lived)     | Direct (non-pooled)     |
| Local development                   | Direct (non-pooled)     |
| Read-heavy reports (future)         | Read replica (optional) |

### 4.2 SQLAlchemy Async Setup

```python
# app/database.py

from sqlalchemy.ext.asyncio import (
    create_async_engine, AsyncSession, async_sessionmaker
)
from app.config import settings

# asyncpg driver — required for async SQLAlchemy
engine = create_async_engine(
    settings.DATABASE_URL.replace("postgresql://", "postgresql+asyncpg://"),
    pool_pre_ping=True,
    pool_size=5,           # small pool — Vercel Functions are short-lived
    max_overflow=10,
    echo=settings.DEBUG,
)

AsyncSessionLocal = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,  # critical for async usage
)

async def get_async_session():
    """FastAPI dependency — yields a DB session per request."""
    async with AsyncSessionLocal() as session:
        try:
            yield session
            await session.commit()
        except Exception:
            await session.rollback()
            raise
        finally:
            await session.close()
```

### 4.3 Entity Relationship Overview

```
┌──────────────┐       ┌─────────────────┐       ┌────────────────┐
│    users     │──1:N──│    accounts     │──1:N──│  transactions  │
│              │       │  (bank/cash/    │       │  (income /     │
│  id (UUID)   │       │   wallet/cc)    │       │   expense)     │
│  email       │       │                 │       │                │
│  name        │       │  id (UUID)      │       │  id (UUID)     │
│  password    │       │  user_id FK     │       │  account_id FK │
└──────┬───────┘       │  balance        │       │  category_id   │
       │               └─────────────────┘       │  amount (paise)│
       │                                         └────────────────┘
       │
       ├──────────────────────────────────────────────────────────
       │
       │  ┌─────────────┐    ┌────────────────┐   ┌────────────────┐
       ├──│  categories  │    │    budgets      │   │  savings_goals │
       │  │  (default +  │    │  (monthly       │   │               │
       │  │   custom)    │    │   periods)      │   │  id (UUID)    │
       │  └─────────────┘    └────────────────┘   │  target_amount│
       │                                           └────────────────┘
       │
       │  ┌─────────────────┐    ┌────────────────────────────────┐
       └──│  borrowed_lent  │    │         receipts               │
          │  (I owe /       │    │  (Vercel Blob URLs)            │
          │   they owe me)  │    │                                │
          └─────────────────┘    └────────────────────────────────┘
```

### 4.4 Alembic Migration Workflow

```bash
# Generate a new migration (auto-detect model changes)
alembic revision --autogenerate -m "add_savings_contributions_table"

# Apply all pending migrations
alembic upgrade head

# Rollback one migration
alembic downgrade -1

# Show current migration state
alembic current

# View history
alembic history --verbose
```

**Migration on Deploy:**

```yaml
# In Vercel build command (backend project):
# "installCommand": "pip install -r requirements.txt"
# "buildCommand": "alembic upgrade head"
# "outputDirectory": "."
```

---

## 5. File Storage Architecture

### 5.1 Vercel Blob for Receipts

```
Receipt Upload Flow:

  Client                    FastAPI                 Vercel Blob
    │                          │                        │
    │  POST /api/receipts/     │                        │
    │  presign (multipart)     │                        │
    │─────────────────────────►│                        │
    │                          │  Request upload token  │
    │                          │───────────────────────►│
    │                          │  ← signed PUT URL      │
    │  ← { uploadUrl, blobId } │                        │
    │                          │                        │
    │  PUT <uploadUrl>         │                        │
    │  (file bytes directly)   │                        │
    │──────────────────────────┼───────────────────────►│
    │  ← 200 OK                │                        │
    │                          │                        │
    │  POST /api/receipts/     │                        │
    │  confirm { blobId }      │                        │
    │─────────────────────────►│                        │
    │                          │  Save receipt record   │
    │                          │  (blobId, txn_id)      │
    │  ← receipt record (JSON) │                        │
```

### 5.2 Receipt Access Control

```
Receipt Download Flow:

  Client                    FastAPI                 Vercel Blob
    │                          │                        │
    │  GET /api/receipts/:id   │                        │
    │─────────────────────────►│                        │
    │                          │  Verify user owns      │
    │                          │  this receipt          │
    │                          │                        │
    │                          │  Generate signed URL   │
    │                          │  (expires in 60 min)   │
    │                          │───────────────────────►│
    │                          │  ← signed download URL │
    │  ← { signedUrl }         │                        │
    │                          │                        │
    │  GET <signedUrl>         │                        │
    │──────────────────────────┼───────────────────────►│
    │  ← file bytes            │                        │
```

**Security rules:**
- Receipts stored in a **private** Vercel Blob store (not publicly accessible)
- All access is mediated via FastAPI (ownership check → signed URL)
- Signed URLs expire in 60 minutes
- File type validated (JPEG, PNG, PDF only) on upload
- Max size: 10 MB per receipt

---

## 6. Offline Architecture

### 6.1 Service Worker Strategy

```
┌────────────────────────────────────────────────────────────────────┐
│                      SERVICE WORKER (sw.ts)                        │
│                                                                    │
│  Cache Strategies:                                                 │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │  PRECACHE (install event)                                    │ │
│  │  - App shell: index.html                                     │ │
│  │  - Core JS/CSS bundles                                       │ │
│  │  - Icons and manifest                                        │ │
│  │  - Offline fallback page                                     │ │
│  └──────────────────────────────────────────────────────────────┘ │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │  RUNTIME CACHING                                             │ │
│  │                                                              │ │
│  │  GET /api/transactions/*  → StaleWhileRevalidate             │ │
│  │    (show cached, fetch fresh in background)                  │ │
│  │                                                              │ │
│  │  GET /api/accounts/*      → StaleWhileRevalidate             │ │
│  │  GET /api/categories/*    → CacheFirst (rarely changes)      │ │
│  │  GET /api/budgets/*       → NetworkFirst (must be current)   │ │
│  │                                                              │ │
│  │  Static assets (/assets/*) → CacheFirst                     │ │
│  │  Google Fonts              → CacheFirst                      │ │
│  └──────────────────────────────────────────────────────────────┘ │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────────┐ │
│  │  BACKGROUND SYNC                                             │ │
│  │                                                              │ │
│  │  Tag: 'fintrack-sync'                                        │ │
│  │  Trigger: when device comes back online                      │ │
│  │  Action: drain sync_queue from IndexedDB → POST /api/sync   │ │
│  └──────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────┘
```

### 6.2 Offline Mutation Flow

```
User adds a transaction while OFFLINE:

  ┌──────────────────────────────────────────────────────────────┐
  │                                                              │
  │  1. User fills AddTransactionPage, taps "Save"              │
  │                                                              │
  │  2. useOfflineSync hook intercepts:                          │
  │       networkStatus === 'offline'? → YES                     │
  │                                                              │
  │  3. Generate a temporary UUID (temp_id) for the record       │
  │                                                              │
  │  4. Write to Dexie IndexedDB:                                │
  │       db.cached_transactions.add({                           │
  │         ...transactionData,                                  │
  │         id: temp_id,                                         │
  │         synced: false,                                        │
  │       })                                                     │
  │                                                              │
  │  5. Write to Dexie sync_queue:                               │
  │       db.sync_queue.add({                                    │
  │         operation: 'CREATE',                                 │
  │         entity: 'transaction',                               │
  │         payload: { ...transactionData },                     │
  │         temp_id,                                             │
  │         created_at: now(),                                   │
  │       })                                                     │
  │                                                              │
  │  6. Optimistic UI update (Zustand syncStore: pendingOps++)   │
  │                                                              │
  │  7. <SyncStatusBadge> shows "3 pending changes"             │
  │                                                              │
  └──────────────────────────────────────────────────────────────┘

  Device comes ONLINE:

  ┌──────────────────────────────────────────────────────────────┐
  │                                                              │
  │  1. Browser fires 'online' event                             │
  │                                                              │
  │  2. Service Worker receives sync event (tag: 'fintrack-sync')│
  │                                                              │
  │  3. SW calls POST /api/sync/push with batched queue items    │
  │                                                              │
  │  4. FastAPI sync router:                                     │
  │       - Deduplication check (idempotency keys)              │
  │       - Apply each CREATE/UPDATE/DELETE in order             │
  │       - Return { succeeded: [...], failed: [...] }           │
  │                                                              │
  │  5. SW updates IndexedDB:                                    │
  │       - Remove successful items from sync_queue              │
  │       - Replace temp_id with real server UUID                │
  │       - Mark synced: true                                    │
  │                                                              │
  │  6. TanStack Query invalidated → UI refreshed with server    │
  │     data                                                     │
  │                                                              │
  │  7. <SyncStatusBadge> shows "✓ Synced" or "⚠ 1 failed"     │
  │                                                              │
  └──────────────────────────────────────────────────────────────┘
```

### 6.3 Dexie.js Schema

```typescript
// src/db/fintrackDB.ts

import Dexie, { Table } from 'dexie';
import type { CachedTransaction, CachedAccount, SyncQueueItem } from './models';

class FinTrackDB extends Dexie {
  cached_transactions!: Table<CachedTransaction>;
  cached_accounts!:     Table<CachedAccount>;
  cached_categories!:   Table<CachedCategory>;
  cached_budgets!:      Table<CachedBudget>;
  sync_queue!:          Table<SyncQueueItem>;
  user_preferences!:    Table<UserPreference>;

  constructor() {
    super('FinTrackDB');
    this.version(1).stores({
      cached_transactions: 'id, account_id, type, date, synced',
      cached_accounts:     'id, type',
      cached_categories:   'id, type',
      cached_budgets:      'id, period_start',
      sync_queue:          '++localId, entity, operation, created_at',
      user_preferences:    'key',
    });
  }
}

export const db = new FinTrackDB();
```

### 6.4 Network Status Detection

```typescript
// src/hooks/useNetworkStatus.ts

export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  useEffect(() => {
    const handleOnline  = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online',  handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online',  handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return { isOnline };
}
```

---

## 7. CI/CD Pipeline

### 7.1 GitHub → Vercel Pipeline

```
Developer workstation
        │
        │  git push origin feature/xxx
        ▼
┌───────────────────┐
│    GitHub         │
│                   │
│  ┌─────────────┐  │
│  │  PR opened  │  │
│  └──────┬──────┘  │
│         │         │
│  ┌──────▼──────┐  │
│  │  CI Checks  │  │      ← GitHub Actions
│  │  (optional) │  │
│  │  - Lint     │  │
│  │  - Tests    │  │
│  │  - Type     │  │
│  │    check    │  │
│  └──────┬──────┘  │
│         │         │
│  ┌──────▼──────┐  │
│  │ Vercel Bot  │  │      ← Auto PR comment with preview URL
│  │ Preview     │  │
│  │ Deploy      │  │
│  └─────────────┘  │
└───────────────────┘
        │
        │  PR merged to main
        ▼
┌───────────────────┐      ┌────────────────────────────────────┐
│    GitHub main    │      │          Vercel                    │
│                   │      │                                    │
│  push event ─────┼─────►│  Frontend project build:           │
│                   │      │    pnpm install                    │
│                   │      │    pnpm run build  (Vite)         │
│                   │      │    Deploy to CDN edge              │
│                   │      │                                    │
│                   │      │  Backend project build:            │
│                   │      │    pip install -r requirements.txt │
│                   │      │    alembic upgrade head            │
│                   │      │    Deploy as Python Functions      │
│                   │      │                                    │
│                   │      │  → Production URL live             │
└───────────────────┘      └────────────────────────────────────┘
```

### 7.2 Vercel Project Configuration

**Frontend (vercel.json):**
```json
{
  "framework": "vite",
  "buildCommand": "pnpm run build",
  "outputDirectory": "dist",
  "rewrites": [
    { "source": "/((?!api/).*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/sw.js",
      "headers": [
        { "key": "Cache-Control", "value": "no-cache" },
        { "key": "Service-Worker-Allowed", "value": "/" }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" },
        { "key": "X-Frame-Options", "value": "DENY" },
        { "key": "Referrer-Policy", "value": "strict-origin-when-cross-origin" }
      ]
    }
  ]
}
```

**Backend (vercel.json):**
```json
{
  "version": 2,
  "builds": [
    {
      "src": "api/index.py",
      "use": "@vercel/python",
      "config": { "maxLambdaSize": "50mb" }
    }
  ],
  "routes": [
    { "src": "/api/(.*)", "dest": "api/index.py" }
  ],
  "crons": [
    {
      "path": "/api/cron/process-recurring",
      "schedule": "0 0 * * *"
    },
    {
      "path": "/api/cron/cleanup-sync-queue",
      "schedule": "0 2 * * 0"
    }
  ]
}
```

### 7.3 Branch → Environment Mapping

| Git Branch | Vercel Environment | Neon Branch    | Purpose                       |
|------------|--------------------|----------------|-------------------------------|
| `main`     | Production         | `main`         | Live app — real user data     |
| `staging`  | Preview (pinned)   | `staging`      | Pre-production testing        |
| `feature/*`| Preview (auto)     | `dev`          | PR review — ephemeral         |
| `fix/*`    | Preview (auto)     | `dev`          | Bug fix review                |

---

## 8. Environment Configuration

### 8.1 Frontend Environment Variables

```bash
# .env.development  (local dev — not committed)
VITE_API_BASE_URL=http://localhost:8000
VITE_APP_ENV=development

# .env.production   (Vercel — set in Vercel dashboard)
VITE_API_BASE_URL=https://api.fintrack.app
VITE_APP_ENV=production
VITE_SENTRY_DSN=https://xxx@sentry.io/yyy   # optional error tracking
```

> **Note:** `VITE_` prefix is required for Vite to expose variables to client code. Never put secrets with this prefix — they will be bundled into client JS.

### 8.2 Backend Environment Variables

```bash
# Required — set in Vercel dashboard (encrypted at rest)

# Database
DATABASE_URL=postgresql://user:pass@ep-xxx-pooler.ap-south-1.aws.neon.tech/fintrack?sslmode=require
DATABASE_URL_DIRECT=postgresql://user:pass@ep-xxx.ap-south-1.aws.neon.tech/fintrack?sslmode=require

# Auth
JWT_SECRET_KEY=<256-bit random hex>
JWT_ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=15
REFRESH_TOKEN_EXPIRE_DAYS=30

# Cookies
COOKIE_DOMAIN=.fintrack.app     # leading dot = all subdomains
COOKIE_SECURE=true              # HTTPS only in production
COOKIE_SAMESITE=lax

# Vercel Blob
BLOB_READ_WRITE_TOKEN=vercel_blob_rw_xxx

# CORS
CORS_ORIGINS=["https://fintrack.vercel.app","https://fintrack.app"]

# App
DEBUG=false
LOG_LEVEL=INFO
ENVIRONMENT=production

# Rate limiting
RATE_LIMIT_DEFAULT=100/minute   # per IP
RATE_LIMIT_AUTH=10/minute       # stricter for auth endpoints
```

### 8.3 Configuration Class (Pydantic Settings)

```python
# app/config.py

from pydantic_settings import BaseSettings
from functools import lru_cache

class Settings(BaseSettings):
    # Database
    DATABASE_URL: str
    DATABASE_URL_DIRECT: str = ""  # optional for migrations

    # Auth
    JWT_SECRET_KEY: str
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 30

    # Cookies
    COOKIE_DOMAIN: str = "localhost"
    COOKIE_SECURE: bool = False      # True in production
    COOKIE_SAMESITE: str = "lax"

    # Blob
    BLOB_READ_WRITE_TOKEN: str

    # CORS
    CORS_ORIGINS: list[str] = ["http://localhost:5173"]

    # App
    DEBUG: bool = False
    LOG_LEVEL: str = "INFO"
    ENVIRONMENT: str = "development"

    class Config:
        env_file = ".env"
        case_sensitive = True

@lru_cache()
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
```

### 8.4 Local Development Setup

```bash
# 1. Clone repository
git clone https://github.com/<user>/fin-track.git
cd fin-track

# 2. Frontend setup
cd frontend
pnpm install
cp .env.example .env.development
pnpm run dev               # http://localhost:5173

# 3. Backend setup (separate terminal)
cd backend
python -m venv .venv
.venv\Scripts\activate     # Windows
pip install -r requirements.txt
cp .env.example .env

# 4. Run migrations
alembic upgrade head

# 5. Start FastAPI dev server
uvicorn app.main:app --reload --port 8000

# 6. (Optional) Neon local proxy
npx @neondatabase/local    # Runs local Postgres that mimics Neon
```

---

## 9. Security Architecture

### 9.1 Authentication Flow

```
Login Flow:
  ┌────────┐  POST /api/auth/login  ┌─────────────┐
  │ Client │───────────────────────►│  FastAPI    │
  │        │  { email, password }   │  Auth Router│
  │        │                        │             │
  │        │                        │  Argon2id   │
  │        │                        │  verify pw  │
  │        │                        │             │
  │        │◄───────────────────────│  Set-Cookie:│
  │        │  200 OK + user profile │  refresh_tk │
  │        │                        │  (httpOnly) │
  │        │  access_token (body)   │             │
  └────────┘                        └─────────────┘

      │
      │  Client stores access_token in Zustand (memory only)
      │  Sends as: Authorization: Bearer <token>  on each API request
      │
      │  On 401: auto-refresh using the httpOnly cookie
      │  On refresh 401: redirect to /login
```

### 9.2 Security Layers Summary

| Layer      | Control                              | Implementation                     |
|------------|--------------------------------------|-------------------------------------|
| Transport  | HTTPS everywhere                     | Vercel enforces TLS                 |
| Auth       | JWT (15 min) + Refresh (30 days)     | Argon2id hashing, httpOnly cookies  |
| AuthZ      | Row-level ownership filter           | SQLAlchemy `.filter(user_id == me)` |
| Input      | Schema validation                    | Pydantic v2 strict mode             |
| SQL        | Parameterized queries                | SQLAlchemy ORM (no raw SQL)         |
| XSS        | React auto-escape + CSP headers      | Vercel headers config               |
| CSRF       | SameSite=Lax + custom header check   | `X-Requested-With: XMLHttpRequest`  |
| Files      | MIME validation, size limits         | python-magic, 10 MB cap             |
| Rate limit | IP-based throttling                  | slowapi (limits per route)          |
| Audit      | All mutations logged                 | AuditMiddleware → audit_logs table  |

---

## 10. Performance Architecture

### 10.1 Frontend Performance Targets

| Metric                    | Target     | Strategy                                           |
|---------------------------|------------|----------------------------------------------------|
| First Contentful Paint    | < 1.5s     | CDN edge serving, preloaded critical CSS           |
| Time to Interactive       | < 3.0s     | Code splitting, lazy routes, SW precache           |
| Lighthouse PWA Score      | ≥ 90       | Manifest, SW, HTTPS, offline page                  |
| Lighthouse Performance    | ≥ 85       | Bundle analysis, image optimisation                |
| Bundle size (initial)     | < 200 KB   | Tree-shaking, dynamic imports                      |
| API response (CRUD)       | < 300ms    | pgBouncer pooling, indexed queries                 |

### 10.2 Bundle Optimisation Strategy

```
Vite build output (target):

  dist/
  ├── index.html
  ├── assets/
  │   ├── index-[hash].js        ~80 KB   (app shell + router)
  │   ├── vendor-react-[hash].js ~45 KB   (React + React DOM)
  │   ├── vendor-charts-[hash].js ~60 KB  (Recharts — lazy)
  │   ├── page-dashboard-[hash].js         (lazy)
  │   ├── page-transactions-[hash].js      (lazy)
  │   └── ...other page chunks             (lazy)
  └── sw.js                               (Service Worker)

Vite config — manual chunks:
  build.rollupOptions.output.manualChunks:
    'vendor-react': ['react', 'react-dom', 'react-router-dom']
    'vendor-query': ['@tanstack/react-query']
    'vendor-charts': ['recharts']
    'vendor-dexie': ['dexie']
```

### 10.3 Database Query Performance

```sql
-- Key indexes for FinTrack query patterns:

-- Transactions: most common filter — by user + date range
CREATE INDEX idx_transactions_user_date
  ON transactions (account_id, date DESC)
  INCLUDE (amount, type, category_id, description);

-- Transactions: category reporting
CREATE INDEX idx_transactions_category
  ON transactions (category_id, date DESC);

-- Budgets: active budget lookup
CREATE INDEX idx_budgets_user_period
  ON budgets (user_id, period_start, period_end);

-- Borrowed/Lent: unsettled items for a user
CREATE INDEX idx_borrowed_lent_user_settled
  ON borrowed_lent (user_id, settled, due_date);

-- Sync queue: pending ops per user (online-sync drain)
CREATE INDEX idx_sync_queue_user_pending
  ON sync_queue (user_id, synced_at)
  WHERE synced_at IS NULL;
```

---

## Appendix A: Directory Layout (Monorepo)

```
fin-track/                        ← Repo root
├── frontend/                     ← React + Vite PWA
│   ├── src/
│   ├── public/
│   ├── sw.ts
│   ├── vite.config.ts
│   └── package.json
│
├── backend/                      ← FastAPI + Vercel Functions
│   ├── api/
│   │   └── index.py
│   ├── app/
│   ├── migrations/
│   ├── tests/
│   ├── requirements.txt
│   └── vercel.json
│
├── docs/                         ← All documentation
│   ├── IDEA.md
│   ├── REQUIREMENTS.md
│   ├── ARCHITECTURE.md           ← this file
│   ├── DATABASE.md
│   ├── API_DESIGN.md
│   ├── SECURITY.md
│   ├── DEPLOYMENT.md
│   ├── TESTING.md
│   └── PLANNING.md
│
├── .github/
│   └── workflows/
│       └── ci.yml                ← GitHub Actions (lint, test, type-check)
│
└── README.md
```

## Appendix B: Key Architectural Decisions

| Decision                          | Choice                      | Rationale                                                              |
|-----------------------------------|-----------------------------|------------------------------------------------------------------------|
| Monorepo vs Polyrepo              | Monorepo                    | Shared types, single PR review, simpler CI                             |
| SPA vs SSR vs SSG                 | SPA (Vite)                  | PWA requirement; SSR adds server cost; pure client for offline-first   |
| REST vs GraphQL                   | REST                        | Simpler for mobile-first CRUD; GraphQL overhead not justified          |
| UUID vs Serial IDs                | UUID v4                     | Offline-generated IDs avoid conflicts when syncing                     |
| Paise vs Decimal for amounts      | Integer (paise)             | No floating-point rounding errors; ₹1 = 100 paise                     |
| Soft delete vs Hard delete        | Soft delete (`deleted_at`)  | Audit trail, sync conflict resolution, data recovery                   |
| Session tokens vs JWT             | JWT + refresh cookie        | Stateless functions; refresh cookie enables rotation                   |
| IndexedDB library                 | Dexie.js                    | TypeScript-first, composable queries, reactive live queries            |
| Service Worker tooling            | Workbox (via vite-pwa)      | Production-grade caching strategies, background sync built-in          |

---

*This document reflects the architecture as of November 2026 (Phase 1 — Design). It will be updated as implementation decisions are refined.*
