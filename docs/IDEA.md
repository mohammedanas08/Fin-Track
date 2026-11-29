# FinTrack — Project Idea & Vision Document

> **Version:** 1.0  
> **Status:** Draft — Phase 1 (Requirements & Design)  
> **Target Market:** India 🇮🇳  
> **Currency:** Indian Rupee (INR ₹)

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Project Vision & Mission](#2-project-vision--mission)
3. [The Problem](#3-the-problem)
4. [Target Audience](#4-target-audience)
5. [Core Value Propositions](#5-core-value-propositions)
6. [Key Differentiators](#6-key-differentiators)
7. [High-Level Feature List](#7-high-level-feature-list)
8. [User Personas](#8-user-personas)
9. [Market Context — India](#9-market-context--india)
10. [Success Metrics](#10-success-metrics)
11. [Technology Philosophy](#11-technology-philosophy)
12. [Monetization Philosophy](#12-monetization-philosophy)
13. [Future Roadmap](#13-future-roadmap)

---

## 1. Executive Summary

**FinTrack** is a Progressive Web App (PWA) designed for the Indian market to help individuals, freelancers, and small families take complete control of their personal finances. It runs in any modern browser, installs on any device without an app store, works fully **offline**, and is built from the ground up around **Indian Rupee (INR ₹)** denominations, local banking patterns, and the financial habits unique to Indian households.

FinTrack consolidates income, expenses, accounts, budgets, savings goals, and—crucially—**borrowed and lent money tracking** into one unified platform that generates professional, printable financial statements. The entire stack (React + FastAPI + Neon PostgreSQL) is deployed on Vercel and Neon's generous free tiers, keeping ongoing operational costs at **₹0**.

---

## 2. Project Vision & Mission

### 2.1 Vision Statement

> *"To be the most trusted personal finance companion for every Indian household — accessible offline, affordable always, and built for the way Indians actually manage money."*

### 2.2 Mission Statement

> *"FinTrack empowers Indians to understand, track, and optimize every rupee they earn, spend, save, and lend — through a beautiful, offline-capable web app that requires no installation, no subscription, and no technical expertise."*

### 2.3 Core Principles

| Principle | Description |
|-----------|-------------|
| **Offline-First** | Every core feature works without an internet connection. Data syncs silently when connectivity is restored. |
| **India-Native** | Built for INR ₹, Indian banks, UPI, cash culture, and chit funds from day one — not retrofitted. |
| **Privacy-Respecting** | Financial data never leaves the user's control. No selling of data, no third-party analytics on sensitive records. |
| **Zero Barrier to Entry** | No app store download, no paid subscription to unlock basics, no complex setup required. |
| **Professional Output** | Generates printable statements, PDF reports, and Excel exports that look credible for real use. |
| **Simplicity Over Complexity** | A clean, intuitive UI that a first-time digital finance user can navigate comfortably. |

---

## 3. The Problem

### 3.1 The Fragmented Finances Problem

Millions of Indians manage their money across a patchwork of tools:

- WhatsApp notes and groups for shared expenses
- Paper notebooks and diaries for cash tracking
- Google Sheets (if tech-savvy) for income records
- Bank apps (each bank has its own app — no unified view)
- Mental memory for "I lent ₹5,000 to Ravi last month"
- Separate savings tracking in a physical passbook

The result is **financial blindness**: people don't know their true net worth, don't see where money is leaking, can't reconcile what they've lent vs borrowed, and have no way to generate a coherent picture of their own finances.

### 3.2 Problem Statements

#### Problem 1: No Single Source of Truth

A typical urban Indian might hold:
- 2–3 bank accounts (salary, savings, joint)
- 1–2 credit cards
- A UPI wallet (PhonePe, Google Pay, Paytm)
- Recurring cash transactions (groceries, house help, auto fares)

**No single app** shows all of these in one dashboard. Users are forced to log into 4–5 different apps just to get a snapshot of where they stand financially.

#### Problem 2: No Offline Support in Existing Apps

India's internet connectivity remains inconsistent — particularly in Tier-2 and Tier-3 cities, rural areas, metro commutes, and during travel. Most finance apps are entirely cloud-dependent:

- If the internet goes down, you can't log a transaction
- Expenses logged offline are lost if the app crashes
- Users are forced to remember and log entries retroactively — leading to data loss

**FinTrack solves this** with a true offline-first architecture using IndexedDB and Service Workers, allowing full functionality — adding transactions, viewing balances, checking budgets — with zero internet connection.

#### Problem 3: No INR-Native Design

Most global personal finance apps (Mint, YNAB, PocketSmith) are built for USD. Indian users face:

- Currency formatting mismatches (₹1,00,000 vs $100,000 — the Indian lakh system)
- No understanding of Indian financial concepts (chit funds, recurring deposits, PPF, NPS)
- UI patterns optimized for Western banking, not UPI/IMPS/NEFT flows
- No support for Indian fiscal year (April–March)
- No concept of "giving cash to house help monthly" as a recurring category

**FinTrack is built INR-first**, with Indian number formatting (lakhs and crores), Indian fiscal year support, and category presets relevant to Indian life.

#### Problem 4: The "Who Owes Whom" Problem

Lending and borrowing money informally is deeply embedded in Indian culture:

- Lending to a friend or family member without a written record
- Collecting "chai-paani" money for group outings
- Splitting rent between flatmates
- Giving advance salary to household staff
- Borrowing from parents for a down payment

Over time, these informal debts become **disputes, awkwardness, and lost money** because nobody tracked them properly. Existing apps treat this as a secondary feature; FinTrack treats borrowed/lent tracking as a **first-class module**.

#### Problem 5: No Professional Financial Statements

When a freelancer needs to show income proof to a landlord, or when a small business owner needs to present spending records to a CA, or when someone needs a summary for a loan application — they have no way to generate a professional-looking financial statement from a consumer app.

Existing apps either:
- Don't offer any export
- Offer CSV dumps that require Excel knowledge to present
- Generate ugly, non-printable reports

**FinTrack generates clean, branded, printable PDF statements** that look like bank statements — usable for real-world financial documentation.

#### Problem 6: The Budgeting Failure

Indians who try to budget often fail because:
- Budget apps are too rigid (zero-based budgeting that doesn't match Indian spending patterns)
- No context-aware budget tracking (Diwali spending, wedding season, school fees)
- No proactive alerts before the budget is broken
- No visual, actionable dashboard

FinTrack's budget module is designed around **Indian spending rhythms** — with awareness of seasonal and event-driven expense spikes.

### 3.3 Problem Impact Summary

| Problem | Impact | Current Workaround |
|---------|--------|-------------------|
| Scattered accounts across multiple apps | Cannot see true financial picture | Manual mental math or spreadsheets |
| No offline support | Missed transactions during connectivity loss | Paper notes retroactively entered |
| USD-centric apps | Formatting errors, missing Indian concepts | Using spreadsheets with custom formatting |
| No borrowed/lent tracking | Money disputes, forgotten debts | WhatsApp reminders, memory |
| No professional statements | Cannot use app data for formal purposes | Manual Excel/Word documents |
| Budgeting tool mismatch | Budgets abandoned within weeks | No budgeting at all |

---

## 4. Target Audience

### 4.1 Primary Audience

#### 4.1.1 Salaried Urban Professionals (25–40 years)

- Monthly salary income via NEFT/IMPS
- Multiple bank accounts and 1–2 credit cards
- Regular UPI transactions for daily expenses
- EMIs for home loans, car loans, or personal loans
- SIPs for mutual fund investments
- Aspirational financial goals (house, car, travel fund)
- Tech-comfortable, used to mobile apps

**Pain Points:** Cannot see combined net worth across accounts; credit card expenses tracked separately; no way to know if they're actually saving as planned.

#### 4.1.2 Freelancers & Self-Employed (22–45 years)

- Irregular income (project-based, client payments)
- Mix of business and personal expenses
- Need to track professional expenses for tax purposes
- Income from multiple sources (domestic + international clients)
- No employer-managed payroll; self-manage taxes (ITR filing)
- May operate in both INR and USD but primarily INR

**Pain Points:** Inconsistent monthly income makes budgeting hard; CA needs organized records; no easy income-vs-expense view for tax planning.

#### 4.1.3 Small Families & Households (30–55 years)

- Joint household income management
- Multiple earners with shared expenses
- Tracking domestic help salaries, school fees, groceries, utilities
- Managing household savings goals (emergency fund, children's education)
- Tracking loans given to relatives
- Operating in a mix of cash and digital payments

**Pain Points:** No shared finance tracker; partner doesn't know what's been spent; informal loans to relatives are forgotten; no savings discipline.

### 4.2 Secondary Audience

#### 4.2.1 College Students & Young Adults (18–24 years)

- Living on pocket money or part-time income
- Learning to manage money independently for the first time
- Track hostel/PG expenses, splitting bills with roommates
- Building first savings habit
- Primarily UPI/digital payments

#### 4.2.2 Retired Individuals (55+ years)

- Fixed income (pension, FD interest, rental income)
- Heavy cash usage
- Need simple, large-font, easy-to-read interface
- Tracking medical expenses
- Managing money lent to children

### 4.3 Audience Segments Summary

| Segment | Primary Need | Key Feature Used |
|---------|-------------|-----------------|
| Salaried Professional | Multi-account unified view | Accounts Dashboard, Reports |
| Freelancer | Income tracking, tax records | Income Module, PDF Statements |
| Small Family | Shared household finances | Multi-member access, Categories |
| Student | Simple expense tracking | Quick Add Transaction, Budgets |
| Retired | Easy income & expense tracking | Dashboard, Cash Account |

---

## 5. Core Value Propositions

### 5.1 "One App, All Your Money"

FinTrack is the **single source of truth** for a user's complete financial picture. Whether money lives in an SBI savings account, an ICICI credit card, a PhonePe wallet, or a physical cash wallet — it all appears in one unified dashboard with real-time balance calculations.

### 5.2 "Works Even When India's Internet Doesn't"

FinTrack is built offline-first. Users in a metro commute, a basement office, Tier-3 towns, or during network outages can:
- Add and view transactions
- Check account balances
- Review budgets
- See savings progress

Data syncs silently and automatically when connectivity returns. **No internet? No problem.**

### 5.3 "Built for ₹ — Not $"

Every design decision respects Indian financial conventions:
- Numbers formatted as ₹1,23,456.78 (lakh-crore system, not million-billion)
- Indian fiscal year (April to March) for annual reports
- Preset categories for Indian expenses (domestic help, auto fare, festival shopping, school fees, chit fund)
- Support for Indian payment methods (Cash, UPI, NEFT/IMPS, Cheque, Credit Card, Debit Card)
- Income categories relevant to India (salary, freelance, rental, agri income, pension, gifted money)

### 5.4 "Track Every Rupee You Lend or Borrow"

The dedicated **Borrowed/Lent** module ensures that informal money flows are as trackable as bank transactions:
- Record who you lent to, when, and for what reason
- Record what you've borrowed and from whom
- Track partial repayments
- Send friendly reminders
- See the full settlement history
- Never lose track of informal credit again

### 5.5 "Print a Statement That Looks Like a Bank Statement"

FinTrack generates **professional-grade PDF and Excel reports**:
- Monthly/annual income and expense statements
- Account-wise transaction history
- Budget utilization reports
- Net worth snapshots
- Savings goal progress reports

These are formatted to be shareable with CAs, landlords, lenders, and family members — not raw CSV data.

### 5.6 "Zero Cost — Forever"

FinTrack is designed to run at **absolutely zero infrastructure cost** using:
- **Vercel** free tier for frontend and backend serverless functions
- **Neon PostgreSQL** free tier for database storage
- **Vercel Blob** for receipt storage

This means no surprise bills, no "upgrade to premium" pressure for basic features, and sustainable operation at personal-project scale.

---

## 6. Key Differentiators

### 6.1 Differentiator Matrix

| Feature | FinTrack | Walnut (India) | Money View | Spendee | YNAB |
|---------|----------|---------------|------------|---------|------|
| PWA — no app store install | ✅ | ❌ Native app | ❌ Native app | ❌ Native app | ✅ |
| True offline support | ✅ | ❌ | ❌ | ❌ | Partial |
| INR ₹ native formatting | ✅ | ✅ | ✅ | ❌ | ❌ |
| Indian fiscal year support | ✅ | Partial | Partial | ❌ | ❌ |
| Indian expense categories | ✅ | ✅ | ✅ | ❌ | ❌ |
| Borrowed/lent tracking | ✅ First-class | ❌ | ❌ | ❌ | ❌ |
| Professional PDF statements | ✅ | ❌ | Limited | ❌ | ❌ |
| Receipt photo attachment | ✅ | ❌ | ❌ | ✅ | ❌ |
| Budget management | ✅ | Partial | ✅ | ✅ | ✅ |
| Savings goals | ✅ | ❌ | Partial | ✅ | ✅ |
| Multi-account management | ✅ | ✅ | ✅ | ✅ | ✅ |
| Bank SMS auto-import | ❌ (Phase 2) | ✅ | ✅ | ❌ | ❌ |
| Zero subscription cost | ✅ | ✅ (freemium) | ✅ (freemium) | ❌ | ❌ |
| Open source / self-hostable | ✅ | ❌ | ❌ | ❌ | ❌ |
| Excel/CSV import | ✅ | ❌ | ❌ | ❌ | ✅ |

### 6.2 Differentiator Deep Dives

#### 6.2.1 PWA Offline-First Architecture

FinTrack uses a **Service Worker + IndexedDB (Dexie.js)** architecture:

```
User adds transaction offline
         ↓
Stored immediately in IndexedDB (Dexie.js)
         ↓
UI reflects the change instantly
         ↓
When connectivity restored → Sync queue flushes to Neon PostgreSQL
         ↓
Conflicts resolved with last-write-wins + server timestamp strategy
```

This is not "cache for a few hours" offline support — it's true, indefinite offline capability. Users who travel, commute, or live in areas with patchy internet lose zero data.

#### 6.2.2 INR-Native Design

The Indian numbering system (lakhs and crores) is fully implemented throughout:

- Display: ₹12,34,567.89
- Compact display: ₹12.3L (12.3 lakhs), ₹1.2Cr (1.2 crores)
- Input masks accept both international (1234567) and Indian (12,34,567) number formats
- All charts and graphs use Indian number abbreviations
- Fiscal year reports run April–March by default (configurable)

#### 6.2.3 Borrowed/Lent as a First-Class Module

This is FinTrack's most unique offering compared to any existing finance app. The module includes:

- **Lending record**: Date, person, amount, reason, expected return date
- **Borrowing record**: Date, lender, amount, reason, agreed repayment plan
- **Partial settlements**: Track incremental repayments
- **Outstanding balance**: See how much is still owed at a glance
- **Reminder system**: Mark a record as "pending reminder"
- **Settlement history**: Full audit trail of all payments made
- **Impact on net worth**: Lent money counts as an asset; borrowed money counts as a liability in net worth calculation

#### 6.2.4 Professional Printable Statements

FinTrack generates statements that mirror real bank statements:

- **Header**: FinTrack logo, user name, account name, period
- **Summary section**: Opening balance, total credits, total debits, closing balance
- **Transaction table**: Date, description, category, debit/credit, running balance
- **Footer**: Generation timestamp, page numbers
- **Export formats**: PDF (via browser print API), Excel (xlsx), CSV

These statements are suitable for:
- CA/accountant review for ITR filing
- Proof of income for landlords
- Personal financial record-keeping
- Sharing with a spouse or family member

---

## 7. High-Level Feature List

### 7.1 Module Overview

```
FinTrack
├── Authentication & Security
├── Dashboard
├── Accounts Management
├── Transactions
│   ├── Income
│   └── Expenses
├── Budgets
├── Savings Goals
├── Borrowed / Lent Money
├── Receipts & Attachments
├── Reports & Statements
├── Import & Export
├── Notifications & Reminders
└── Settings & Configuration
```

### 7.2 Feature Details by Module

---

#### 🔐 Module 1: Authentication & Security

| Feature | Description | Priority |
|---------|-------------|----------|
| Email + Password Registration | Secure sign-up with Argon2id password hashing | P0 |
| JWT Authentication | Access tokens (15 min) + Refresh tokens (30 days) in httpOnly cookies | P0 |
| Session Management | View and revoke active sessions across devices | P1 |
| Account Lockout | Temporary lockout after 5 failed login attempts | P1 |
| Password Change | Secure password update flow with current password verification | P1 |
| Account Deletion | Full GDPR-compliant data deletion | P2 |

---

#### 📊 Module 2: Dashboard

| Feature | Description | Priority |
|---------|-------------|----------|
| Net Worth Summary | Total assets minus total liabilities (including lent/borrowed) | P0 |
| Monthly Cash Flow | Income vs Expenses for current month with trend arrow | P0 |
| Account Balances Widget | All accounts at a glance with quick balance total | P0 |
| Recent Transactions Feed | Last 10 transactions with category icon and amount | P0 |
| Budget Utilization Cards | Each active budget with progress bar (₹ spent / ₹ budgeted) | P0 |
| Savings Goals Progress | Visual progress bars for each active savings goal | P1 |
| Borrowed/Lent Summary | Outstanding amounts owed to/from user | P1 |
| Expense Breakdown Chart | Donut/pie chart of spending by category for current month | P1 |
| Income vs Expense Trend | 6-month bar chart showing monthly cash flow trends | P1 |
| Quick Add Transaction | One-tap floating button to quickly log a transaction | P0 |

---

#### 🏦 Module 3: Accounts Management

| Feature | Description | Priority |
|---------|-------------|----------|
| Account Types | Bank Account, Cash Wallet, Credit Card, Digital Wallet (UPI), Investment Account | P0 |
| Add/Edit/Delete Account | Full CRUD with account name, type, initial balance, currency (INR default) | P0 |
| Account Icon & Color | Visual customization for quick identification | P1 |
| Balance History | View balance over time for any account | P1 |
| Account Notes | Free-text notes (e.g., bank name, branch, IFSC) | P2 |
| Account Archiving | Archive inactive accounts without deleting history | P2 |
| Credit Card Specific | Credit limit tracking, available credit display, payment due date | P1 |
| Transfer Between Accounts | Record money moved between own accounts without double-counting | P0 |

---

#### 💸 Module 4: Transactions (Income & Expense)

| Feature | Description | Priority |
|---------|-------------|----------|
| Add Income | Date, amount, category, account, description, tags, receipt | P0 |
| Add Expense | Date, amount, category, account, description, tags, receipt | P0 |
| Edit & Delete Transaction | Full edit and soft-delete with audit trail | P0 |
| Transaction Categories | Preset Indian categories + user-defined custom categories | P0 |
| Recurring Transactions | Daily, weekly, monthly, quarterly, yearly recurring entries | P1 |
| Split Transaction | Split one payment across multiple categories | P1 |
| Transaction Search | Full-text search across description, notes, tags | P1 |
| Filters & Sorting | Filter by date range, account, category, type, amount range | P1 |
| Pagination | Paginated list view with configurable page size | P0 |
| Bulk Edit | Select multiple transactions and edit category, account, or delete | P2 |
| Transaction Tags | Custom tags for cross-category grouping (e.g., "business", "travel") | P2 |
| Receipt Attachment | Upload photo/PDF receipt per transaction | P1 |
| Notes Field | Free-text notes for each transaction | P0 |

**Preset Expense Categories:**

| Category | Sub-examples |
|----------|-------------|
| 🏠 Housing | Rent, Maintenance, Electricity, Water, Gas, Internet |
| 🛒 Groceries | Supermarket, Kirana store, Online grocery |
| 🚗 Transport | Petrol, Auto fare, Metro, Cab (Ola/Uber), Parking |
| 🍽️ Food & Dining | Restaurant, Zomato/Swiggy, Canteen, Chai |
| 🏥 Health | Doctor, Medicines, Hospital, Lab tests, Insurance |
| 📚 Education | School fees, Tuition, Books, Online courses |
| 👔 Clothing | Clothes, Footwear, Accessories |
| 🎉 Entertainment | Movies, OTT subscriptions, Events, Sports |
| 🕯️ Festivals | Diwali, Holi, Eid, Christmas, Rakhi, Puja |
| 🧹 Household Help | Maid salary, Cook, Driver, Watchman |
| 📱 Utilities | Mobile recharge, DTH, Broadband |
| 🏦 Banking & Finance | Loan EMI, Credit card bill, Bank charges |
| 💊 Personal Care | Salon, Gym, Toiletries |
| 🎁 Gifts | Birthday gifts, Wedding gifts |
| ✈️ Travel | Flights, Hotels, Holiday packages |
| 🌾 Agriculture | Seeds, Fertilizers, Equipment (rural users) |

**Preset Income Categories:**

| Category | Description |
|----------|-------------|
| 💼 Salary | Monthly salary, bonus, incentives |
| 🏢 Freelance | Project income, consulting fees |
| 🏘️ Rental Income | Property rent received |
| 📈 Investment Returns | FD interest, mutual fund returns, dividends |
| 🏛️ Pension | Government pension, retirement income |
| 🎁 Gift / Transfer | Money received as gift from family |
| 🌾 Agricultural Income | Crop income (exempt from tax in India) |
| 💸 Other Income | Miscellaneous, cashback, refunds |

---

#### 📋 Module 5: Budgets

| Feature | Description | Priority |
|---------|-------------|----------|
| Create Budget | Set a spending limit for a category or group of categories | P0 |
| Budget Period | Monthly, weekly, quarterly, annual | P0 |
| Budget Progress | Real-time ₹ spent vs ₹ budgeted with progress bar | P0 |
| Over-Budget Alerts | Notification when 80% and 100% of budget is consumed | P1 |
| Budget vs Actual Report | Month-over-month comparison of budgets | P1 |
| Rollover Budgets | Carry unspent amount to next period (optional) | P2 |
| Budget Templates | Pre-set budget templates for common Indian households | P2 |

---

#### 🎯 Module 6: Savings Goals

| Feature | Description | Priority |
|---------|-------------|----------|
| Create Goal | Name, target amount, target date, linked account | P0 |
| Contribute to Goal | Manually log a contribution with date and amount | P0 |
| Goal Progress | Visual progress bar + ₹ remaining + days remaining | P0 |
| Projected Completion | "At current rate, you'll reach this goal by [date]" | P1 |
| Goal Categories | Emergency Fund, Travel, Education, Wedding, Home, Vehicle, Other | P1 |
| Goal Completion Celebration | Confetti / success animation on goal completion | P2 |
| Withdraw from Goal | Record withdrawal (partial or full) with reason | P1 |

---

#### 🤝 Module 7: Borrowed / Lent Money

| Feature | Description | Priority |
|---------|-------------|----------|
| Record Lending | Person, amount, date, reason, expected return date | P0 |
| Record Borrowing | Person, amount, date, reason, repayment plan | P0 |
| Mark Partial Settlement | Log a partial repayment against an open record | P0 |
| Mark Fully Settled | Close a record once fully repaid | P0 |
| Outstanding Summary | Total lent outstanding, total borrowed outstanding | P0 |
| Settlement History | Full history of all payments against a record | P0 |
| Overdue Tracking | Highlight records where the expected return date has passed | P1 |
| Net Position | Lent minus borrowed = your net informal credit position | P1 |
| Net Worth Integration | Lent money shown as asset; borrowed money shown as liability | P1 |

---

#### 🧾 Module 8: Receipts & Attachments

| Feature | Description | Priority |
|---------|-------------|----------|
| Upload Receipt | Attach photo (JPEG/PNG) or PDF to any transaction | P1 |
| View Receipt | In-app receipt viewer (image or PDF preview) | P1 |
| Download Receipt | Download original file | P1 |
| Delete Receipt | Remove attached receipt (with confirmation) | P1 |
| Storage via Vercel Blob | Secure private URL storage, not publicly accessible | P1 |

---

#### 📄 Module 9: Reports & Statements

| Feature | Description | Priority |
|---------|-------------|----------|
| Monthly Summary Report | Income, expenses, savings rate, top categories for a month | P0 |
| Annual Summary Report | Full-year income vs expense with month-by-month breakdown | P0 |
| Account Statement | Bank-statement-style transaction list for any account + period | P0 |
| Category Drill-down | Click any category to see all transactions under it | P1 |
| Net Worth Snapshot | Current assets vs liabilities with breakdown | P1 |
| Budget Utilization Report | All budgets for a period with actual vs budgeted | P1 |
| Savings Goals Report | All goals with progress, contributions, and projections | P1 |
| Borrowed/Lent Report | All open and settled records with status | P1 |
| Export to PDF | Generate print-ready PDF statement via browser print API | P0 |
| Export to Excel (.xlsx) | Full transaction data in formatted Excel workbook | P1 |
| Export to CSV | Raw transaction data for external analysis | P1 |

---

#### 📥 Module 10: Import & Export

| Feature | Description | Priority |
|---------|-------------|----------|
| CSV Import | Import transactions from a CSV file (custom column mapping) | P1 |
| Bank Statement Import | Parse common Indian bank statement CSV formats (SBI, HDFC, ICICI) | P2 |
| Full Data Export | Export all data as JSON for backup or migration | P1 |
| Import Validation | Preview imported rows, flag errors before committing | P1 |

---

#### 🔔 Module 11: Notifications & Reminders

| Feature | Description | Priority |
|---------|-------------|----------|
| Budget Alert | In-app notification at 80% and 100% budget utilization | P1 |
| Borrowed/Lent Reminder | Manual reminder flag for overdue records | P1 |
| Recurring Transaction Alert | Reminder when a recurring transaction is due | P2 |
| Savings Goal Milestone | Alert when a savings milestone (25%, 50%, 75%, 100%) is reached | P2 |

---

#### ⚙️ Module 12: Settings & Configuration

| Feature | Description | Priority |
|---------|-------------|----------|
| Profile Management | Name, email, avatar | P0 |
| Password Change | Secure password update | P0 |
| Fiscal Year Setting | April–March (default) or January–December | P1 |
| Currency Display | INR ₹ (default); number format (Indian / International) | P0 |
| Default Account | Set a default account for quick-add transactions | P1 |
| Theme | Light, Dark, System default | P1 |
| Data Export | Download all user data as JSON (GDPR right to data portability) | P1 |
| Account Deletion | Permanently delete account and all associated data | P1 |
| Session Management | View all active sessions; revoke individual sessions | P1 |

---

### 7.3 Priority Legend

| Priority | Label | Description |
|----------|-------|-------------|
| **P0** | Must Have | Core MVP — app is unusable without this |
| **P1** | Should Have | Significantly enhances usability; targets Phase 4–6 |
| **P2** | Nice to Have | Quality of life features; Phase 7–8 or post-launch |

---

## 8. User Personas

### Persona 1: Arjun Sharma — The Salaried Professional

> **Age:** 29 | **City:** Bengaluru | **Occupation:** Software Engineer | **Income:** ₹1.2L/month

Arjun gets his salary in SBI, spends via HDFC credit card, and uses Google Pay for daily UPI transactions. He opened a Zerodha account for investments but doesn't track them. He lent ₹20,000 to his college friend Rohan six months ago and has forgotten the exact amount. His wife manages grocery expenses from a separate joint account.

**FinTrack helps Arjun by:**
- Combining SBI, HDFC credit card, Google Pay wallet, and joint account in one dashboard
- Tracking the loan to Rohan with the original amount and partial repayments
- Generating an annual report for his CA during ITR filing season (July)
- Setting a ₹8,000 monthly budget for dining and getting alerts before he exceeds it

---

### Persona 2: Priya Menon — The Freelance Designer

> **Age:** 32 | **City:** Kochi | **Occupation:** Graphic Designer | **Income:** ₹60K–₹1.2L/month (variable)

Priya invoices clients monthly but payment timelines vary. She has 3 active clients, works from home, and needs to track deductible business expenses separately for her CA. Her internet cuts out regularly during monsoon season.

**FinTrack helps Priya by:**
- Logging income by client with notes linking to invoice numbers
- Tagging expenses as "business" or "personal" for tax separation
- Working fully offline during internet outages — syncing when connectivity is restored
- Generating an income statement for her CA in a professional PDF format

---

### Persona 3: Meenakshi & Ramesh Iyer — The Small Family

> **Ages:** 45 & 48 | **City:** Coimbatore | **Occupation:** Teacher & Small Business Owner

The Iyers have one joint bank account, two children in school, and manage the household budget. They lend money to relatives regularly and sometimes can't remember who owes what. Meenakshi uses cash for most purchases.

**FinTrack helps the Iyers by:**
- Tracking cash transactions and bank transactions in separate accounts
- Maintaining a clear record of all family loans with settlement tracking
- Setting school fees and household budgets that both can see
- Generating a monthly household financial summary they review together

---

## 9. Market Context — India

### 9.1 Why India, Why Now

| Indicator | Data |
|-----------|------|
| Smartphone users in India | 650+ million (2024) |
| UPI transactions per month | 10+ billion (FY2024) |
| Digital payment adoption growth | 76% YoY (NPCI data) |
| Percentage with internet access | ~55% (but growing rapidly in Tier-2/3) |
| Middle class size (target segment) | ~400 million people |
| Personal finance app downloads (India, 2023) | 150M+ across all apps |

### 9.2 The Gap

Despite explosive digital payment adoption, **personal finance management has not kept pace**:

- Indians know _how_ to pay digitally, but don't _track_ what they're spending
- Existing apps (Walnut, MoneyView) rely heavily on SMS parsing — which breaks with new banking security changes (OTP-based, masked messages)
- No app caters specifically to offline users in Tier-2/3 India
- No app treats informal lending as a first-class feature despite its cultural prevalence

FinTrack is positioned to fill this gap by being **the most India-aware, offline-capable, feature-complete personal finance PWA** available.

### 9.3 Indian Financial Habits FinTrack Accounts For

| Habit | FinTrack Accommodation |
|-------|------------------------|
| Paying house help in cash monthly | "Household Help" category; Cash account type |
| Festivals causing expense spikes | "Festivals" category; seasonal budget templates |
| Chit funds (rotating savings) | Savings Goals module; custom income category |
| Lending money to relatives | First-class Borrowed/Lent module |
| Indian number system (lakh/crore) | Native INR formatting throughout |
| Cash-heavy transactions | Cash account type; cash-specific workflows |
| April–March fiscal year | Configurable fiscal year; April-default for annual reports |
| Multiple bank accounts | Multi-account management; unified dashboard |
| CA-based tax filing (July deadline) | PDF/Excel statement export for CA sharing |
| Joint family finances | Multi-member account (Phase 2 roadmap) |

---

## 10. Success Metrics

### 10.1 Product Health Metrics (Post-Launch)

| Metric | Target (Month 3) | Target (Month 12) |
|--------|-----------------|------------------|
| Registered users | 100 | 1,000+ |
| Monthly active users (MAU) | 60% of registered | 65% of registered |
| Average transactions logged/user/month | 20+ | 30+ |
| Offline sync events (proves offline use) | Tracked via analytics | 20%+ of sessions |
| PDF statement exports | 10/month | 100+/month |
| Borrowed/lent records created | 20% of users | 30% of users |
| Lighthouse PWA score | 90+ | 95+ |
| App load time (3G) | <3s | <2s |
| User-reported satisfaction | — | 4.2+/5 |

### 10.2 Technical Quality Metrics

| Metric | Target |
|--------|--------|
| Backend test coverage | 80%+ |
| Frontend component test coverage | 70%+ |
| API response time (p95) | <500ms |
| Neon database query performance (p95) | <100ms |
| PWA installability score | 100/100 |
| Offline functionality score | 100% of core flows |
| Zero infrastructure cost | ₹0/month |

---

## 11. Technology Philosophy

FinTrack's technology choices are guided by **three constraints** and **three principles**:

### Constraints
1. **Zero infrastructure cost** — Must run entirely on free tiers (Vercel + Neon)
2. **Solo/small team maintainability** — Stack must be learnable and debuggable by a single developer
3. **Indian connectivity reality** — Must work on slow and intermittent connections

### Principles
1. **Progressive Enhancement** — The app works at the lowest capability level and enhances upward
2. **Data Sovereignty** — User data is never shared, sold, or used for ML training
3. **Standard Web APIs** — Prefer web platform standards over heavy libraries to reduce bundle size

### Technology Choices

| Layer | Technology | Rationale |
|-------|-----------|-----------|
| Frontend Framework | React 18 + TypeScript | Industry standard, strong ecosystem, type safety |
| Build Tool | Vite | Fastest dev experience, excellent PWA plugin |
| Styling | Tailwind CSS | Utility-first, consistent design system, small bundle |
| State Management | Zustand + TanStack Query | Lightweight global state; server state caching |
| Offline DB | Dexie.js (IndexedDB) | Most ergonomic IndexedDB wrapper; reliable offline |
| PWA Layer | Vite PWA Plugin + Workbox | Service worker management; offline strategy |
| Routing | React Router v6 | Standard, file-based routing |
| Backend Framework | FastAPI (Python) | Fast, automatic OpenAPI docs, async, type-safe |
| Deployment (Backend) | Vercel Functions | Serverless Python, free tier, auto-scaling |
| Database | Neon PostgreSQL | Serverless Postgres, free tier, Vercel integration |
| ORM | SQLAlchemy (async) | Mature, type-safe, Neon-compatible |
| Migrations | Alembic | Standard migration tool for SQLAlchemy |
| File Storage | Vercel Blob | Free tier, private URLs, CDN delivery |
| Auth | JWT + httpOnly cookies | Secure, stateless, works with serverless |

---

## 12. Monetization Philosophy

FinTrack is designed as an **open-source, free-forever personal project** in its initial form. There is no current plan to monetize. Future monetization options, should the project grow, could include:

| Model | Description | Philosophy |
|-------|-------------|-----------|
| Freemium | Free tier with limits; paid for unlimited accounts/goals | Never paywalls core tracking features |
| One-time purchase | ₹299–₹499 one-time unlock for premium features | No subscription fatigue |
| Self-hosting tier | Paid support for self-hosted deployments | Community-friendly |
| Open source sponsorship | GitHub Sponsors / Buy Me a Chai | Low-pressure, community-driven |

> **Principle:** The features that matter most to everyday Indian users — tracking, budgeting, statements, offline support — will always be free.

---

## 13. Future Roadmap

The following features are **explicitly out of scope for v1.0** but are planned for future phases:

| Feature | Description | Phase |
|---------|-------------|-------|
| Bank SMS Auto-Import | Parse Indian bank SMS for automatic transaction import | v2.0 |
| Multi-member Household | Invite a spouse/family member to shared finance tracking | v2.0 |
| Investment Portfolio Tracking | Mutual funds, stocks, FDs, PPF, NPS via manual entry | v2.0 |
| Tax Planning Module | ITR-ready income summary, 80C deduction tracking | v2.0 |
| WhatsApp Integration | Send weekly summary to self via WhatsApp | v3.0 |
| Bill Reminders | Track recurring bills (electricity, credit card, EMI) with due date alerts | v2.0 |
| Chit Fund Tracker | Dedicated module for rotating savings group management | v2.0 |
| Insurance Tracking | Log insurance policies, premium due dates, coverage amounts | v2.0 |
| Loan Management | EMI schedule with amortization table for home/car/personal loans | v2.0 |
| Split Expenses | Splitwise-style bill splitting with friends | v3.0 |
| Android/iOS Native App | Native wrapper (Capacitor) for app store distribution | v3.0 |
| AI Categorization | ML-powered automatic transaction categorization | v3.0 |
| Voice Entry | "Hey FinTrack, I spent 500 on groceries" | v3.0 |

---

## Document Metadata

| Field | Value |
|-------|-------|
| Document | IDEA.md |
| Project | FinTrack — Personal Finance & Expense Manager |
| Author | FinTrack Team |
| Created | 2024 |
| Last Updated | Phase 1 — Requirements & Design |
| Status | Approved for Phase 2 |
| Related Documents | REQUIREMENTS.md, ARCHITECTURE.md, DATABASE.md, PLANNING.md |

---

*FinTrack — Every Rupee Counts.* 🇮🇳
