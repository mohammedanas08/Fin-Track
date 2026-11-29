# FinTrack – Software Requirements Specification

**Version:** 1.0.0
**Date:** 2026-11-29
**Status:** Approved
**Project:** FinTrack – Personal Finance & Expense Management PWA

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Scope](#2-scope)
3. [Definitions, Acronyms & Abbreviations](#3-definitions-acronyms--abbreviations)
4. [User Roles & Permissions](#4-user-roles--permissions)
5. [Functional Requirements](#5-functional-requirements)
   - 5.1 [Authentication & Authorization](#51-authentication--authorization)
   - 5.2 [Dashboard](#52-dashboard)
   - 5.3 [Accounts Management](#53-accounts-management)
   - 5.4 [Transactions – Income](#54-transactions--income)
   - 5.5 [Transactions – Expenses](#55-transactions--expenses)
   - 5.6 [Categories](#56-categories)
   - 5.7 [Budgets](#57-budgets)
   - 5.8 [Savings Goals](#58-savings-goals)
   - 5.9 [Borrowed & Lent Money](#59-borrowed--lent-money)
   - 5.10 [Receipts & Attachments](#510-receipts--attachments)
   - 5.11 [Reports & Statements](#511-reports--statements)
   - 5.12 [Import & Export](#512-import--export)
   - 5.13 [Notifications](#513-notifications)
   - 5.14 [Settings](#514-settings)
6. [Non-Functional Requirements](#6-non-functional-requirements)
   - 6.1 [Performance](#61-performance)
   - 6.2 [Scalability](#62-scalability)
   - 6.3 [Security](#63-security)
   - 6.4 [Offline Capability](#64-offline-capability)
   - 6.5 [Accessibility](#65-accessibility)
   - 6.6 [PWA Criteria](#66-pwa-criteria)
   - 6.7 [Maintainability](#67-maintainability)
   - 6.8 [Reliability & Availability](#68-reliability--availability)
7. [Use-Case Descriptions](#7-use-case-descriptions)
   - UC-01 [User Registration & Onboarding](#uc-01-user-registration--onboarding)
   - UC-02 [Login & Session Management](#uc-02-login--session-management)
   - UC-03 [Add an Expense Transaction](#uc-03-add-an-expense-transaction)
   - UC-04 [Add an Income Transaction](#uc-04-add-an-income-transaction)
   - UC-05 [Set & Monitor a Monthly Budget](#uc-05-set--monitor-a-monthly-budget)
   - UC-06 [Create & Fund a Savings Goal](#uc-06-create--fund-a-savings-goal)
   - UC-07 [Record Borrowed Money](#uc-07-record-borrowed-money)
   - UC-08 [Generate a Monthly Statement](#uc-08-generate-a-monthly-statement)
   - UC-09 [Import Bank Statement](#uc-09-import-bank-statement)
   - UC-10 [Offline Usage & Sync](#uc-10-offline-usage--sync)
8. [Constraints & Assumptions](#8-constraints--assumptions)
9. [Requirements Traceability Matrix](#9-requirements-traceability-matrix)

---

## 1. Introduction

### 1.1 Purpose

This document defines the complete set of functional and non-functional requirements for **FinTrack**, a Progressive Web Application (PWA) built for Indian households and individuals who wish to track, analyse, and manage their personal finances entirely in Indian Rupees (₹ INR). It serves as the authoritative reference for the development team, designers, testers, and stakeholders throughout the product lifecycle.

### 1.2 Document Conventions

| Convention | Meaning |
|---|---|
| **FR-XXX** | Functional Requirement identifier |
| **NFR-XXX** | Non-Functional Requirement identifier |
| **UC-XX** | Use-case identifier |
| **SHALL** | Mandatory requirement |
| **SHOULD** | Recommended but not strictly mandatory |
| **MAY** | Optional |
| **Admin** | Household account owner role |
| **Member** | Shared household participant role |

### 1.3 Intended Audience

- Frontend developers (React + TypeScript)
- Backend developers (Python FastAPI)
- Database administrators (Neon PostgreSQL)
- QA engineers
- UI/UX designers
- Project stakeholders / product owner

---

## 2. Scope

FinTrack is a **mobile-first Progressive Web Application** that provides:

- Unified tracking of income, expenses, accounts (bank, cash, wallet, credit card), budgets, savings goals, and interpersonal lending.
- An **offline-first** experience backed by IndexedDB (Dexie.js) with background sync when connectivity is restored.
- Professional PDF/Excel/CSV financial statements suitable for personal accounting.
- Support for importing bank statements from major Indian banks.
- Household sharing between an Admin user and up to **5 Member** users.
- **INR (₹)** as the sole currency; no multi-currency support in v1.

**Out of Scope (v1):**
- Investment portfolio tracking (stocks, mutual funds, crypto).
- Multi-currency support.
- Native mobile apps (iOS / Android binaries).
- Third-party bank API integrations (UPI / Net Banking real-time feed).
- Subscription billing or payment processing.

---

## 3. Definitions, Acronyms & Abbreviations

| Term | Definition |
|---|---|
| PWA | Progressive Web Application |
| INR | Indian National Rupee (₹) |
| JWT | JSON Web Token |
| SPA | Single Page Application |
| IndexedDB | Browser-native key-value database for offline storage |
| Dexie.js | Typed wrapper library around IndexedDB |
| Neon | Serverless PostgreSQL hosting platform |
| Vercel | Frontend & serverless backend hosting platform |
| FastAPI | Python asynchronous web framework |
| SQLAlchemy | Python ORM for database interactions |
| Alembic | SQLAlchemy migration tool |
| Argon2id | Memory-hard password hashing algorithm |
| CSP | Content Security Policy |
| OWASP | Open Web Application Security Project |
| WCAG | Web Content Accessibility Guidelines |
| LCP | Largest Contentful Paint (Core Web Vital) |
| FID | First Input Delay (Core Web Vital) |
| CLS | Cumulative Layout Shift (Core Web Vital) |
| PDF | Portable Document Format |

---

## 4. User Roles & Permissions

FinTrack supports two distinct roles within a **Household**:

### 4.1 Role Definitions

| Role | Description |
|---|---|
| **Admin** | The person who creates the household. Has full ownership and administrative rights. |
| **Member** | An invited participant (e.g., spouse, parent). Has scoped read/write access as configured by Admin. |

### 4.2 Permission Matrix

| Feature | Admin | Member |
|---|:---:|:---:|
| View own transactions | ✅ | ✅ |
| Add / Edit / Delete own transactions | ✅ | ✅ |
| View all household transactions | ✅ | 🔧 (configurable) |
| Edit / Delete other members' transactions | ✅ | ❌ |
| Manage accounts | ✅ | View only |
| Manage categories | ✅ | View only |
| Create / Edit budgets | ✅ | View only |
| Create / Edit savings goals | ✅ | ✅ (own) |
| Record borrowed / lent | ✅ | ✅ |
| Upload receipts | ✅ | ✅ |
| Generate reports | ✅ | ✅ (own data) |
| Export data | ✅ | ❌ |
| Import bank statements | ✅ | ❌ |
| Manage household settings | ✅ | ❌ |
| Invite / remove Members | ✅ | ❌ |
| Delete household | ✅ | ❌ |
| Manage notifications | ✅ | ✅ (own) |

### 4.3 Household Rules

- **FR-ROLE-001** — Each registered user SHALL belong to exactly one household at a time.
- **FR-ROLE-002** — A household SHALL have exactly one Admin.
- **FR-ROLE-003** — A household SHALL support a maximum of 5 Member accounts (including Admin).
- **FR-ROLE-004** — The Admin MAY grant a Member elevated "co-admin" read access to view all household transactions, accounts, and reports without full administrative privileges.
- **FR-ROLE-005** — The Admin SHALL be able to revoke Member access at any time, which SHALL immediately invalidate the Member's active sessions.

---

## 5. Functional Requirements

---

### 5.1 Authentication & Authorization

#### 5.1.1 Registration

| ID | Requirement |
|---|---|
| **FR-001** | The system SHALL provide a registration form accepting: full name, email address, password (min 8 characters, at least one uppercase, one digit, one special character), and optional phone number. |
| **FR-002** | The system SHALL validate that the email address is unique within the platform before creating an account. |
| **FR-003** | The system SHALL hash passwords using **Argon2id** before storage; plaintext passwords SHALL never be persisted or logged. |
| **FR-004** | Upon successful registration, the system SHALL automatically create a default Household with the new user as Admin. |
| **FR-005** | The system SHALL send a welcome email to the registered address confirming account creation. |
| **FR-006** | The system SHOULD enforce a minimum password strength score and display visual feedback on the registration form. |

#### 5.1.2 Login & Session Management

| ID | Requirement |
|---|---|
| **FR-007** | The system SHALL authenticate users with email + password credentials. |
| **FR-008** | On successful login, the system SHALL issue a **JWT access token** (15-minute expiry) and a **refresh token** (30-day expiry), both stored in `httpOnly` `SameSite=Strict` cookies. |
| **FR-009** | The system SHALL silently refresh the access token using the refresh token before expiry, without user interruption. |
| **FR-010** | The system SHALL lock an account for 15 minutes after **5 consecutive failed login attempts**, and SHALL notify the user via email. |
| **FR-011** | The system SHALL provide a "Forgot Password" flow: user enters email → receives OTP → sets new password. |
| **FR-012** | The OTP sent for password reset SHALL expire after 10 minutes and be single-use. |
| **FR-013** | The system SHALL support logout that invalidates both the access token and refresh token server-side. |
| **FR-014** | The system SHALL list all active sessions for a user (device type, IP, last active timestamp) and allow the user to revoke any individual session. |

#### 5.1.3 Member Invitation

| ID | Requirement |
|---|---|
| **FR-015** | The Admin SHALL be able to invite a Member by entering their email address. |
| **FR-016** | The system SHALL send an invitation email containing a unique, time-limited (48 hours) join link. |
| **FR-017** | A recipient accepting an invitation SHALL be prompted to register (if not already a user) or log in and join the household. |
| **FR-018** | The Admin SHALL be able to cancel a pending invitation before it is accepted. |

---

### 5.2 Dashboard

| ID | Requirement |
|---|---|
| **FR-019** | The dashboard SHALL display a **Net Worth** summary card showing: total assets (sum of all account balances) minus total liabilities (outstanding credit card balances and borrowed money). |
| **FR-020** | The dashboard SHALL display a **This Month** summary card with: total income, total expenses, and net savings for the current calendar month. |
| **FR-021** | The dashboard SHALL display an **Expense Breakdown** doughnut chart grouped by category for the current month. |
| **FR-022** | The dashboard SHALL display a **Cash Flow** bar/line chart comparing income vs. expenses for the last 6 months. |
| **FR-023** | The dashboard SHALL list the **5 most recent transactions** with quick links to view all. |
| **FR-024** | The dashboard SHALL display **Budget Health** widgets for each active budget, showing spend percentage vs. limit with a colour-coded progress bar (green < 75%, yellow 75–90%, red > 90%). |
| **FR-025** | The dashboard SHALL display **Savings Goal Progress** cards for each active goal. |
| **FR-026** | The dashboard SHALL display a **Borrowed & Lent** summary: total amount owed to user and total amount user owes. |
| **FR-027** | The dashboard SHALL show **upcoming recurring transactions** due within the next 7 days. |
| **FR-028** | All monetary values on the dashboard SHALL be displayed in INR (₹) with Indian number formatting (e.g., ₹1,23,456.78). |
| **FR-029** | The Admin MAY toggle between viewing their own data and aggregated household data on the dashboard. |
| **FR-030** | The dashboard SHALL be responsive and functional on screens from 320px width upward. |

---

### 5.3 Accounts Management

| ID | Requirement |
|---|---|
| **FR-031** | The system SHALL support the following account types: **Bank Account**, **Cash**, **Digital Wallet** (e.g., Paytm, PhonePe), **Credit Card**. |
| **FR-032** | Each account SHALL store: name, type, institution name (optional), current balance, currency (INR), colour/icon for visual identification, and an is_active flag. |
| **FR-033** | The Admin SHALL be able to create, edit, and soft-delete accounts. |
| **FR-034** | Deleting an account SHALL be a soft delete; associated transactions SHALL remain intact and queryable. |
| **FR-035** | The system SHALL automatically update an account's balance whenever a transaction is added, edited, or deleted for that account. |
| **FR-036** | For **Credit Card** accounts, the system SHALL track: credit limit, billing cycle day, and outstanding balance separately from available credit. |
| **FR-037** | The system SHALL support **fund transfers** between two accounts owned by the household (e.g., Bank → Cash), which creates a paired debit/credit transaction. |
| **FR-038** | Each account SHALL show its transaction history with date-range filtering. |
| **FR-039** | The system SHALL display a summary of all accounts grouped by type on the Accounts page. |

---

### 5.4 Transactions – Income

| ID | Requirement |
|---|---|
| **FR-040** | The system SHALL allow users to record an income transaction with the following fields: date, amount (₹), account, category, description/notes, tags (optional), attachment/receipt (optional), and recurrence (one-time / recurring). |
| **FR-041** | Income categories SHALL include at minimum: Salary, Freelance, Business, Investment Returns, Rental Income, Gift, Refund, Other. |
| **FR-042** | For recurring income (e.g., monthly salary), the system SHALL allow configuring: frequency (daily / weekly / monthly / yearly), start date, and optional end date. |
| **FR-043** | The system SHALL automatically create the next occurrence of a recurring income transaction on its due date. |
| **FR-044** | The user SHALL be able to edit a single occurrence or all future occurrences of a recurring transaction. |
| **FR-045** | The system SHALL allow bulk-editing the category, account, or tags of multiple selected income transactions. |
| **FR-046** | Income transactions SHALL be filterable by: date range, category, account, tags, amount range, and search text. |
| **FR-047** | Income transactions SHALL be sortable by: date (default desc), amount, and category. |
| **FR-048** | Soft-deleted income transactions SHALL be recoverable within 30 days via a Trash view. |

---

### 5.5 Transactions – Expenses

| ID | Requirement |
|---|---|
| **FR-049** | The system SHALL allow users to record an expense transaction with the following fields: date, amount (₹), account, category, sub-category (optional), description/notes, tags (optional), attachment/receipt (optional), payee/merchant name (optional), and recurrence. |
| **FR-050** | Default expense categories SHALL include at minimum: Food & Dining, Groceries, Transportation, Utilities, Rent & Housing, Healthcare, Education, Entertainment, Shopping, Travel, Personal Care, Insurance, EMI & Loans, Charity, Miscellaneous. |
| **FR-051** | The system SHALL allow users to split an expense across multiple categories (e.g., a shopping bill split between Groceries and Personal Care). |
| **FR-052** | The system SHALL support recurring expenses with the same recurrence engine as income (FR-042 to FR-044). |
| **FR-053** | Expense transactions SHALL be filterable by: date range, category, sub-category, account, tags, payee, amount range, and search text. |
| **FR-054** | The system SHALL provide a **Quick Add** floating action button (FAB) accessible from any screen to log an expense in under 5 taps. |
| **FR-055** | The system SHALL suggest the most likely category based on payee name and transaction history using a simple frequency-based heuristic. |
| **FR-056** | Expense transactions SHALL support bulk delete, bulk re-categorise, and bulk account assignment. |
| **FR-057** | Soft-deleted expense transactions SHALL be recoverable within 30 days. |

---

### 5.6 Categories

| ID | Requirement |
|---|---|
| **FR-058** | The system SHALL provide a set of default income and expense categories that are pre-seeded on household creation. |
| **FR-059** | The Admin SHALL be able to create custom categories with a name, icon (from predefined library), colour, and type (income / expense / both). |
| **FR-060** | The Admin SHALL be able to create sub-categories under any top-level expense category (one level deep). |
| **FR-061** | The Admin SHALL be able to rename or archive categories; archiving prevents new transactions from using the category while preserving historical data. |
| **FR-062** | The Admin SHALL NOT be able to delete a category that has transactions associated with it; only archiving is permitted. |
| **FR-063** | Members SHALL be able to view categories but cannot create, edit, or archive them. |

---

### 5.7 Budgets

| ID | Requirement |
|---|---|
| **FR-064** | The system SHALL allow the Admin to create a budget for a specific expense category with a monthly spending limit in INR. |
| **FR-065** | Each budget SHALL be associated with: category, budget period (monthly or custom date range), limit amount (₹), and optional rollover setting. |
| **FR-066** | The system SHALL automatically calculate budget utilisation by summing all expenses in the budgeted category within the budget period. |
| **FR-067** | The system SHALL display remaining budget (limit – spent) and percentage consumed on the budget detail screen. |
| **FR-068** | The system SHALL send a push notification when budget utilisation reaches 75% of the limit. |
| **FR-069** | The system SHALL send a push notification when budget utilisation reaches 90% of the limit. |
| **FR-070** | The system SHALL send a push notification when a budget is exceeded (100%+). |
| **FR-071** | If the **rollover** option is enabled, unspent budget from the previous period SHALL carry over and add to the next period's effective limit. |
| **FR-072** | The system SHALL provide a budget history view showing utilisation for each past period. |
| **FR-073** | The Admin MAY create an **overall monthly budget** (not tied to a specific category) that caps total household expenses. |
| **FR-074** | The system SHALL display a budget vs. actual comparison chart on the budget detail screen. |

---

### 5.8 Savings Goals

| ID | Requirement |
|---|---|
| **FR-075** | The system SHALL allow users to create a savings goal with: name, target amount (₹), target date (optional), linked account (optional), icon, and description. |
| **FR-076** | Users SHALL be able to contribute to a savings goal by logging a contribution amount and date. |
| **FR-077** | Contributions to a savings goal SHOULD optionally debit the amount from a linked account to maintain accurate account balances. |
| **FR-078** | The system SHALL display: amount saved, amount remaining, percentage complete, and estimated completion date (based on average contribution rate). |
| **FR-079** | The system SHALL send a push notification when a savings goal reaches 50%, 75%, and 100% completion. |
| **FR-080** | The system SHALL allow users to pause, resume, or close (archive) a savings goal. |
| **FR-081** | A completed savings goal SHALL be moved to a "Completed" archive and preserved for history. |
| **FR-082** | The system SHALL allow multiple concurrent active savings goals per user. |

---

### 5.9 Borrowed & Lent Money

| ID | Requirement |
|---|---|
| **FR-083** | The system SHALL allow users to record money **lent** to someone with: person's name, amount (₹), date, reason/notes, expected return date (optional), and account debited. |
| **FR-084** | The system SHALL allow users to record money **borrowed** from someone with: person's name, amount (₹), date, reason/notes, expected return date (optional), and account credited. |
| **FR-085** | Each borrowed/lent record SHALL have a status: **Active**, **Partially Settled**, or **Settled**. |
| **FR-086** | Users SHALL be able to record a partial or full repayment/settlement against a borrowed/lent record, specifying the repayment date and account. |
| **FR-087** | The system SHALL automatically update the outstanding amount and status when a repayment is recorded. |
| **FR-088** | The system SHALL display a summary of: total lent (outstanding), total borrowed (outstanding), and net position on the Borrowed/Lent page. |
| **FR-089** | Users SHALL be able to send a **WhatsApp reminder** (via `wa.me` deep link) or **copy a reminder message** for a lent record from the app. |
| **FR-090** | The system SHALL send a push notification 1 day before the expected return date of a lent record. |
| **FR-091** | Users SHALL be able to filter borrowed/lent records by: status, person name, date range, and type (borrowed / lent). |
| **FR-092** | Settled records SHALL be preserved for history and not deleted. |

---

### 5.10 Receipts & Attachments

| ID | Requirement |
|---|---|
| **FR-093** | The system SHALL allow users to attach up to **3 files** per transaction (income or expense). |
| **FR-094** | Supported attachment formats SHALL include: JPEG, PNG, WEBP (images) and PDF. |
| **FR-095** | Maximum file size per attachment SHALL be **5 MB**. |
| **FR-096** | Attachments SHALL be stored in **Vercel Blob** (private bucket) and accessed via signed, time-limited URLs (1-hour expiry). |
| **FR-097** | The system SHALL display image attachments as thumbnails on the transaction detail screen with a lightbox/full-screen viewer. |
| **FR-098** | The system SHALL allow users to delete an attachment from a transaction independently of the transaction itself. |
| **FR-099** | The system SHALL provide a **Receipt Gallery** view — a grid of all uploaded receipt thumbnails sortable by date. |
| **FR-100** | The system SHALL allow receipt capture directly from the camera on mobile devices using the browser `input[capture]` attribute. |
| **FR-101** | File uploads SHALL be validated server-side for MIME type and size before being stored to Vercel Blob. |

---

### 5.11 Reports & Statements

| ID | Requirement |
|---|---|
| **FR-102** | The system SHALL provide an **Income vs. Expense Report** for a user-selected date range, showing totals and a comparative chart. |
| **FR-103** | The system SHALL provide a **Category-wise Expense Report** for a selected period, showing amount, percentage of total, and a doughnut chart. |
| **FR-104** | The system SHALL provide a **Monthly Statement** that lists all transactions in chronological order with running balance, categorised totals, and opening/closing balances per account. |
| **FR-105** | The system SHALL provide an **Annual Summary Report** showing month-by-month income, expenses, and net savings in a tabular and chart format. |
| **FR-106** | The system SHALL provide a **Budget vs. Actual Report** comparing budgeted limits against actual spending by category for a selected period. |
| **FR-107** | The system SHALL provide a **Borrowed & Lent Report** listing all outstanding and settled records with net position. |
| **FR-108** | All reports SHALL be exportable as **PDF** (formatted, print-ready with FinTrack branding), **Excel (.xlsx)**, and **CSV**. |
| **FR-109** | PDF statements SHALL include: user/household name, report period, generation timestamp, page numbers, and a summary section. |
| **FR-110** | The system SHALL allow filtering reports by: account, category, date range, and transaction type. |
| **FR-111** | Exported files SHALL be generated server-side and delivered as a download link; large exports SHALL be processed asynchronously. |
| **FR-112** | The Admin MAY generate a household-aggregated report combining data from all Members. |

---

### 5.12 Import & Export

| ID | Requirement |
|---|---|
| **FR-113** | The system SHALL allow the Admin to import transactions from a **CSV bank statement** upload. |
| **FR-114** | The import wizard SHALL support column mapping (date, description, debit amount, credit amount, balance) to handle different bank CSV formats. |
| **FR-115** | The system SHALL provide pre-built column mapping templates for common Indian banks: SBI, HDFC, ICICI, Axis, Kotak, IndusInd. |
| **FR-116** | The import wizard SHALL display a preview of the first 10 rows before confirming the import. |
| **FR-117** | The system SHALL detect and flag potential duplicate transactions (same date + amount + description) during import and allow the user to skip or override. |
| **FR-118** | The system SHALL allow the user to bulk-assign categories to imported transactions before finalising the import. |
| **FR-119** | The import SHALL be transactional: if any row fails validation, the user SHALL be presented with a list of errors and given the option to fix or skip the failing rows before proceeding. |
| **FR-120** | The system SHALL allow the Admin to export ALL transactions (not just a report) as CSV for data portability. |
| **FR-121** | The system SHALL allow the Admin to export a full data backup as JSON (all transactions, accounts, categories, budgets, goals). |

---

### 5.13 Notifications

| ID | Requirement |
|---|---|
| **FR-122** | The system SHALL request browser Push Notification permission from users on first meaningful interaction (not on page load). |
| **FR-123** | Push notifications SHALL be delivered via the **Web Push API** (Vapid keys) through a Vercel Cron Job handler. |
| **FR-124** | The system SHALL send push notifications for the following triggers: |
| **FR-124a** | Budget at 75% utilisation. |
| **FR-124b** | Budget at 90% utilisation. |
| **FR-124c** | Budget exceeded (>100%). |
| **FR-124d** | Savings goal milestone reached (50%, 75%, 100%). |
| **FR-124e** | Borrowed/lent repayment due in 1 day. |
| **FR-124f** | Upcoming recurring transaction due in 1 day. |
| **FR-124g** | New Member joined the household (Admin only). |
| **FR-125** | Users SHALL be able to configure notification preferences per trigger type (enable / disable each). |
| **FR-126** | The system SHALL maintain an **in-app notification centre** (bell icon) with a list of unread and past notifications. |
| **FR-127** | Notifications SHALL be marked as read automatically when clicked/tapped. |
| **FR-128** | The notification centre SHALL allow bulk "Mark all as read" action. |
| **FR-129** | The system SHALL fall back gracefully (silent in-app only) for browsers that do not support Web Push. |

---

### 5.14 Settings

| ID | Requirement |
|---|---|
| **FR-130** | The Settings page SHALL allow users to update: display name, profile picture, phone number, and preferred date format. |
| **FR-131** | The system SHALL allow users to change their password from Settings (requires current password verification). |
| **FR-132** | The Settings page SHALL provide a **Privacy & Security** section showing active sessions with a "Revoke" action per session. |
| **FR-133** | The Admin SHALL be able to manage Household settings: household name and Members list (invite, view status, remove). |
| **FR-134** | The Settings page SHALL allow users to choose the app **theme**: Light, Dark, or System default. |
| **FR-135** | The Settings page SHALL allow users to configure the **financial year start month** (default: April, to match Indian fiscal year). |
| **FR-136** | The Settings page SHALL allow users to configure the default account for new transactions. |
| **FR-137** | The Admin SHALL be able to perform an **Account Deletion** request, which schedules all household data for permanent deletion after a 14-day grace period. |
| **FR-138** | The Admin SHALL be able to cancel an account deletion request during the 14-day grace period. |
| **FR-139** | The system SHALL provide a **Data Export** option in Settings that emails the Admin a full JSON backup of their household data. |
| **FR-140** | The Settings page SHALL show app version, privacy policy link, and terms of service link. |

---

## 6. Non-Functional Requirements

---

### 6.1 Performance

| ID | Requirement |
|---|---|
| **NFR-001** | The app's **Largest Contentful Paint (LCP)** SHALL be under **2.5 seconds** on a 4G mobile connection (25 Mbps simulated). |
| **NFR-002** | The app's **First Input Delay (FID)** SHALL be under **100 ms**. |
| **NFR-003** | The app's **Cumulative Layout Shift (CLS)** score SHALL be under **0.1**. |
| **NFR-004** | API response time for all GET endpoints SHALL be under **400 ms** at p95 (excluding file downloads). |
| **NFR-005** | API response time for all POST/PUT/DELETE endpoints SHALL be under **600 ms** at p95. |
| **NFR-006** | Report generation (PDF/Excel) SHALL complete within **10 seconds** for up to 1,000 transactions. |
| **NFR-007** | The initial JavaScript bundle size SHALL not exceed **250 KB** (gzipped). |
| **NFR-008** | Subsequent route-level code-split chunks SHALL not exceed **100 KB** (gzipped) each. |
| **NFR-009** | List views (transactions, accounts) SHALL implement **virtual scrolling** (windowing) for lists exceeding 200 items to maintain smooth 60 FPS rendering. |
| **NFR-010** | Database queries for transaction list fetches SHALL use pagination (default 50 records per page) with proper indexing to maintain sub-200 ms query times. |

---

### 6.2 Scalability

| ID | Requirement |
|---|---|
| **NFR-011** | The backend SHALL be stateless (all state stored in Neon PostgreSQL and cookies) to allow horizontal scaling via Vercel Functions. |
| **NFR-012** | The database connection pool SHALL use **Neon's pgBouncer connection pooler** with a pool size not exceeding Neon's free-tier limits (default: 10 connections). |
| **NFR-013** | The system SHALL support up to **500 registered households** on the Neon free tier without schema changes. |
| **NFR-014** | Each household SHALL be able to store up to **50,000 transactions** without query degradation, achievable through proper indexing. |
| **NFR-015** | The architecture SHALL be designed so that upgrading Neon and Vercel tiers is the primary horizontal scaling path without application code changes. |

---

### 6.3 Security

| ID | Requirement |
|---|---|
| **NFR-016** | All data in transit SHALL be encrypted using **TLS 1.2 or higher** (enforced by Vercel and Neon). |
| **NFR-017** | All data at rest in Neon PostgreSQL SHALL be encrypted at the storage layer (enforced by Neon). |
| **NFR-018** | Passwords SHALL be hashed using **Argon2id** with memory cost ≥ 64 MB, time cost ≥ 3 iterations (OWASP recommended parameters). |
| **NFR-019** | JWT access tokens SHALL expire after **15 minutes**; refresh tokens SHALL expire after **30 days**. |
| **NFR-020** | The backend SHALL enforce **row-level data isolation**: all database queries SHALL be scoped by `household_id` and `user_id` to prevent cross-user data access. |
| **NFR-021** | All API inputs SHALL be validated and sanitised using **Pydantic v2** models before processing. |
| **NFR-022** | The API SHALL enforce **rate limiting**: 60 requests/minute per IP for public endpoints; 300 requests/minute per authenticated user for protected endpoints. |
| **NFR-023** | The app SHALL set a **Content Security Policy (CSP)** header that restricts script sources to self and approved CDNs. |
| **NFR-024** | The app SHALL set **HSTS**, **X-Frame-Options: DENY**, **X-Content-Type-Options: nosniff**, and **Referrer-Policy: strict-origin** headers. |
| **NFR-025** | CORS SHALL be configured to allow requests only from the registered Vercel production and preview domains. |
| **NFR-026** | File uploads SHALL be validated server-side for MIME type (using python-magic, not file extension), maximum size (5 MB), and malware-free content (basic entropy check). |
| **NFR-027** | The system SHALL implement **SQL injection prevention** through SQLAlchemy's parameterised query system exclusively; raw SQL SHALL not be used. |
| **NFR-028** | Sensitive environment variables (database URLs, JWT secrets, Vapid keys) SHALL be stored in Vercel Environment Variables and SHALL never be committed to version control. |
| **NFR-029** | The system SHALL log all authentication events (login success/failure, password change, session revoke) to an `audit_log` table with IP address and user agent. |
| **NFR-030** | Receipt files stored in Vercel Blob SHALL be accessible only via **signed, time-limited URLs** (maximum 1-hour validity); no public permanent URLs SHALL be used. |

---

### 6.4 Offline Capability

| ID | Requirement |
|---|---|
| **NFR-031** | The app SHALL be fully usable in **offline mode** for core features: viewing cached transactions, dashboard, and accounts. |
| **NFR-032** | Users SHALL be able to **add new transactions offline**; these SHALL be queued in IndexedDB and synced automatically when connectivity is restored. |
| **NFR-033** | The app SHALL use a **Service Worker** (Workbox-based) with a **Cache-first** strategy for static assets (HTML, CSS, JS, fonts, icons). |
| **NFR-034** | The app SHALL use a **Network-first with cache fallback** strategy for API responses, with a 3-second timeout before falling back to cache. |
| **NFR-035** | The Service Worker SHALL be registered silently and SHALL update itself in the background, prompting the user to reload when a new version is available. |
| **NFR-036** | The offline sync queue SHALL use **optimistic UI updates**: changes appear immediately in the UI and are reconciled with the server on next sync. |
| **NFR-037** | Conflict resolution during sync (e.g., same transaction edited offline and online) SHALL use **last-write-wins** with a server-side `updated_at` timestamp comparison. |
| **NFR-038** | The app SHALL display a persistent **offline indicator banner** when the network is unavailable and a "Synced" confirmation when pending changes are flushed. |
| **NFR-039** | The offline queue SHALL persist across browser restarts and SHALL not be lost unless explicitly cleared by the user. |

---

### 6.5 Accessibility

| ID | Requirement |
|---|---|
| **NFR-040** | The app SHALL conform to **WCAG 2.1 Level AA** guidelines. |
| **NFR-041** | All interactive elements SHALL be focusable and operable via **keyboard** alone; a visible focus ring SHALL be present. |
| **NFR-042** | All images and icons SHALL have descriptive **`alt` text** or `aria-label` attributes. |
| **NFR-043** | All form fields SHALL have associated `<label>` elements or `aria-label`/`aria-labelledby` attributes. |
| **NFR-044** | Error messages SHALL be associated with their form fields via `aria-describedby`. |
| **NFR-045** | Colour contrast for text SHALL meet a minimum ratio of **4.5:1** (WCAG AA) for normal text and **3:1** for large text. |
| **NFR-046** | The app SHALL not rely on colour alone to convey meaning (e.g., budget status uses both colour AND an icon/text label). |
| **NFR-047** | Charts and data visualisations SHALL provide accessible text alternatives (data tables or `aria-label` summaries). |
| **NFR-048** | The app SHALL announce dynamic content updates (e.g., successful transaction add, error messages) via ARIA live regions. |

---

### 6.6 PWA Criteria

| ID | Requirement |
|---|---|
| **NFR-049** | The app SHALL pass all **Lighthouse PWA audits** with a minimum PWA score of **90** in production. |
| **NFR-050** | The app SHALL have a valid **Web App Manifest** (`manifest.json`) with: name, short_name, icons (192×192 and 512×512 PNG), start_url, display: `standalone`, background_color, and theme_color. |
| **NFR-051** | The app SHALL provide an **"Add to Home Screen" (A2HS)** prompt using the `beforeinstallprompt` event, deferred and shown at an appropriate moment. |
| **NFR-052** | The app SHALL have a registered, active Service Worker that serves a custom offline page when no cache is available. |
| **NFR-053** | The app SHALL be served exclusively over **HTTPS** (enforced by Vercel). |
| **NFR-054** | App icons SHALL include maskable icon variants for Android adaptive icons. |
| **NFR-055** | The app SHOULD support the **Share Target API** to allow sharing a file (receipt image) directly from the device gallery into FinTrack. |

---

### 6.7 Maintainability

| ID | Requirement |
|---|---|
| **NFR-056** | All backend database schema changes SHALL be managed through **Alembic migrations**; no ad-hoc schema changes shall be applied to production. |
| **NFR-057** | The backend codebase SHALL maintain a minimum **80% unit test coverage** for business logic modules. |
| **NFR-058** | The frontend codebase SHALL use **TypeScript strict mode** with zero `any` type usage in production code. |
| **NFR-059** | The codebase SHALL be linted using **ESLint + Prettier** (frontend) and **Ruff + Black** (backend) with zero lint errors in CI. |
| **NFR-060** | All API endpoints SHALL be documented via **FastAPI's auto-generated OpenAPI/Swagger UI** (`/docs`), disabled in production, available in staging. |

---

### 6.8 Reliability & Availability

| ID | Requirement |
|---|---|
| **NFR-061** | The system SHALL target **99.5% monthly uptime**, consistent with Vercel's hobby/pro tier SLA. |
| **NFR-062** | Neon's serverless PostgreSQL SHALL auto-scale computes; the system SHALL handle cold-start latency gracefully with connection retry logic. |
| **NFR-063** | Background tasks (recurring transaction creation, notification dispatch via Vercel Cron) SHALL be idempotent: running them multiple times SHALL produce the same result without duplicate records. |
| **NFR-064** | The system SHALL log all unhandled API errors to Vercel's logging service with request ID, user ID (redacted), endpoint, and stack trace. |
| **NFR-065** | Critical data operations (transaction create/update/delete) SHALL use **database transactions** to ensure atomicity. |

---

## 7. Use-Case Descriptions

---

### UC-01: User Registration & Onboarding

| Field | Detail |
|---|---|
| **Use Case ID** | UC-01 |
| **Name** | User Registration & Onboarding |
| **Actor** | Unregistered Visitor |
| **Preconditions** | User has a valid email address; email is not already registered. |
| **Trigger** | User navigates to `/register` or clicks "Sign Up". |

**Main Flow:**
1. User opens FinTrack URL in browser.
2. System displays the landing page with "Get Started" CTA.
3. User clicks "Get Started" and is directed to the Registration page.
4. User fills in: Full Name, Email, Password, Confirm Password.
5. System performs client-side validation (required fields, password strength, email format).
6. User clicks "Create Account".
7. System sends POST `/api/auth/register` with form data.
8. Backend validates email uniqueness, hashes password with Argon2id, creates user record and default household.
9. Backend issues JWT access token + refresh token (httpOnly cookies) and returns 201 with user profile.
10. Frontend stores user context in Zustand; redirects to `/onboarding`.
11. Onboarding wizard prompts user to: add first account, set currency display preference, optionally add first budget.
12. User completes or skips onboarding and lands on the Dashboard.

**Alternative Flows:**
- **A1 (Email already registered):** At step 7, backend returns 409 Conflict. Frontend displays "An account with this email already exists. Log in instead."
- **A2 (Weak password):** Client-side validation at step 5 blocks submission and shows password requirements tooltip.

**Postconditions:** User account created, default Household created with user as Admin, user logged in and on Dashboard.

---

### UC-02: Login & Session Management

| Field | Detail |
|---|---|
| **Use Case ID** | UC-02 |
| **Name** | Login & Session Management |
| **Actor** | Registered User (Admin or Member) |
| **Preconditions** | User has a registered account; account is not locked. |
| **Trigger** | User navigates to `/login`. |

**Main Flow:**
1. User enters email and password on Login page.
2. User clicks "Login".
3. System sends POST `/api/auth/login`.
4. Backend verifies password against Argon2id hash; on success, issues access token + refresh token in httpOnly cookies.
5. Frontend stores minimal user profile (name, role, household_id) in Zustand.
6. System redirects to `/dashboard`.

**Alternative Flows:**
- **A1 (Wrong credentials, attempts < 5):** Backend returns 401. Frontend shows "Incorrect email or password."
- **A2 (5th consecutive failure):** Backend locks account for 15 minutes, sends lockout email, returns 429. Frontend shows "Account temporarily locked. Check your email."
- **A3 (Forgot password):** User clicks "Forgot Password", enters email → receives OTP → submits OTP + new password → password reset, redirected to login.
- **A4 (Token expiry):** Access token expires mid-session; Axios interceptor automatically calls POST `/api/auth/refresh` with refresh cookie; on success, retries original request transparently.

**Postconditions:** User is authenticated with valid session tokens; dashboard loaded.

---

### UC-03: Add an Expense Transaction

| Field | Detail |
|---|---|
| **Use Case ID** | UC-03 |
| **Name** | Add an Expense Transaction |
| **Actor** | Admin or Member |
| **Preconditions** | User is logged in; at least one account exists. |
| **Trigger** | User taps the "+" FAB or navigates to Transactions → Add Expense. |

**Main Flow:**
1. User taps the Quick Add FAB.
2. System displays an Add Expense bottom sheet (mobile) or modal (desktop).
3. User enters: Amount, selects Account, selects Category, enters Date (defaults to today), optionally adds Description, Payee, Tags, and attaches a Receipt.
4. System suggests category based on payee name (if entered) using frequency heuristic.
5. User confirms and taps "Save".
6. If online: System sends POST `/api/transactions` → backend creates record, deducts amount from account balance; frontend updates Zustand cache via TanStack Query invalidation.
7. If offline: System writes to IndexedDB sync queue with optimistic UI update; transaction appears immediately in list with a "pending sync" indicator.
8. System shows a success snackbar: "Expense added ✓". Dashboard stats update.

**Alternative Flows:**
- **A1 (Validation error):** Amount is zero or negative → inline error "Amount must be greater than ₹0".
- **A2 (File too large):** Attachment exceeds 5 MB → error "File must be under 5 MB".
- **A3 (Offline sync later):** When connectivity restored, Service Worker triggers background sync → IndexedDB queue flushed → server confirms → pending indicator removed.

**Postconditions:** Expense transaction created; linked account balance decreased; budget utilisation recalculated.

---

### UC-04: Add an Income Transaction

| Field | Detail |
|---|---|
| **Use Case ID** | UC-04 |
| **Name** | Add an Income Transaction |
| **Actor** | Admin or Member |
| **Preconditions** | User is logged in; at least one account exists. |
| **Trigger** | User navigates to Transactions → Add Income. |

**Main Flow:**
1. User clicks "Add Income" button on the Transactions page.
2. System displays an Add Income form with fields: Amount, Account, Category (income categories), Date, Description, Recurrence, Tags, Attachment.
3. User enters salary income: ₹50,000, Bank Account, Category: Salary, Date: 1st of month, Recurrence: Monthly.
4. User clicks "Save".
5. Backend creates transaction record, credits account balance; sets up recurrence schedule.
6. Frontend refreshes transaction list and dashboard stats.
7. Success toast: "Income added ✓".

**Postconditions:** Income transaction created; linked account balance increased; dashboard net savings updated.

---

### UC-05: Set & Monitor a Monthly Budget

| Field | Detail |
|---|---|
| **Use Case ID** | UC-05 |
| **Name** | Set & Monitor a Monthly Budget |
| **Actor** | Admin |
| **Preconditions** | At least one expense category exists; user is logged in as Admin. |
| **Trigger** | User navigates to Budgets → Create Budget. |

**Main Flow:**
1. Admin navigates to the Budgets page.
2. Admin clicks "New Budget".
3. Admin selects Category: "Food & Dining", Period: Monthly, Limit: ₹8,000, Rollover: Off.
4. Admin clicks "Save Budget".
5. Backend creates budget record. System starts tracking all Food & Dining expenses against this budget.
6. Throughout the month, as expenses accumulate, budget widget on Dashboard updates in real time.
7. At 75% utilisation (₹6,000 spent), system sends push notification: "🟡 Food & Dining budget at 75%".
8. At 90% (₹7,200 spent), system sends push notification: "🔴 Food & Dining budget at 90%".
9. At 100%+ (₹8,001 spent), system sends push notification: "❗ Food & Dining budget exceeded".
10. Admin reviews the Budget detail page showing spent vs. limit breakdown, top merchants, and category chart.

**Postconditions:** Budget active and monitored; notifications dispatched at thresholds.

---

### UC-06: Create & Fund a Savings Goal

| Field | Detail |
|---|---|
| **Use Case ID** | UC-06 |
| **Name** | Create & Fund a Savings Goal |
| **Actor** | Admin or Member |
| **Preconditions** | User is logged in. |
| **Trigger** | User navigates to Savings → Create Goal. |

**Main Flow:**
1. User navigates to Savings Goals page.
2. User clicks "New Goal".
3. User enters: Name: "Emergency Fund", Target: ₹1,00,000, Target Date: 6 months from now, Linked Account: Savings Bank Account, Icon: 🛡️.
4. User clicks "Create Goal".
5. Backend creates savings_goal record.
6. User makes a first contribution: clicks "Add Contribution" → enters ₹10,000 → confirms.
7. Backend creates savings_contribution record, deducts ₹10,000 from linked account, updates goal's saved_amount to ₹10,000.
8. Goal progress card shows: ₹10,000 / ₹1,00,000 (10%), estimated completion in ~5.5 months.
9. At 50% (₹50,000), system sends push notification: "🎉 Emergency Fund 50% reached!".

**Postconditions:** Savings goal created; contributions tracked; account balance updated with each contribution.

---

### UC-07: Record Borrowed Money

| Field | Detail |
|---|---|
| **Use Case ID** | UC-07 |
| **Name** | Record Borrowed Money |
| **Actor** | Admin or Member |
| **Preconditions** | User is logged in; at least one account exists. |
| **Trigger** | User needs to track a loan received. |

**Main Flow:**
1. User navigates to Borrowed & Lent → Borrowed tab.
2. User clicks "Record Borrowing".
3. User enters: From: "Rahul Sharma", Amount: ₹20,000, Date: today, Account Credited: Bank Account, Expected Return: 3 months, Notes: "Emergency medical expense".
4. User clicks "Save".
5. Backend creates borrowed_lent record (type: borrowed), credits Bank Account by ₹20,000, sets status to Active.
6. Record appears in Borrowed list with outstanding amount ₹20,000 and due date.
7. 1 day before due date, system sends push notification reminder.
8. When user repays ₹10,000 partial: clicks "Record Repayment" → Amount: ₹10,000 → account debited. Status changes to "Partially Settled", outstanding becomes ₹10,000.
9. When user repays remaining ₹10,000: status changes to "Settled".

**Postconditions:** Borrowing tracked; account balances updated with each repayment; status progresses to Settled.

---

### UC-08: Generate a Monthly Statement

| Field | Detail |
|---|---|
| **Use Case ID** | UC-08 |
| **Name** | Generate a Monthly Statement |
| **Actor** | Admin or Member |
| **Preconditions** | User is logged in; transactions exist for the selected period. |
| **Trigger** | User navigates to Reports → Monthly Statement. |

**Main Flow:**
1. User navigates to Reports page.
2. User selects "Monthly Statement", chooses Month: October 2026, Account: All.
3. System fetches all transactions for the period and renders an in-app statement with:
   - Opening balance per account.
   - Chronological transaction list with running balance.
   - Category-wise expense summary.
   - Income total, expense total, net savings.
   - Closing balance per account.
4. User reviews the statement.
5. User clicks "Export PDF".
6. System sends GET `/api/reports/statement?month=2026-10&format=pdf`.
7. Backend generates PDF server-side using ReportLab/WeasyPrint, stores in temp Vercel Blob, returns signed URL.
8. Browser downloads the PDF.

**Postconditions:** Statement displayed in-app; PDF downloaded to user's device.

---

### UC-09: Import Bank Statement

| Field | Detail |
|---|---|
| **Use Case ID** | UC-09 |
| **Name** | Import Bank Statement |
| **Actor** | Admin |
| **Preconditions** | Admin is logged in; has a CSV export from their bank. |
| **Trigger** | User navigates to Import → Upload Bank Statement. |

**Main Flow:**
1. Admin navigates to Import page.
2. Admin clicks "Upload CSV".
3. Admin selects file (HDFC Bank CSV export).
4. System detects format and pre-selects "HDFC Bank" column mapping template.
5. System displays preview: first 10 rows with parsed date, description, debit/credit columns highlighted.
6. Admin verifies mapping is correct; clicks "Next".
7. System identifies 3 potential duplicate transactions (same date, amount, description as existing records). Admin reviews and selects "Skip" for all 3 duplicates.
8. System shows all 47 unique transactions. Admin selects 15 "Amazon" transactions and bulk-assigns category "Shopping".
9. Admin clicks "Import 47 Transactions".
10. Backend processes import, creates 47 transaction records, updates account balance.
11. System shows "Import complete: 47 transactions added, 3 skipped (duplicates)."

**Alternative Flows:**
- **A1 (Validation failure):** 2 rows have unparseable dates → system shows error list → Admin fixes CSV → re-uploads.

**Postconditions:** Bank statement transactions imported; account balance updated; duplicates skipped.

---

### UC-10: Offline Usage & Sync

| Field | Detail |
|---|---|
| **Use Case ID** | UC-10 |
| **Name** | Offline Usage & Sync |
| **Actor** | Admin or Member |
| **Preconditions** | App previously opened online; Service Worker active and assets cached. |
| **Trigger** | User loses network connectivity. |

**Main Flow:**
1. User is using FinTrack on mobile. Network drops (underground metro).
2. App detects offline state; displays orange "You are offline – changes will sync when connected" banner.
3. User views cached Dashboard and transaction list (served from IndexedDB / cache).
4. User adds an expense (₹350, Food & Dining, Cash).
5. App writes transaction to IndexedDB sync queue; updates local balance optimistically. Transaction shows "⏳ Pending sync" badge.
6. User adds another expense (₹120, Transportation, Cash). Same queue write.
7. Network reconnects (exits metro station).
8. Service Worker Background Sync fires; app sends queued transactions to backend in order.
9. Backend processes both; returns 201 responses. IndexedDB queue cleared.
10. App removes "Pending sync" badges; shows "✓ 2 transactions synced" toast.
11. TanStack Query refetches account balances and dashboard to reconcile with server truth.

**Alternative Flows:**
- **A1 (Conflict):** Transaction edited offline and also edited online → server's `updated_at` wins (last-write-wins); client displays "Sync conflict resolved" notification.

**Postconditions:** All offline changes synced to server; local state consistent with server state.

---

## 8. Constraints & Assumptions

### 8.1 Technical Constraints

| # | Constraint |
|---|---|
| C-001 | The app MUST deploy entirely within **Vercel free/hobby tier** and **Neon free tier** for initial launch (zero infrastructure cost). |
| C-002 | The backend MUST use **Python 3.11+** and FastAPI; no other backend languages are permitted. |
| C-003 | The frontend MUST use **React 18+ with TypeScript 5+** and Vite as the build tool. |
| C-004 | No Docker is required in the production deployment; Docker is optional for local development only. |
| C-005 | Vercel Functions (serverless) have a maximum execution time of **10 seconds** on the hobby tier; long-running operations MUST be chunked or offloaded to Cron Jobs. |
| C-006 | Neon free tier provides **0.5 GB storage** and **5 GB data transfer/month**; the system MUST stay within these limits under normal usage. |
| C-007 | Vercel Blob free tier provides **5 GB storage**; receipts MUST be sized and limited accordingly. |

### 8.2 Business Constraints

| # | Constraint |
|---|---|
| C-008 | All monetary values MUST be stored and displayed in **INR (₹)** only; no multi-currency support in v1. |
| C-009 | The app MUST NOT store any government-issued ID numbers (Aadhaar, PAN) or bank account numbers; FinTrack is not a regulated financial service. |
| C-010 | The app MUST comply with India's **IT Act 2000** and **IT (Amendment) Act 2008** regarding user data handling. |

### 8.3 Assumptions

| # | Assumption |
|---|---|
| A-001 | Users have access to a modern browser (Chrome 90+, Firefox 90+, Safari 15+, Edge 90+). |
| A-002 | Users are assumed to be comfortable with basic financial terminology (income, expense, budget). |
| A-003 | Bank statement imports will be in CSV format; real-time banking API integrations are out of scope. |
| A-004 | The primary language of the UI is English; regional language support (Hindi, etc.) is deferred to v2. |
| A-005 | The Indian number formatting system (lakhs, crores) will be used for displaying amounts ≥ ₹1,000. |

---

## 9. Requirements Traceability Matrix

| Requirement ID | Module | Use Case(s) | Priority | Status |
|---|---|---|---|---|
| FR-001 to FR-006 | Authentication | UC-01 | High | Planned |
| FR-007 to FR-014 | Authentication | UC-02 | High | Planned |
| FR-015 to FR-018 | Authentication | — | Medium | Planned |
| FR-019 to FR-030 | Dashboard | UC-03, UC-05 | High | Planned |
| FR-031 to FR-039 | Accounts | UC-03, UC-04, UC-07 | High | Planned |
| FR-040 to FR-048 | Income Transactions | UC-04 | High | Planned |
| FR-049 to FR-057 | Expense Transactions | UC-03 | High | Planned |
| FR-058 to FR-063 | Categories | UC-03, UC-04 | High | Planned |
| FR-064 to FR-074 | Budgets | UC-05 | High | Planned |
| FR-075 to FR-082 | Savings Goals | UC-06 | Medium | Planned |
| FR-083 to FR-092 | Borrowed & Lent | UC-07 | Medium | Planned |
| FR-093 to FR-101 | Receipts | UC-03 | Medium | Planned |
| FR-102 to FR-112 | Reports & Statements | UC-08 | High | Planned |
| FR-113 to FR-121 | Import & Export | UC-09 | Medium | Planned |
| FR-122 to FR-129 | Notifications | UC-05, UC-06, UC-07 | Medium | Planned |
| FR-130 to FR-140 | Settings | — | Low | Planned |
| NFR-001 to NFR-010 | Performance | — | High | Planned |
| NFR-011 to NFR-015 | Scalability | — | Medium | Planned |
| NFR-016 to NFR-030 | Security | UC-01, UC-02 | High | Planned |
| NFR-031 to NFR-039 | Offline Capability | UC-10 | High | Planned |
| NFR-040 to NFR-048 | Accessibility | — | Medium | Planned |
| NFR-049 to NFR-055 | PWA Criteria | — | High | Planned |
| NFR-056 to NFR-060 | Maintainability | — | Medium | Planned |
| NFR-061 to NFR-065 | Reliability | — | High | Planned |

---

## Revision History

| Version | Date | Author | Changes |
|---|---|---|---|
| 1.0.0 | 2026-11-29 | FinTrack Team | Initial draft – complete requirements specification |

---

*This document is maintained under version control alongside the FinTrack codebase in the `/docs` directory. All requirement changes must be reviewed and approved before implementation.*
