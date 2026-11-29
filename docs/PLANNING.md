# FinTrack — Project Development Plan

> **Project:** FinTrack — Personal Finance & Expense Management PWA  
> **Target Users:** Indian individuals, freelancers, and small families  
> **Currency:** INR (₹)  
> **Stack:** React + TypeScript + Vite · FastAPI · Neon PostgreSQL · Vercel  
> **Document Version:** 1.0  
> **Last Updated:** 2026-11-29  
> **Status:** Phase 1 — In Progress

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Phase Overview Table](#phase-overview-table)
3. [Phase Detail Sections](#phase-detail-sections)
   - [Phase 1 — Requirements & Design](#phase-1--requirements--design)
   - [Phase 2 — Project Setup & Infrastructure](#phase-2--project-setup--infrastructure)
   - [Phase 3 — Backend Core](#phase-3--backend-core)
   - [Phase 4 — Frontend Core](#phase-4--frontend-core)
   - [Phase 5 — Advanced Features](#phase-5--advanced-features)
   - [Phase 6 — Offline PWA](#phase-6--offline-pwa)
   - [Phase 7 — Import/Export & File Handling](#phase-7--importexport--file-handling)
   - [Phase 8 — Testing, Polish & Production Deploy](#phase-8--testing-polish--production-deploy)
4. [Phase Dependencies](#phase-dependencies)
5. [Risk Register](#risk-register)
6. [Technology Decisions Log](#technology-decisions-log)
7. [Definition of Done](#definition-of-done)
8. [Milestone Checklist](#milestone-checklist)
9. [Post-Launch Roadmap](#post-launch-roadmap)

---

## Executive Summary

FinTrack is an offline-first personal finance Progressive Web App designed for Indian users who want a unified, INR-native tracker for income, expenses, accounts, budgets, savings goals, and borrowed/lent money — all without paying for a subscription or cloud hosting.

The project is structured across **8 sequential-but-overlapping development phases** spanning approximately **14–18 weeks** of solo or small-team development. Each phase builds on the last, with clear deliverables, definitions of done, and dependency gates before the next phase begins.

### Key Success Criteria

| Criterion | Target |
|-----------|--------|
| Lighthouse PWA Score | ≥ 90 |
| Offline functionality | Full CRUD from cache |
| API response time (p95) | < 500 ms |
| Backend test coverage | ≥ 80 % |
| Deployment cost | ₹0 (Vercel + Neon free tier) |
| Time to first meaningful paint | < 2 s on 4G |
| Accessibility | WCAG 2.1 AA |

---

## Phase Overview Table

| # | Phase | Focus Area | Duration | Start Week | Status |
|---|-------|-----------|----------|------------|--------|
| 1 | Requirements & Design | Planning, documentation, design system | 1–2 weeks | Week 1 | 🟡 In Progress |
| 2 | Project Setup & Infrastructure | Repo, CI/CD, tooling, Neon DB, Vercel | 1 week | Week 2 | ⬜ Pending |
| 3 | Backend Core | Auth, accounts, categories, transactions API | 3 weeks | Week 3 | ⬜ Pending |
| 4 | Frontend Core | Dashboard, transaction UI, routing, state | 3 weeks | Week 6 | ⬜ Pending |
| 5 | Advanced Features | Budgets, savings, borrowed/lent, reports | 3 weeks | Week 9 | ⬜ Pending |
| 6 | Offline PWA | Service workers, IndexedDB, sync engine | 2 weeks | Week 12 | ⬜ Pending |
| 7 | Import/Export & Files | Bank statement import, PDF/Excel reports, receipts | 1–2 weeks | Week 14 | ⬜ Pending |
| 8 | Testing, Polish & Deploy | Full test suite, bug fixes, production launch | 2 weeks | Week 15 | ⬜ Pending |

> **Total estimated duration:** 14–18 weeks (flexible; some phases overlap)

---

## Phase Detail Sections

---

### Phase 1 — Requirements & Design

**Duration:** Weeks 1–2  
**Status:** 🟡 In Progress

#### Objectives

- Fully define what FinTrack will do before writing a single line of application code.
- Produce reference documentation that all future phases will use as the source of truth.
- Establish the visual design language and component library decisions.
- Align the technology stack and document the rationale for each choice.

#### Tasks

| # | Task | Owner | Priority |
|---|------|-------|----------|
| 1.1 | Write `docs/IDEA.md` — vision, mission, value props | Solo dev | P0 |
| 1.2 | Write `docs/REQUIREMENTS.md` — all functional & NFRs | Solo dev | P0 |
| 1.3 | Write `docs/ARCHITECTURE.md` — system & component design | Solo dev | P0 |
| 1.4 | Write `docs/DATABASE.md` — full schema, SQL, relationships | Solo dev | P0 |
| 1.5 | Write `docs/API_DESIGN.md` — all endpoints, request/response | Solo dev | P0 |
| 1.6 | Write `docs/UI_UX.md` — wireframes, component hierarchy | Solo dev | P1 |
| 1.7 | Write `docs/SECURITY.md` — auth flow, OWASP mitigations | Solo dev | P0 |
| 1.8 | Write `docs/DEPLOYMENT.md` — Vercel + Neon strategy | Solo dev | P1 |
| 1.9 | Write `docs/TESTING.md` — testing pyramid and strategy | Solo dev | P1 |
| 1.10 | Write `docs/PLANNING.md` — this document | Solo dev | P1 |
| 1.11 | Select Figma/Penpot component library or Tailwind preset | Solo dev | P2 |
| 1.12 | Define color palette, typography, spacing tokens | Solo dev | P2 |
| 1.13 | Sketch wireframes for 5 key screens (dashboard, add transaction, reports, budget, settings) | Solo dev | P2 |
| 1.14 | Finalize feature scope: v1.0 vs post-launch | Solo dev | P0 |

#### Deliverables

- `docs/IDEA.md` ✅
- `docs/REQUIREMENTS.md` ✅
- `docs/ARCHITECTURE.md` ✅
- `docs/DATABASE.md` ✅
- `docs/API_DESIGN.md` ✅
- `docs/UI_UX.md` ✅
- `docs/SECURITY.md` ✅
- `docs/DEPLOYMENT.md` ✅
- `docs/TESTING.md` ✅
- `docs/PLANNING.md` ✅ (this file)
- Design tokens documented
- Feature scope locked

#### Definition of Done

- All 10 documentation files committed to `main`
- Design tokens defined (colors, fonts, spacing)
- Tech stack finalized and decisions logged
- No open "blocking" questions in REQUIREMENTS.md
- Phase 2 can begin without returning to Phase 1

---

### Phase 2 — Project Setup & Infrastructure

**Duration:** Week 2–3  
**Status:** ⬜ Pending  
**Depends on:** Phase 1 complete (documentation locked)

#### Objectives

- Bootstrap the monorepo with working frontend and backend skeletons.
- Wire up CI/CD (GitHub Actions → Vercel) with preview deployments.
- Provision Neon database and run the initial migration.
- Set up all developer tooling (linting, formatting, pre-commit hooks).

#### Tasks

| # | Task | Priority |
|---|------|----------|
| 2.1 | Initialise GitHub repository with monorepo structure `/frontend` + `/backend` | P0 |
| 2.2 | Scaffold Vite + React + TypeScript frontend (`pnpm create vite`) | P0 |
| 2.3 | Scaffold FastAPI backend with uv / poetry | P0 |
| 2.4 | Configure ESLint + Prettier for frontend | P1 |
| 2.5 | Configure Ruff + Black for backend | P1 |
| 2.6 | Set up Husky + lint-staged pre-commit hooks | P1 |
| 2.7 | Write `frontend/vercel.json` and `backend/vercel.json` | P0 |
| 2.8 | Connect GitHub repo to Vercel (auto-deploy on `main`) | P0 |
| 2.9 | Provision Neon project and database via Vercel Marketplace integration | P0 |
| 2.10 | Write initial Alembic migration (`001_initial_schema.py`) with all tables | P0 |
| 2.11 | Run migration against Neon dev branch | P0 |
| 2.12 | Configure environment variable groups (dev / preview / prod) in Vercel | P0 |
| 2.13 | Set up Vercel Blob bucket (private) for receipt storage | P1 |
| 2.14 | Add GitHub Actions workflow for backend Pytest on PR | P1 |
| 2.15 | Add `README.md` with local dev quick-start | P2 |
| 2.16 | Verify frontend "Hello World" deploys to Vercel preview URL | P0 |
| 2.17 | Verify backend `/api/health` returns `{"status":"ok"}` on Vercel | P0 |
| 2.18 | Set up Neon branching strategy (main + dev branch) | P1 |

#### Deliverables

- Working monorepo with `/frontend` and `/backend`
- Frontend skeleton deployed to Vercel (preview)
- Backend `GET /api/health` endpoint live on Vercel Functions
- Neon database provisioned with full schema via Alembic
- CI/CD pipeline active on GitHub
- All environment variables configured in Vercel dashboard
- Developer onboarding `README.md`

#### Definition of Done

- `main` branch deploys automatically to Vercel without errors
- PRs get preview deployments
- `/api/health` returns 200 on the preview URL
- Neon migration `001` applied successfully to dev branch
- Linting passes on frontend and backend
- Local dev can run frontend + backend without Docker

---

### Phase 3 — Backend Core

**Duration:** Weeks 3–5 (3 weeks)  
**Status:** ⬜ Pending  
**Depends on:** Phase 2 complete (infra live, schema migrated)

#### Objectives

- Implement all authentication flows (register, login, JWT, refresh, logout).
- Build CRUD APIs for Accounts, Categories, and Transactions (the financial core).
- Apply row-level security so users only access their own data.
- Achieve ≥ 80% test coverage on business logic.

#### Tasks

**Authentication Module**

| # | Task | Priority |
|---|------|----------|
| 3.1 | Implement `POST /api/auth/register` with Argon2id password hashing | P0 |
| 3.2 | Implement `POST /api/auth/login` returning JWT access token + httpOnly refresh cookie | P0 |
| 3.3 | Implement `POST /api/auth/refresh` to issue new access token from refresh cookie | P0 |
| 3.4 | Implement `POST /api/auth/logout` (invalidate refresh token in DB) | P0 |
| 3.5 | JWT middleware — verify token, extract user, attach to request state | P0 |
| 3.6 | Account lockout after 5 failed login attempts (1-hour lock) | P1 |
| 3.7 | Write Pytest tests for all auth endpoints | P0 |

**Accounts Module**

| # | Task | Priority |
|---|------|----------|
| 3.8 | `GET /api/accounts` — list user's accounts | P0 |
| 3.9 | `POST /api/accounts` — create account (bank, cash, wallet, credit card) | P0 |
| 3.10 | `PUT /api/accounts/{id}` — update account | P0 |
| 3.11 | `DELETE /api/accounts/{id}` — soft delete | P0 |
| 3.12 | Auto-compute account balance from transactions (or store running balance) | P1 |
| 3.13 | Write Pytest tests for account endpoints | P0 |

**Categories Module**

| # | Task | Priority |
|---|------|----------|
| 3.14 | Seed default categories (Food, Transport, Utilities, etc.) on new user creation | P0 |
| 3.15 | `GET /api/categories` — list (system + user custom) | P0 |
| 3.16 | `POST /api/categories` — create custom category | P1 |
| 3.17 | `PUT/DELETE /api/categories/{id}` — update/soft-delete custom categories | P1 |

**Transactions Module**

| # | Task | Priority |
|---|------|----------|
| 3.18 | `POST /api/transactions` — create income or expense | P0 |
| 3.19 | `GET /api/transactions` — paginated list with filters (date range, category, account, type, search) | P0 |
| 3.20 | `GET /api/transactions/{id}` — single transaction detail | P0 |
| 3.21 | `PUT /api/transactions/{id}` — update transaction | P0 |
| 3.22 | `DELETE /api/transactions/{id}` — soft delete | P0 |
| 3.23 | Recurring transaction support (daily/weekly/monthly/yearly) | P1 |
| 3.24 | Update account balance on transaction create/update/delete | P0 |
| 3.25 | Write comprehensive Pytest tests for transactions | P0 |

**General Backend Tasks**

| # | Task | Priority |
|---|------|----------|
| 3.26 | Global exception handler (standardised error responses) | P0 |
| 3.27 | Request/response logging middleware | P1 |
| 3.28 | Rate limiting with `slowapi` (60 req/min per IP) | P1 |
| 3.29 | CORS configuration (Vercel frontend domains only) | P0 |
| 3.30 | Pydantic v2 schemas for all request/response bodies | P0 |
| 3.31 | SQLAlchemy async session management | P0 |
| 3.32 | Database connection pooling (pgBouncer via Neon pooled URL) | P0 |
| 3.33 | Alembic migration `002` for any schema adjustments from Phase 1 | P1 |

#### Deliverables

- Working auth system (JWT + refresh cookie)
- Accounts CRUD API
- Categories API with seeded defaults
- Transactions API (full CRUD + pagination + filters)
- Backend test suite with ≥ 80% coverage on auth, accounts, transactions
- API documented and testable via `/docs` (FastAPI Swagger UI)

#### Definition of Done

- All listed endpoints return correct status codes and bodies
- Row-level security enforced: `user_id` filter on every query
- Pytest suite passes in CI
- No plaintext passwords in DB (Argon2id)
- Rate limiting active
- CORS blocks requests from non-Vercel origins in production

---

### Phase 4 — Frontend Core

**Duration:** Weeks 6–8 (3 weeks)  
**Status:** ⬜ Pending  
**Depends on:** Phase 3 complete (backend APIs live)

#### Objectives

- Build the primary user interface: dashboard, authentication screens, transaction management.
- Wire up Zustand for global state and TanStack Query for server-state caching.
- Implement React Router v6 routing with protected routes.
- Establish the Tailwind-based design system (components, tokens).

#### Tasks

**Design System & Layout**

| # | Task | Priority |
|---|------|----------|
| 4.1 | Configure Tailwind CSS v4 + design tokens (colors, typography, spacing) | P0 |
| 4.2 | Build `AppLayout` component (sidebar navigation, top bar, mobile bottom nav) | P0 |
| 4.3 | Build reusable UI components: `Button`, `Input`, `Select`, `Modal`, `Toast`, `Badge`, `Card`, `Table`, `Spinner` | P0 |
| 4.4 | Build `CurrencyDisplay` component (always formats as ₹X,XX,XXX.XX) | P0 |
| 4.5 | Build `DatePicker` with Indian locale (DD/MM/YYYY) | P0 |
| 4.6 | Implement dark/light mode toggle (stored in localStorage) | P2 |

**Authentication Screens**

| # | Task | Priority |
|---|------|----------|
| 4.7 | `LoginPage` — email + password form with validation | P0 |
| 4.8 | `RegisterPage` — name, email, password, confirm password | P0 |
| 4.9 | Auth state in Zustand (`useAuthStore`) with access token + user info | P0 |
| 4.10 | TanStack Query `useMutation` hooks for login / register / logout | P0 |
| 4.11 | Protected route wrapper (`<RequireAuth>`) redirecting unauthenticated users | P0 |
| 4.12 | Auto-refresh access token before expiry (axios interceptor) | P0 |

**Dashboard**

| # | Task | Priority |
|---|------|----------|
| 4.13 | `DashboardPage` — net worth, monthly income vs expense, recent transactions | P0 |
| 4.14 | `AccountsSummaryCard` — list all accounts with balances | P0 |
| 4.15 | `MonthlyOverviewChart` — bar chart (Recharts) income vs expense last 6 months | P1 |
| 4.16 | `CategoryBreakdownChart` — pie/donut chart for top spending categories | P1 |
| 4.17 | `RecentTransactionsList` — last 10 transactions with quick-filter | P0 |
| 4.18 | `QuickAddFAB` — floating action button to open add-transaction modal | P0 |

**Transactions UI**

| # | Task | Priority |
|---|------|----------|
| 4.19 | `TransactionsPage` — full paginated list with filter sidebar | P0 |
| 4.20 | Filters: date range, type (income/expense), category, account, min/max amount, search text | P0 |
| 4.21 | `AddTransactionModal` — form for income or expense with account selection | P0 |
| 4.22 | `EditTransactionModal` — prefilled form | P0 |
| 4.23 | Delete transaction with confirmation dialog | P0 |
| 4.24 | Infinite scroll or pagination (25 items per page) | P1 |
| 4.25 | Receipt thumbnail in transaction row (if attached) | P2 |

**Accounts UI**

| # | Task | Priority |
|---|------|----------|
| 4.26 | `AccountsPage` — list of all accounts with type icons, running balance | P0 |
| 4.27 | `AddAccountModal` / `EditAccountModal` | P0 |
| 4.28 | Account detail drill-down — transactions filtered by account | P1 |

**Categories UI**

| # | Task | Priority |
|---|------|----------|
| 4.29 | `CategoriesPage` or `SettingsCategories` tab | P1 |
| 4.30 | Add / edit / delete custom categories with icon and colour picker | P1 |

**Routing**

| # | Task | Priority |
|---|------|----------|
| 4.31 | Configure React Router v6 with `createBrowserRouter` and lazy-loaded pages | P0 |
| 4.32 | 404 page and error boundary | P1 |

#### Deliverables

- Complete Tailwind design system with reusable component library
- Auth screens (login, register) functional against live backend
- Dashboard with net worth, charts, and recent transactions
- Transactions page with full CRUD and filters
- Accounts page with CRUD
- React Router routing with protected routes

#### Definition of Done

- All pages render without console errors
- TanStack Query caches server state; mutations invalidate relevant queries
- Forms validated client-side with Zod + react-hook-form
- Responsive on mobile (375 px) and desktop (1440 px)
- Lighthouse performance score ≥ 80 (pre-PWA)
- No `any` TypeScript types (strict mode enabled)

---

### Phase 5 — Advanced Features

**Duration:** Weeks 9–11 (3 weeks)  
**Status:** ⬜ Pending  
**Depends on:** Phase 4 (frontend core working end-to-end)

#### Objectives

- Implement the differentiating features: budgets, savings goals, borrowed/lent tracking, and reports.
- Build the reports and statements module (summary, category breakdown, printable PDF).

#### Tasks

**Budgets Module**

| # | Task | Priority |
|---|------|----------|
| 5.1 | Backend: `POST/GET/PUT/DELETE /api/budgets` | P0 |
| 5.2 | Budget progress endpoint: `GET /api/budgets/{id}/progress` (spent vs limit) | P0 |
| 5.3 | Frontend: `BudgetsPage` — list all budgets with progress bars | P0 |
| 5.4 | `AddBudgetModal` — set category, monthly limit, period | P0 |
| 5.5 | Budget over-limit alert (banner on dashboard when > 90% spent) | P1 |
| 5.6 | Budget history by month | P2 |

**Savings Goals Module**

| # | Task | Priority |
|---|------|----------|
| 5.7 | Backend: `POST/GET/PUT/DELETE /api/savings` | P0 |
| 5.8 | Contribute to goal: `POST /api/savings/{id}/contribute` | P0 |
| 5.9 | Frontend: `SavingsPage` — goal cards with progress, target date | P0 |
| 5.10 | `AddSavingsGoalModal` — name, target amount, deadline, linked account | P0 |
| 5.11 | Goal completion celebration animation | P2 |

**Borrowed / Lent Module**

| # | Task | Priority |
|---|------|----------|
| 5.12 | Backend: `POST/GET/PUT/DELETE /api/borrowed-lent` | P0 |
| 5.13 | Mark as settled: `POST /api/borrowed-lent/{id}/settle` | P0 |
| 5.14 | Frontend: `BorrowedLentPage` — tabs for "I Owe" vs "Owed to Me" | P0 |
| 5.15 | Add entry: person name, amount, date, description, type (borrowed/lent) | P0 |
| 5.16 | Settlement history with settle date and notes | P1 |
| 5.17 | Overdue indicator (past due date, unsettled) | P1 |

**Reports & Statements**

| # | Task | Priority |
|---|------|----------|
| 5.18 | Backend: `GET /api/reports/summary` — income, expense, net by date range | P0 |
| 5.19 | Backend: `GET /api/reports/category-breakdown` — per-category totals | P0 |
| 5.20 | Backend: `GET /api/reports/statement` — paginated account statement | P0 |
| 5.21 | Backend: `GET /api/reports/export-csv` — raw CSV download | P1 |
| 5.22 | Backend: `GET /api/reports/export-excel` — Excel download (openpyxl) | P1 |
| 5.23 | Backend: `GET /api/reports/export-pdf` — printable PDF statement (ReportLab) | P1 |
| 5.24 | Frontend: `ReportsPage` — date range picker, summary cards, charts | P0 |
| 5.25 | Category spending trend chart (line chart, 12 months) | P1 |
| 5.26 | Print-friendly CSS stylesheet for statement view | P2 |

**Notifications (in-app)**

| # | Task | Priority |
|---|------|----------|
| 5.27 | In-app toast for budget over-limit | P1 |
| 5.28 | Reminder badge for overdue borrowed/lent entries | P1 |

#### Deliverables

- Budgets module (backend + frontend) with live progress tracking
- Savings goals module with contribution history
- Borrowed/lent module with settlement workflow
- Reports page with CSV, Excel, and PDF export
- Budget over-limit alerts on dashboard

#### Definition of Done

- All budget/savings/borrowed-lent CRUD operations work end-to-end
- Reports export valid CSV/Excel/PDF files downloadable in the browser
- Budget progress accurately reflects transactions in selected period
- No N+1 queries in reports endpoints (use aggregated SQL)

---

### Phase 6 — Offline PWA

**Duration:** Weeks 12–13 (2 weeks)  
**Status:** ⬜ Pending  
**Depends on:** Phase 4 complete (frontend core)

#### Objectives

- Transform the web app into a fully installable PWA with offline capability.
- Implement IndexedDB (via Dexie.js) as the local data store.
- Build the sync engine that pushes offline operations to the backend when connectivity is restored.
- Achieve Lighthouse PWA score ≥ 90.

#### Tasks

**PWA Shell**

| # | Task | Priority |
|---|------|----------|
| 6.1 | Write `manifest.json` (name, icons 192/512, theme colour, display: standalone) | P0 |
| 6.2 | Generate PWA icons for all sizes (iOS, Android, desktop) | P0 |
| 6.3 | Configure `vite-plugin-pwa` with Workbox | P0 |
| 6.4 | Precache static assets (JS bundles, CSS, icons, fonts) | P0 |
| 6.5 | Add install prompt (`beforeinstallprompt`) with custom UI | P1 |
| 6.6 | iOS Safari "Add to Home Screen" instructions banner | P2 |

**Service Worker Strategies**

| # | Task | Priority |
|---|------|----------|
| 6.7 | App shell: `CacheFirst` for static assets | P0 |
| 6.8 | API responses: `NetworkFirst` with `StaleWhileRevalidate` fallback | P0 |
| 6.9 | Background sync registration for offline queue | P0 |
| 6.10 | Push notifications permission request + subscription (future) | P2 |

**IndexedDB / Dexie.js**

| # | Task | Priority |
|---|------|----------|
| 6.11 | Define Dexie schema (mirrors server tables: transactions, accounts, categories, etc.) | P0 |
| 6.12 | On app load: seed IndexedDB from API (pull latest data) | P0 |
| 6.13 | All reads in offline mode served from IndexedDB | P0 |
| 6.14 | Writes in offline mode: save to IndexedDB + enqueue in `sync_queue` table | P0 |
| 6.15 | Optimistic UI updates using IndexedDB (write locally, show immediately) | P1 |

**Sync Engine**

| # | Task | Priority |
|---|------|----------|
| 6.16 | `useSyncEngine` hook — triggered on `online` event | P0 |
| 6.17 | Process `sync_queue`: replay each operation against backend in order | P0 |
| 6.18 | Conflict resolution: last-write-wins with server timestamp | P0 |
| 6.19 | Backend: `POST /api/sync/push` — accept offline operation batch | P0 |
| 6.20 | Backend: `GET /api/sync/pull` — return all changes since `last_sync_at` | P0 |
| 6.21 | Sync status indicator in UI (syncing… / all synced / N pending) | P1 |
| 6.22 | Retry failed sync operations with exponential back-off | P1 |
| 6.23 | Handle 409 conflicts (server rejects stale update) gracefully | P1 |

#### Deliverables

- Installable PWA with home screen icon
- Full offline read access (all pages render without network)
- Offline write operations queued and replayed on reconnect
- Sync engine with conflict resolution
- Lighthouse PWA audit score ≥ 90

#### Definition of Done

- App installs on Android Chrome and iOS Safari
- Transactions page loads from IndexedDB when network is disabled
- Adding a transaction offline creates a pending entry visible in UI; it syncs within 5 s of reconnect
- Workbox precache covers 100% of static assets
- Lighthouse PWA score ≥ 90 in production

---

### Phase 7 — Import/Export & File Handling

**Duration:** Weeks 14–15 (1–2 weeks)  
**Status:** ⬜ Pending  
**Depends on:** Phase 3 (transactions API), Phase 5 (reports module)

#### Objectives

- Allow users to import transactions from bank CSV exports (HDFC, SBI, ICICI formats).
- Complete the PDF and Excel report export (started in Phase 5).
- Implement receipt photo upload and attachment to transactions.

#### Tasks

**Receipt Upload**

| # | Task | Priority |
|---|------|----------|
| 7.1 | Frontend: receipt upload widget in `AddTransactionModal` (camera / file picker) | P0 |
| 7.2 | Backend: `POST /api/receipts` — upload to Vercel Blob, store signed URL in DB | P0 |
| 7.3 | MIME type validation (JPEG, PNG, PDF, WEBP only) | P0 |
| 7.4 | File size limit: 5 MB per receipt | P0 |
| 7.5 | `GET /api/receipts/{id}` — return fresh signed URL (expire 1 hour) | P0 |
| 7.6 | `DELETE /api/receipts/{id}` — remove from Blob + DB | P0 |
| 7.7 | Receipt viewer modal (image zoom, PDF embed) | P1 |

**Bank Statement Import**

| # | Task | Priority |
|---|------|----------|
| 7.8 | `POST /api/import/bank-statement` — accept CSV file upload | P0 |
| 7.9 | Detect bank format: HDFC Bank, SBI, ICICI, Axis (by column headers) | P0 |
| 7.10 | Parse CSV: map columns to FinTrack transaction fields | P0 |
| 7.11 | Deduplication check (skip transactions already imported by date + amount + description) | P0 |
| 7.12 | Return preview payload (array of parsed rows) before committing | P1 |
| 7.13 | Frontend: `ImportPage` — upload CSV, review parsed rows, confirm import | P1 |
| 7.14 | Category auto-suggestion using description keywords (ML-lite rule engine) | P2 |
| 7.15 | Support XLSX bank exports (using openpyxl) | P2 |

**Export Completion**

| # | Task | Priority |
|---|------|----------|
| 7.16 | Finalise PDF statement with FinTrack branding, logo, date, user name | P0 |
| 7.17 | PDF: include category totals table and monthly summary | P1 |
| 7.18 | Excel: multi-sheet workbook (Transactions, Summary, Charts data) | P1 |
| 7.19 | CSV export with UTF-8 BOM for Excel compatibility | P1 |

#### Deliverables

- Receipt upload, view, and delete
- Bank statement import (HDFC, SBI, ICICI, Axis)
- Import preview with deduplication
- Finalised PDF, Excel, and CSV exports with branding

#### Definition of Done

- Uploading a receipt from phone camera attaches it to a transaction
- Importing an HDFC Bank CSV correctly maps and imports all rows
- Duplicate transactions are detected and skipped
- PDF export downloads a valid, branded PDF with correct figures
- File size / type validation rejects invalid uploads with helpful error messages

---

### Phase 8 — Testing, Polish & Production Deploy

**Duration:** Weeks 15–17 (2 weeks)  
**Status:** ⬜ Pending  
**Depends on:** All previous phases feature-complete

#### Objectives

- Achieve full test coverage across backend (Pytest) and frontend (Vitest + Playwright).
- Fix all known bugs and UX rough edges.
- Harden security (final OWASP review).
- Deploy to production on Vercel with custom domain.
- Monitor launch and triage post-launch issues.

#### Tasks

**Testing**

| # | Task | Priority |
|---|------|----------|
| 8.1 | Write missing Pytest unit + integration tests (target ≥ 80% coverage) | P0 |
| 8.2 | Write Vitest unit tests for utility functions and Zustand stores | P0 |
| 8.3 | Write React Testing Library component tests for key forms | P0 |
| 8.4 | Write Playwright E2E: register → add transaction → view dashboard | P0 |
| 8.5 | Write Playwright E2E: generate and download PDF report | P1 |
| 8.6 | Write Playwright E2E: offline mode — add transaction while offline, sync | P1 |
| 8.7 | Run Lighthouse audit and fix score gaps | P0 |
| 8.8 | Run axe-core accessibility audit and fix violations | P1 |
| 8.9 | Run OWASP ZAP baseline scan against staging API | P1 |

**Bug Fixes & Polish**

| # | Task | Priority |
|---|------|----------|
| 8.10 | Resolve all TODO and FIXME comments in codebase | P1 |
| 8.11 | Add loading skeletons to all data-fetching pages | P1 |
| 8.12 | Add empty-state illustrations to all list pages | P2 |
| 8.13 | Keyboard navigation audit and fixes | P1 |
| 8.14 | Mobile UX polish (touch targets ≥ 44 px, bottom nav, swipe gestures) | P1 |
| 8.15 | Error boundary testing — verify graceful UI on API failure | P1 |
| 8.16 | Performance: lazy-load Recharts and heavy libraries | P1 |
| 8.17 | Bundle size audit: target < 500 KB gzipped | P2 |

**Production Deploy**

| # | Task | Priority |
|---|------|----------|
| 8.18 | Promote Neon dev branch to production (run all migrations on prod DB) | P0 |
| 8.19 | Configure Vercel production environment variables | P0 |
| 8.20 | Set up custom domain + SSL (Vercel provides cert automatically) | P1 |
| 8.21 | Configure Vercel Cron Jobs for recurring transaction scheduler | P1 |
| 8.22 | Test production deployment end-to-end (register, transact, export) | P0 |
| 8.23 | Enable Vercel Analytics and Speed Insights | P2 |
| 8.24 | Write `CHANGELOG.md` for v1.0.0 | P2 |
| 8.25 | Tag `v1.0.0` in GitHub | P0 |

#### Deliverables

- Backend test suite: ≥ 80% coverage
- Playwright E2E suite covering 5 critical journeys
- Lighthouse PWA ≥ 90, Performance ≥ 80
- Zero critical/high security findings from ZAP scan
- Production URL live with custom domain
- v1.0.0 GitHub tag

#### Definition of Done

- All tests pass in CI on `main`
- Lighthouse PWA score ≥ 90 on production URL
- OWASP ZAP scan: 0 high, 0 critical findings
- Backend coverage ≥ 80% (enforced by CI)
- Production deploy verified manually by walkthrough of all 8 feature modules
- `v1.0.0` tag pushed to GitHub

---

## Phase Dependencies

```
Phase 1 (Docs & Design)
    └── Phase 2 (Infra & Setup)
            └── Phase 3 (Backend Core)
                    └── Phase 4 (Frontend Core)
                            ├── Phase 5 (Advanced Features)   ─┐
                            └── Phase 6 (Offline PWA)          │
                                                                ├── Phase 8 (Testing & Deploy)
                            Phase 7 (Import/Export)  ──────────┘
                            (depends on Phase 3 + Phase 5)
```

### Dependency Matrix

| Phase | Requires |
|-------|---------|
| 1 | Nothing — start immediately |
| 2 | Phase 1 docs locked (stack & schema decided) |
| 3 | Phase 2 — Neon DB migrated, Vercel Functions live |
| 4 | Phase 3 — Auth and Transactions API live |
| 5 | Phase 4 — Frontend core complete (routing, state, layout) |
| 6 | Phase 4 — Frontend core complete |
| 7 | Phase 3 (transactions API) + Phase 5 (reports module started) |
| 8 | Phases 3, 4, 5, 6, 7 all feature-complete |

### Parallel Work Opportunities

| Parallelism | Description |
|-------------|-------------|
| Phase 5 ‖ Phase 6 | Budgets/reports can be built at same time as offline/PWA work if two developers |
| Phase 7 ‖ Phase 8 (early) | Import feature can be built while polish/testing begins for Phase 5 deliverables |
| Backend ‖ Frontend | Within each phase, backend endpoints and frontend pages can proceed in parallel after API contracts are agreed |

---

## Risk Register

| ID | Risk | Probability | Impact | Severity | Mitigation |
|----|------|-------------|--------|----------|------------|
| R-01 | Vercel Function cold-start latency > 1 s on first request | Medium | Medium | Medium | Keep handler imports lean; enable Vercel Fluid Compute (Pro) if needed; add warming ping in CI |
| R-02 | Neon free tier limits (0.5 GB storage, 190 compute hours/month) exceeded | Low | High | Medium | Monitor Neon dashboard; implement soft deletes with periodic hard-delete cron; store receipts in Vercel Blob not DB |
| R-03 | Offline sync conflicts corrupt user data | Low | High | High | Server-wins conflict resolution; keep `updated_at` timestamps; test conflict scenarios in Playwright |
| R-04 | Bank CSV format changes break importer | Medium | Medium | Medium | Build format-detection layer; version import parsers; add regression test per bank format |
| R-05 | PDF generation (ReportLab) times out inside Vercel Function (10 s limit) | Medium | High | High | Offload PDF to background job via Vercel Cron or generate client-side with `jspdf`; test with 1000-row statements |
| R-06 | IndexedDB storage limits on mobile Safari (≤ 1 GB) | Low | Medium | Low | Paginate IndexedDB pulls (last 90 days by default); offer "clear local cache" setting |
| R-07 | Receipt Vercel Blob storage costs exceed free tier (1 GB free) | Low | Medium | Low | Enforce 5 MB per receipt limit; show storage usage in settings; warn at 80% usage |
| R-08 | Scope creep delays launch past 18 weeks | High | Medium | High | Lock v1.0 feature set in Phase 1; use post-launch roadmap for future ideas; timeboxed phases |
| R-09 | TypeScript strict mode migration pain mid-project | Low | Low | Low | Enable strict mode from Day 1 in Phase 2 — never retrofit |
| R-10 | Neon connection pool exhaustion under load | Low | High | Medium | Use pooled connection string (pgBouncer); set pool size to 5 for Vercel Functions; monitor Neon metrics |
| R-11 | CORS misconfiguration exposes API to any origin | Low | High | High | Allowlist only Vercel preview and production domains; write CORS integration test |
| R-12 | Mobile browser back-button breaks SPA routing | Medium | Low | Low | Configure `vercel.json` SPA rewrite rule (`/*` → `/index.html`) from Phase 2 |

---

## Technology Decisions Log

### Frontend

| Technology | Decision | Rationale | Alternatives Considered |
|------------|----------|-----------|------------------------|
| **React 19** | ✅ Chosen | Industry standard, massive ecosystem, team familiarity | Vue 3 (smaller ecosystem), Svelte (smaller ecosystem) |
| **TypeScript** | ✅ Chosen | Type safety catches bugs at compile time; essential for a financial app | JavaScript (rejected: unsafe at scale) |
| **Vite 6** | ✅ Chosen | Fastest dev server and build tool; excellent PWA plugin support | CRA (deprecated), Next.js (overkill for SPA) |
| **Tailwind CSS v4** | ✅ Chosen | Utility-first, zero-runtime CSS; great for design systems | CSS Modules (more verbose), Styled Components (runtime cost) |
| **React Router v6** | ✅ Chosen | De-facto standard SPA router; file-based routing in v7 optional | TanStack Router (newer, less community) |
| **Zustand** | ✅ Chosen | Minimal boilerplate, no context hell, tiny bundle size | Redux Toolkit (too verbose for solo project), Jotai (similar) |
| **TanStack Query v5** | ✅ Chosen | Best-in-class server state: caching, refetching, optimistic updates | SWR (less feature-rich), React Query v4 (same thing, v5 is current) |
| **Zod + react-hook-form** | ✅ Chosen | Type-safe validation, excellent DX, schema reuse with backend | Formik + Yup (older, heavier), native HTML validation (insufficient) |
| **Recharts** | ✅ Chosen | React-native SVG charts, good defaults, easy to customise | Chart.js (canvas-based, accessibility issues), Victory (heavier) |
| **Dexie.js** | ✅ Chosen | Idiomatic IndexedDB wrapper with TypeScript support | Raw IndexedDB (painful API), localForage (less powerful for relations) |
| **vite-plugin-pwa** | ✅ Chosen | Zero-config Workbox integration with Vite | Manual Workbox (more control, more work) |

### Backend

| Technology | Decision | Rationale | Alternatives Considered |
|------------|----------|-----------|------------------------|
| **FastAPI** | ✅ Chosen | Async-first Python framework; auto-generates OpenAPI docs; Pydantic v2 built-in | Django REST (heavier, synchronous by default), Flask (too minimal) |
| **SQLAlchemy 2 (async)** | ✅ Chosen | Mature ORM with async support; works well with Alembic | Tortoise ORM (less mature), raw SQL (no migration support) |
| **Alembic** | ✅ Chosen | Standard migration tool for SQLAlchemy; autogenerate support | Yoyo (less powerful), manual SQL (error-prone) |
| **Argon2id** | ✅ Chosen | OWASP-recommended password hashing; memory-hard, resistant to GPU attacks | bcrypt (less resistant), PBKDF2 (weaker) |
| **PyJWT** | ✅ Chosen | Lightweight JWT library; standard RS256 or HS256 support | python-jose (more complex), authlib (heavyweight) |
| **slowapi** | ✅ Chosen | FastAPI-compatible rate limiting; minimal configuration | Custom Redis limiter (needs Redis), no limiting (security risk) |
| **openpyxl** | ✅ Chosen | Pure Python Excel generation; no dependencies | xlwt (Python 2 only), xlsxwriter (write-only, similar) |
| **ReportLab** | ✅ Chosen | Mature Python PDF generation library | WeasyPrint (needs GTK, bad for serverless), FPDF2 (fewer features) |

### Infrastructure

| Technology | Decision | Rationale | Alternatives Considered |
|------------|----------|-----------|------------------------|
| **Neon PostgreSQL** | ✅ Chosen | Serverless Postgres; instant branching; Vercel Marketplace integration; generous free tier | Supabase (more opinionated, adds auth layer), PlanetScale (MySQL only), Railway |
| **Vercel (Frontend)** | ✅ Chosen | Zero-config Vite deployment; global CDN; preview deployments; free tier | Netlify (similar), Cloudflare Pages (fewer integrations) |
| **Vercel Functions (Backend)** | ✅ Chosen | Same platform as frontend; unified env vars; free 10 s function limit | Railway (costs money), Fly.io (costs money), AWS Lambda (more config) |
| **Vercel Blob** | ✅ Chosen | Native Vercel file storage; no S3 account needed; signed URLs | AWS S3 (extra account), Cloudinary (cost), Supabase Storage |
| **GitHub Actions** | ✅ Chosen | Free CI for public repos; Vercel GitHub integration built-in | CircleCI (cost), GitLab CI (different platform) |

---

## Definition of Done

### Universal DoD (applies to every phase)

- [ ] All planned tasks for the phase are marked complete
- [ ] Code is committed to `main` with descriptive commit messages
- [ ] No `console.error` or uncaught exceptions in browser
- [ ] No Python tracebacks in production logs
- [ ] Vercel preview URL is functional end-to-end for phase deliverables
- [ ] README updated with any new setup steps
- [ ] No high-severity security findings introduced

### Per-Phase DoD Summary

| Phase | Specific DoD Criteria |
|-------|-----------------------|
| **1** | All 10 docs files committed; tech stack finalized; feature scope locked |
| **2** | Frontend + backend deploy to Vercel; `/api/health` returns 200; Neon migration `001` applied |
| **3** | Auth, Accounts, Categories, Transactions APIs pass Pytest; ≥ 80% coverage; row-level security enforced |
| **4** | All pages render; forms work against live API; TypeScript strict; Lighthouse ≥ 80 |
| **5** | Budgets, Savings, Borrowed/Lent, Reports work end-to-end; exports download valid files |
| **6** | PWA installs; offline read/write works; sync engine replays on reconnect; Lighthouse PWA ≥ 90 |
| **7** | Receipt upload works; bank CSV import maps correctly; dedup works; PDF branded |
| **8** | All tests pass in CI; OWASP ZAP 0 high findings; production deployed; `v1.0.0` tagged |

---

## Milestone Checklist

### M1 — Documentation Complete (End of Phase 1)

- [ ] `docs/IDEA.md` committed
- [ ] `docs/REQUIREMENTS.md` committed
- [ ] `docs/ARCHITECTURE.md` committed
- [ ] `docs/DATABASE.md` committed
- [ ] `docs/API_DESIGN.md` committed
- [ ] `docs/UI_UX.md` committed
- [ ] `docs/SECURITY.md` committed
- [ ] `docs/DEPLOYMENT.md` committed
- [ ] `docs/TESTING.md` committed
- [ ] `docs/PLANNING.md` committed
- [ ] Feature scope v1.0 locked
- [ ] Tech stack decisions finalized

### M2 — Infrastructure Live (End of Phase 2)

- [ ] GitHub repo created with `/frontend` and `/backend`
- [ ] Frontend deploys to Vercel (preview URL works)
- [ ] Backend `/api/health` returns 200 on Vercel Functions
- [ ] Neon database provisioned
- [ ] Alembic migration `001` applied to Neon dev branch
- [ ] Environment variables configured in Vercel dashboard
- [ ] CI/CD pipeline active (GitHub Actions + Vercel preview)
- [ ] Vercel Blob bucket created

### M3 — Backend Core Complete (End of Phase 3)

- [ ] `POST /api/auth/register` working
- [ ] `POST /api/auth/login` returning JWT + refresh cookie
- [ ] `POST /api/auth/refresh` working
- [ ] `POST /api/auth/logout` working
- [ ] Accounts CRUD endpoints working
- [ ] Categories seeded and CRUD working
- [ ] Transactions CRUD + pagination + filters working
- [ ] Pytest suite ≥ 80% coverage
- [ ] Rate limiting active
- [ ] CORS configured

### M4 — Frontend Core Complete (End of Phase 4)

- [ ] Login and Register pages working
- [ ] Dashboard shows net worth, charts, recent transactions
- [ ] Transactions page: list, filter, add, edit, delete
- [ ] Accounts page: list, add, edit, delete
- [ ] React Router routing with protected routes
- [ ] TypeScript strict mode — zero `any` errors
- [ ] Lighthouse Performance ≥ 80

### M5 — Advanced Features Complete (End of Phase 5)

- [ ] Budgets: CRUD and progress tracking
- [ ] Savings Goals: CRUD and contribution
- [ ] Borrowed/Lent: CRUD and settlement
- [ ] Reports: summary, category breakdown, date-range filter
- [ ] CSV export downloads correct file
- [ ] Excel export downloads correct file
- [ ] PDF export downloads branded statement

### M6 — Offline PWA Complete (End of Phase 6)

- [ ] App installs from Chrome on Android
- [ ] App installs from Safari on iOS ("Add to Home Screen")
- [ ] All pages load without network (from IndexedDB + cache)
- [ ] Add transaction while offline → appears in list → syncs on reconnect
- [ ] Sync status indicator visible in UI
- [ ] Lighthouse PWA score ≥ 90

### M7 — Import/Export & Files Complete (End of Phase 7)

- [ ] Upload receipt photo from camera or file picker
- [ ] Receipt visible in transaction detail
- [ ] Import HDFC Bank CSV → transactions appear in list
- [ ] Import SBI Bank CSV → transactions appear in list
- [ ] Deduplication correctly skips existing transactions
- [ ] PDF statement downloads with logo and correct figures
- [ ] Excel export has multiple sheets (Transactions, Summary)

### M8 — Production Launch (End of Phase 8)

- [ ] All CI tests pass on `main`
- [ ] Backend test coverage ≥ 80% (enforced in CI)
- [ ] Playwright E2E: 5 journeys all green
- [ ] Lighthouse PWA ≥ 90 on production URL
- [ ] OWASP ZAP: 0 high, 0 critical
- [ ] Neon production migration applied
- [ ] Production environment variables set in Vercel
- [ ] Custom domain live with HTTPS
- [ ] Vercel Cron Jobs configured
- [ ] Manual walkthrough of all 8 feature modules on production
- [ ] `v1.0.0` GitHub tag pushed
- [ ] `CHANGELOG.md` written

---

## Post-Launch Roadmap

> These features are explicitly **out of scope for v1.0** but are captured here as future work. They are ranked by estimated user value.

### Near-Term (v1.1 — 1–3 months post-launch)

| Feature | Description | Estimated Effort |
|---------|-------------|-----------------|
| **Multi-currency support** | Log transactions in USD, EUR, etc. with live INR conversion via ExchangeRate-API | 1 week |
| **UPI/PhonePe import** | Parse UPI transaction SMS / statement exports | 1 week |
| **Split transactions** | Split one bill across multiple categories (e.g., grocery receipt with electronics) | 1 week |
| **Recurring transaction scheduler** | Auto-create transactions on a cron schedule (Phase 3 stub) | 3 days |
| **WhatsApp expense bot** | Send a WhatsApp message like "spent 500 on food" via Twilio → auto-add transaction | 2 weeks |

### Medium-Term (v1.2 — 3–6 months post-launch)

| Feature | Description | Estimated Effort |
|---------|-------------|-----------------|
| **Family / household sharing** | Member role with configurable view/edit permissions per module | 2 weeks |
| **Net worth tracker** | Track assets (property, investments, PF) and liabilities (loans, credit cards) | 1 week |
| **Investment tracker** | Mutual fund NAV tracking via AMFI API | 2 weeks |
| **Tax summary report** | Section 80C, HRA, capital gains summary for ITR filing | 2 weeks |
| **OCR receipt scanning** | Extract amount and date from receipt photo using Google Vision API | 1 week |
| **Scheduled email reports** | Weekly / monthly report emailed via Resend | 1 week |

### Long-Term (v2.0 — 6–12 months post-launch)

| Feature | Description | Estimated Effort |
|---------|-------------|-----------------|
| **AI spending insights** | LLM-powered "You spent 40% more on food this month vs last — here's why" | 3 weeks |
| **Bank account auto-sync** | Plaid/Setu integration for automatic transaction import | 4 weeks |
| **Mobile native app** | React Native or Capacitor wrapper for Play Store / App Store publish | 4 weeks |
| **Multi-language support** | Hindi, Tamil, Telugu, Kannada localisation | 2 weeks |
| **Subscription tracker** | Detect and track recurring charges (Netflix, Spotify, etc.) | 1 week |
| **Financial goal planner** | "Save ₹5L for car in 18 months" with monthly savings requirement calculator | 2 weeks |
| **Accountant export** | Tally-compatible XML / CSV for small business bookkeeping | 2 weeks |
| **Self-hosted option** | Docker Compose stack with local PostgreSQL for privacy-first users | 1 week |

### Technical Debt & Infrastructure Improvements

| Item | Description |
|------|-------------|
| Migrate to Vercel Pro (if needed) | Remove 10 s function limit for PDF generation; enable Fluid Compute |
| Redis caching layer | Cache reports and aggregation queries; Upstash Redis on Vercel Marketplace |
| Database read replica | Neon read replica for reports queries to avoid blocking writes |
| OpenTelemetry tracing | Distributed traces across frontend → Vercel Function → Neon |
| GraphQL API | Replace REST with GraphQL for more efficient frontend data fetching |
| End-to-end encryption | Encrypt transaction descriptions client-side for maximum privacy |

---

## Appendix A — Timeline Gantt (Text Representation)

```
Week  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17
      ├──┤  │  │  │  │  │  │  │  │  │  │  │  │  │  │  │
Ph 1  ████│  │  │  │  │  │  │  │  │  │  │  │  │  │  │
Ph 2     ██│  │  │  │  │  │  │  │  │  │  │  │  │  │
Ph 3        ████████│  │  │  │  │  │  │  │  │  │  │
Ph 4              ██████████│  │  │  │  │  │  │  │
Ph 5                        ████████│  │  │  │  │
Ph 6                        ████████│  │  │  │  │
Ph 7                                   ████│  │
Ph 8                                      ████████
```

> Phase 5 and Phase 6 may overlap if development resources allow. Phase 8 (testing) starts its early stages (writing tests for Phase 3 logic) as early as Week 6.

---

## Appendix B — Commit Convention

All commits follow [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(transactions): add pagination to list endpoint
fix(auth): refresh token not cleared on logout
docs(planning): update milestone checklist
test(budgets): add integration tests for progress endpoint
chore(deps): upgrade fastapi to 0.115
refactor(frontend): extract CurrencyDisplay component
perf(reports): replace N+1 with single aggregation query
style(ui): fix mobile nav touch target size
```

Branch naming convention:

```
feat/phase3-auth-endpoints
fix/offline-sync-conflict
docs/api-design-v2
chore/upgrade-tanstack-query-v5
```

---

## Appendix C — Environment Variables Reference

| Variable | Used By | Description |
|----------|---------|-------------|
| `DATABASE_URL` | Backend | Neon pooled connection string |
| `DATABASE_URL_UNPOOLED` | Backend (migrations) | Neon direct connection string |
| `JWT_SECRET_KEY` | Backend | HS256 signing secret (min 32 chars) |
| `JWT_ALGORITHM` | Backend | Default: `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Backend | Default: `15` |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Backend | Default: `30` |
| `BLOB_READ_WRITE_TOKEN` | Backend | Vercel Blob API token |
| `VITE_API_BASE_URL` | Frontend | Backend API base URL (e.g. `https://api.fintrack.app`) |
| `VITE_APP_VERSION` | Frontend | Injected by Vercel at build time |
| `CORS_ORIGINS` | Backend | Comma-separated list of allowed origins |
| `ENVIRONMENT` | Backend | `development` / `staging` / `production` |
| `LOG_LEVEL` | Backend | `DEBUG` / `INFO` / `WARNING` |

---

*Document maintained by the FinTrack development team. Update this file at the start of each phase with actual dates, completed tasks, and any scope changes.*
