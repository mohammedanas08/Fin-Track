# FinTrack — Business Rules & Financial Logic Reference

> **Version:** 1.0.0  
> **Status:** Canonical  
> **Audience:** Backend engineers, frontend developers, QA engineers  
> **Last Updated:** 2026-11-29

This document is the single source of truth for all financial calculation rules, domain logic, and
behavioural constraints in FinTrack. Every rule is assigned a unique identifier (`BR-XXX`) so it
can be referenced precisely from code comments, test cases, and GitHub issues.

---

## Table of Contents

1. [Account Balance Calculation](#1-account-balance-calculation)
2. [Net Worth Calculation](#2-net-worth-calculation)
3. [Budget Rules](#3-budget-rules)
4. [Savings Goal Progress](#4-savings-goal-progress)
5. [Borrowed / Lent Lifecycle](#5-borrowed--lent-lifecycle)
6. [Transaction Ordering Rules](#6-transaction-ordering-rules)
7. [Bank Statement Import Rules](#7-bank-statement-import-rules)
8. [Report Period Rules](#8-report-period-rules)
9. [Category Hierarchy Rules](#9-category-hierarchy-rules)
10. [Multi-Account Transfer Rules](#10-multi-account-transfer-rules)
11. [Recurring Transaction Rules](#11-recurring-transaction-rules)
12. [Currency Formatting Rules](#12-currency-formatting-rules)
13. [Soft Delete Rules](#13-soft-delete-rules)

---

## 1. Account Balance Calculation

### 1.1 Standard Asset Accounts (Bank, Cash, Wallet)

| Rule ID | Rule |
|---------|------|
| **BR-001** | An account's **current balance** is always calculated from its `opening_balance` plus the sum of all non-deleted credit transactions minus the sum of all non-deleted debit transactions within that account. |
| **BR-002** | `current_balance = opening_balance + SUM(credits) − SUM(debits)` where credits are transactions with `type = 'income'` or transfers received, and debits are `type = 'expense'` or transfers sent. |
| **BR-003** | `opening_balance` is a fixed value set at account creation time and is **never recalculated** from historical data. It represents the balance at the moment of account onboarding. |
| **BR-004** | Soft-deleted transactions (`deleted_at IS NOT NULL`) are **excluded** from balance calculations entirely. |
| **BR-005** | Pending transactions (future-dated beyond today) are **excluded** from the **current** balance but **included** in the **projected** balance. |

**Formula (pseudocode):**

```
function calculateAccountBalance(accountId, asOf = today):
    account = fetchAccount(accountId)
    transactions = fetchTransactions(
        accountId   = accountId,
        deletedAt   = null,          # exclude soft-deleted
        date        <= asOf          # only settled transactions
    )

    totalCredits = SUM(t.amount for t in transactions where t.direction == 'CREDIT')
    totalDebits  = SUM(t.amount for t in transactions where t.direction == 'DEBIT')

    return account.openingBalance + totalCredits - totalDebits
```

### 1.2 Credit Card Accounts — Special Handling

Credit card accounts follow the **liability** accounting model, which inverts the direction
interpretation compared to asset accounts.

| Rule ID | Rule |
|---------|------|
| **BR-006** | Credit card accounts have an `account_type = 'credit_card'` flag and are treated as **liabilities**. A higher balance means more debt owed. |
| **BR-007** | For credit cards, `current_balance = opening_balance + SUM(purchases) − SUM(payments)`. The balance represents the **amount currently owed** to the bank. |
| **BR-008** | A credit card **purchase** (spending) **increases** the outstanding balance (adds to liability). |
| **BR-009** | A credit card **payment** (paying the bill) **decreases** the outstanding balance (reduces liability). |
| **BR-010** | The `credit_limit` field on the account stores the card's maximum credit. The **available credit** is `credit_limit − current_balance`. |
| **BR-011** | A warning is surfaced in the UI when `current_balance / credit_limit ≥ 0.80` (utilisation ≥ 80%). |
| **BR-012** | When a credit card account is included in Net Worth (see Section 2), its balance is added as a **negative** value (liability). |
| **BR-013** | The `opening_balance` for a credit card represents the amount already owed at the time of account creation (pre-existing debt). It defaults to `0` if the card has no existing balance. |

**Example:**

```
Credit card opening_balance = ₹5,000  (pre-existing debt)
Purchases this month        = ₹12,000
Payments made               = ₹10,000

current_balance = 5,000 + 12,000 − 10,000 = ₹7,000  (owed to bank)
available_credit = 50,000 − 7,000 = ₹43,000
```

---

## 2. Net Worth Calculation

| Rule ID | Rule |
|---------|------|
| **BR-014** | Net worth is calculated as: `net_worth = SUM(asset_balances) − SUM(liability_balances)`. |
| **BR-015** | **Asset accounts** included: `bank`, `cash`, `wallet`, `savings_account`, `investment`. |
| **BR-016** | **Liability accounts** included: `credit_card`. Their current balance (amount owed) is subtracted. |
| **BR-017** | **Excluded from net worth**: `loan` accounts where FinTrack only tracks repayments but not the full debt (unless explicitly flagged `include_in_net_worth = true`). |
| **BR-018** | Active, non-settled **Borrowed** amounts (money the user borrowed from someone) are treated as liabilities and **subtracted** from net worth when `include_borrowed_in_net_worth` setting is enabled. |
| **BR-019** | Active, non-settled **Lent** amounts (money owed to the user) are treated as assets and **added** to net worth when `include_lent_in_net_worth` setting is enabled. |
| **BR-020** | Net worth is a **point-in-time** calculation. It reflects the state as of the queried date. |
| **BR-021** | Soft-deleted accounts are **excluded** from net worth. |
| **BR-022** | Net worth history is stored as daily snapshots in the `net_worth_snapshots` table to power the trend chart on the dashboard without recalculating from scratch on every load. |

**Formula:**

```
net_worth =
    SUM(balance for account in accounts where type IN ['bank','cash','wallet','savings_account','investment'] and deleted_at IS NULL)
    − SUM(balance for account in accounts where type = 'credit_card' and deleted_at IS NULL)
    [− SUM(outstanding_amount for borrowed in borrowed_lent where type='borrowed' and status != 'settled' and deleted_at IS NULL)]  // if setting enabled
    [+ SUM(outstanding_amount for lent in borrowed_lent where type='lent' and status != 'settled' and deleted_at IS NULL)]         // if setting enabled
```

---

## 3. Budget Rules

### 3.1 Budget Period & Reset

| Rule ID | Rule |
|---------|------|
| **BR-023** | Budgets operate on a **monthly period** by default. A budget period spans from the 1st to the last day of a calendar month. |
| **BR-024** | A new budget period record is **auto-created** at the start of each month for all active budgets. This creation is triggered by the Vercel Cron job running at `00:01` on the 1st of each month. |
| **BR-025** | A budget is defined per category and per period: `(user_id, category_id, year, month)` forms a unique constraint. |
| **BR-026** | The `budget_amount` on a budget record is the **planned spending limit** for that category in that period. |
| **BR-027** | The **budget start day** can be customised per user via `settings.budget_start_day` (1–28). When set to, e.g., the 15th, a budget period runs from the 15th of one month to the 14th of the next. |

### 3.2 Rollover Option

| Rule ID | Rule |
|---------|------|
| **BR-028** | When a budget has `rollover_enabled = true`, any **unspent** amount from the previous period is **carried forward** and added to the current period's effective limit. |
| **BR-029** | Rollover is **one-way**: underspend rolls forward; overspend does **not** roll forward (the new period always starts with at least `budget_amount`). |
| **BR-030** | `effective_limit = budget_amount + MAX(0, previous_period_unspent)` |
| **BR-031** | Rollover accumulation is **capped** at `max_rollover_months × budget_amount` to prevent unrealistic balances. The default cap is 3 months. This is configurable per budget via `max_rollover_cap`. |
| **BR-032** | When rollover is **disabled** (default), the effective limit equals the `budget_amount` exactly. |

### 3.3 Spending Tracking & Alerts

| Rule ID | Rule |
|---------|------|
| **BR-033** | `amount_spent` for a budget period = SUM of all non-deleted expense transactions in that category during the period's date range. |
| **BR-034** | Transfers between accounts are **not counted** as spending against any budget. |
| **BR-035** | `amount_remaining = effective_limit − amount_spent` |
| **BR-036** | **Yellow alert** (80% threshold): When `amount_spent / effective_limit ≥ 0.80`, the budget enters `status = 'warning'` and a push notification / in-app alert is triggered. |
| **BR-037** | **Red alert** (100% threshold): When `amount_spent / effective_limit ≥ 1.00`, the budget enters `status = 'exceeded'` and a critical alert is triggered. |
| **BR-038** | Alerts are **deduplicated**: the 80% alert fires only once per period (tracked by `alert_80_sent_at`), and the 100% alert fires only once per period (`alert_100_sent_at`). |
| **BR-039** | A budget can optionally be set to `allow_overspend = false`. In this case, the UI blocks further expense entry in that category and displays a hard-limit warning. This does **not** prevent API-level submission (enforced at UI layer only). |
| **BR-040** | `percentage_used = ROUND((amount_spent / effective_limit) × 100, 1)` — capped at display maximum of 999% for heavily over-budget items. |

### 3.4 Budget Inheritance for Sub-Categories

| Rule ID | Rule |
|---------|------|
| **BR-041** | A budget can be set at a **parent category** level. All expenses under its sub-categories count toward the parent budget's `amount_spent`. |
| **BR-042** | A sub-category can **also** have its own budget. In this case, spending is counted against **both** the sub-category budget AND the parent category budget independently (there is no double-counting prevention at the parent level — it is intentional that the parent represents total spending). |

---

## 4. Savings Goal Progress Calculation

| Rule ID | Rule |
|---------|------|
| **BR-043** | A savings goal has: `target_amount`, `target_date` (optional), `current_amount` (sum of all contributions). |
| **BR-044** | `current_amount = SUM(contribution.amount for all non-deleted contributions linked to this goal)` |
| **BR-045** | `progress_percentage = ROUND((current_amount / target_amount) × 100, 1)` — capped at `100.0%` for display, though the goal can be over-funded. |
| **BR-046** | A goal is marked `status = 'achieved'` automatically when `current_amount ≥ target_amount`. This transition is irreversible unless a contribution is deleted (which may bring it back to `in_progress`). |
| **BR-047** | When a `target_date` is set, the **required monthly savings** to reach the goal on time is calculated as: `monthly_required = (target_amount − current_amount) / months_remaining`. If `months_remaining ≤ 0`, this field returns `null` and a "goal date passed" flag is set. |
| **BR-048** | `months_remaining = CEIL((target_date − today) / 30.44)` using average days per month. |
| **BR-049** | Contributions are linked to a specific `account_id`. Adding a contribution **does not automatically debit the linked account** — the user must separately record the transfer to the savings account. The contribution is a goal-tracking record, not a transaction. |
| **BR-050** | A goal can optionally be linked to a dedicated savings account (`linked_account_id`). When linked, `current_amount` is **overridden** by the account's current balance instead of contributions, providing automatic progress tracking. |
| **BR-051** | Soft-deleting a savings goal does **not** delete its contributions. Contributions are soft-deleted separately or cascade-soft-deleted when the goal is hard-deleted by an admin. |

---

## 5. Borrowed / Lent Lifecycle

### 5.1 States

```
CREATED → PARTIAL → SETTLED
           ↑  ↓
         (payments back and forth allowed)
```

| State | Condition |
|-------|-----------|
| `created` | No payments recorded yet. `outstanding_amount = principal_amount` |
| `partial` | At least one payment recorded. `outstanding_amount < principal_amount` and `> 0` |
| `settled` | `outstanding_amount = 0` OR manually marked settled |

| Rule ID | Rule |
|---------|------|
| **BR-052** | A `borrowed_lent` record captures either money the user **borrowed** (`type = 'borrowed'`) from a person/entity, or money the user **lent** (`type = 'lent'`) to a person/entity. |
| **BR-053** | `principal_amount` is immutable after creation. It represents the original amount agreed upon. |
| **BR-054** | `outstanding_amount = principal_amount + accrued_interest − SUM(all non-deleted payments)` |
| **BR-055** | A payment on a `borrowed` record means the user **paid back** some of what they owe. |
| **BR-056** | A payment on a `lent` record means the borrower **paid back** some to the user. |
| **BR-057** | When `outstanding_amount ≤ 0`, the status automatically transitions to `settled`. Manual settlement is also allowed at any point (e.g., if the debt is forgiven). |
| **BR-058** | A `settled` record is **read-only**: no further payments can be added unless the status is manually reopened by the user. |
| **BR-059** | Partial payments must be `> 0` and `≤ outstanding_amount`. Overpayment is blocked at the API level with error `BR_OVERPAYMENT`. |

### 5.2 Interest Calculation (Optional)

| Rule ID | Rule |
|---------|------|
| **BR-060** | Interest tracking is optional per record (`interest_enabled = false` by default). |
| **BR-061** | When enabled, the user specifies `interest_rate` (annual percentage) and `interest_type` (either `simple` or `compound`). |
| **BR-062** | **Simple interest**: `interest = principal_amount × rate × (days_elapsed / 365)` |
| **BR-063** | **Compound interest** (monthly compounding): `interest = principal_amount × ((1 + rate/12)^months − 1)` where `months = CEIL(days_elapsed / 30.44)` |
| **BR-064** | Accrued interest is **recalculated on every read** (not stored), based on `created_at` to `today` (or `settled_at` if settled). |
| **BR-065** | Interest accrual **stops** on the date the record is marked `settled`. |
| **BR-066** | Partial payments are applied to **interest first**, then to principal (standard amortisation order). |
| **BR-067** | The `interest_rate` is stored as a decimal (e.g., `0.12` for 12% per annum). |

### 5.3 Due Date Reminders

| Rule ID | Rule |
|---------|------|
| **BR-068** | A `due_date` can optionally be set on a borrowed/lent record. |
| **BR-069** | A reminder notification is sent `remind_days_before` days before `due_date` (default: 3 days). |
| **BR-070** | If `due_date` has passed and the record is not `settled`, the record gains an `overdue` flag in API responses. |

---

## 6. Transaction Ordering Rules

| Rule ID | Rule |
|---------|------|
| **BR-071** | The **primary sort** for all transaction lists is `date DESC` — most recent transactions appear first. |
| **BR-072** | When two or more transactions share the **same `date`**, they are sorted by `created_at DESC` as the tiebreaker — most recently entered appears first. |
| **BR-073** | This ordering applies globally: on the dashboard feed, within account views, in budget detail views, and in report transaction listings. |
| **BR-074** | Search and filter results respect the same ordering unless the user explicitly selects a different sort column via the UI's sort controls. |
| **BR-075** | When exporting to CSV/Excel, the same default ordering is applied. |
| **BR-076** | Pagination is **cursor-based** using `(date, created_at, id)` as the composite cursor to ensure stable ordering across pages even when new transactions are inserted mid-session. |
| **BR-077** | Recurring auto-generated transactions are assigned `created_at = now()` at the moment they are materialised, regardless of the transaction `date` they represent. |

---

## 7. Bank Statement Import Rules

### 7.1 Supported Formats

| Format | Notes |
|--------|-------|
| CSV (generic) | Configurable column mapping |
| OFX / QFX | Parsed with `ofxparse` library |
| PDF (bank statements) | Text extraction via `pdfplumber`; best-effort |
| XLSX | Excel bank exports |

### 7.2 Duplicate Detection

| Rule ID | Rule |
|---------|------|
| **BR-078** | A transaction from an import is considered a **duplicate** if another non-deleted transaction in the **same account** matches on ALL THREE of: `amount`, `date`, and `description` (case-insensitive, whitespace-normalised). |
| **BR-079** | The duplicate check window extends to `date ± 1 day` to account for bank statement date vs. value date discrepancies. |
| **BR-080** | If a matching transaction is found, it is flagged as `import_status = 'duplicate'` and **not inserted**. The user sees it in the import review screen with a "Duplicate" badge. |
| **BR-081** | `description` matching uses **normalised comparison**: strip leading/trailing whitespace, collapse internal whitespace to single space, lowercase. |
| **BR-082** | For PDF imports where description extraction may be imperfect, duplicate detection falls back to `amount + date` only (two-factor match) when `description` confidence is below 70%. |
| **BR-083** | Duplicates detected during import are **never automatically merged**. The user must explicitly confirm resolution. |

### 7.3 Column Mapping

| Rule ID | Rule |
|---------|------|
| **BR-084** | For CSV imports, the user maps source columns to FinTrack fields: `date`, `description`, `debit_amount`, `credit_amount` (or a combined `amount` with `type` column). |
| **BR-085** | Date parsing attempts the following formats in order: `DD/MM/YYYY`, `MM/DD/YYYY`, `YYYY-MM-DD`, `DD-MMM-YYYY`, `DD MMM YYYY`. The first successful parse wins. |
| **BR-086** | Amounts are parsed after stripping currency symbols (`₹`, `Rs`, `INR`, `$`), commas, and surrounding whitespace. Negative values in a "debit" column are treated as absolute debits. |

### 7.4 Conflict Resolution

| Rule ID | Rule |
|---------|------|
| **BR-087** | After duplicate detection, the import engine produces three buckets: `new` (safe to insert), `duplicate` (skipped), `uncertain` (possible duplicate but not definitive). |
| **BR-088** | `uncertain` items occur when `amount + date` match but `description` differs significantly (edit distance > 40%). These are shown to the user for manual decision. |
| **BR-089** | The user may choose per-item: **Import Anyway**, **Skip**, or **Merge with Existing** (overwrites description/notes of the existing transaction). |
| **BR-090** | Bulk resolution options: **Import All New**, **Skip All Duplicates**, **Review Uncertain**. |
| **BR-091** | Imported transactions receive `import_source = 'bank_statement'` and `import_batch_id` (UUID of the import job) for traceability. |
| **BR-092** | An import can be **rolled back** within 24 hours: all transactions from the same `import_batch_id` are soft-deleted in a single operation. |

### 7.5 Category Auto-Assignment

| Rule ID | Rule |
|---------|------|
| **BR-093** | During import, FinTrack applies **keyword matching rules** (stored in `import_rules` table) to auto-assign categories. For example, descriptions containing "SWIGGY" → Food & Dining. |
| **BR-094** | Auto-assigned categories are flagged `auto_categorised = true`. The user can review and correct them in the import review screen. |
| **BR-095** | When the user corrects an auto-categorised transaction, FinTrack optionally asks "Apply this rule to future imports?" to build a custom rule. |

---

## 8. Report Period Rules

| Rule ID | Rule |
|---------|------|
| **BR-096** | FinTrack supports the following **predefined report periods**: `daily`, `weekly`, `monthly`, `quarterly`, `yearly`, `custom`. |
| **BR-097** | **Daily**: `start = today 00:00:00`, `end = today 23:59:59` (in the user's local timezone). |
| **BR-098** | **Weekly**: `start = most_recent_Monday 00:00:00`, `end = coming_Sunday 23:59:59`. Week starts on **Monday** by default. The `settings.week_start_day` can override this to Sunday. |
| **BR-099** | **Monthly**: `start = first day of current month 00:00:00`, `end = last day of current month 23:59:59`. |
| **BR-100** | **Quarterly**: Q1 = Jan–Mar, Q2 = Apr–Jun, Q3 = Jul–Sep, Q4 = Oct–Dec. `start = first day of quarter`, `end = last day of quarter`. |
| **BR-101** | **Yearly**: `start = Jan 1 00:00:00`, `end = Dec 31 23:59:59` of the current calendar year. |
| **BR-102** | **Custom range**: User provides `start_date` and `end_date`. Both are inclusive. `start` is normalised to `00:00:00` and `end` to `23:59:59` in the user's timezone. |
| **BR-103** | Maximum custom range is **5 years** (1,826 days). Requests exceeding this are rejected with error `BR_RANGE_TOO_LARGE`. |
| **BR-104** | All period calculations use the **user's configured timezone** (stored in `users.timezone`, defaults to `Asia/Kolkata`). UTC is used only for database storage. |
| **BR-105** | "Previous period" comparisons (shown as % change) use the same period type shifted back by one unit (previous month, previous quarter, etc.). |
| **BR-106** | Report data includes only transactions with `deleted_at IS NULL` and `date` within the period range. |

### 8.1 Comparison Period

| Period | Comparison Period |
|--------|------------------|
| Daily | Yesterday |
| Weekly | Previous week |
| Monthly | Same month previous year AND previous month |
| Quarterly | Same quarter previous year |
| Yearly | Previous year |
| Custom | Custom (user selects comparison start/end) |

---

## 9. Category Hierarchy Rules

| Rule ID | Rule |
|---------|------|
| **BR-107** | Categories support exactly **two levels**: a **parent category** and its **sub-categories**. No deeper nesting is permitted. |
| **BR-108** | A transaction must be assigned to a **leaf category** (either a parent with no children, or a sub-category). Assigning a transaction to a parent-only category that has children is **allowed** to represent general/uncategorised spending within that parent. |
| **BR-109** | Sub-categories inherit the `type` (income/expense) from their parent. A parent cannot have sub-categories of mixed types. |
| **BR-110** | Deleting a parent category soft-deletes it **and** all of its sub-categories. Transactions previously in a sub-category retain their `category_id` but the category name is shown as "Deleted - {name}" in reports. |
| **BR-111** | Renaming a category takes effect **immediately** for all historical transactions — categories are referenced by ID, not by name. |
| **BR-112** | The system ships with a **default category set** (seeded at first user creation). These are marked `is_system = true` and cannot be deleted (only hidden per user preference). |
| **BR-113** | Users can create **custom categories** (`is_system = false`). There is no limit on the number of custom categories. |
| **BR-114** | A sub-category cannot be re-parented to a different parent category after creation. To achieve this, the user must create a new sub-category under the desired parent and re-categorise existing transactions. |
| **BR-115** | Category `icon` and `colour` are cosmetic only and do not affect any calculation. They are stored as `icon_name` (Material Icon identifier) and `colour_hex` (6-character hex code). |

### 9.1 Default Category Seed Data

**Expense Categories:**

| Parent | Sub-categories |
|--------|----------------|
| Food & Dining | Restaurants, Groceries, Coffee & Tea, Snacks, Food Delivery |
| Transportation | Fuel, Public Transport, Cab/Auto, Vehicle Maintenance, Parking |
| Housing | Rent, Electricity, Water, Internet, Gas, Home Maintenance |
| Health | Doctor, Medicine, Gym, Hospital, Lab Tests |
| Entertainment | Movies, OTT Subscriptions, Games, Events, Hobbies |
| Shopping | Clothing, Electronics, Accessories, Books, Online Shopping |
| Education | Tuition, Books & Supplies, Online Courses, School Fees |
| Personal Care | Salon, Cosmetics, Spa |
| Finance | EMI, Loan Payment, Credit Card Payment, Insurance |
| Miscellaneous | Gifts, Charity, Uncategorised |

**Income Categories:**

| Parent | Sub-categories |
|--------|----------------|
| Salary & Wages | Monthly Salary, Bonus, Overtime |
| Business | Freelance Income, Business Revenue, Consulting |
| Investments | Dividends, Capital Gains, Interest Income |
| Rental Income | Property Rent, Equipment Rent |
| Other Income | Gifts Received, Cashback, Refunds, Miscellaneous |

---

## 10. Multi-Account Transfer Rules

| Rule ID | Rule |
|---------|------|
| **BR-116** | A **transfer** is an internal movement of funds between two accounts owned by the same user. It is NOT income or expense. |
| **BR-117** | A transfer creates **exactly two** transaction records: a `DEBIT` on the source account and a `CREDIT` on the destination account. Both records share a `transfer_pair_id` (UUID). |
| **BR-118** | Both legs of a transfer must have the **same `amount`** (no FX conversion in this version; multi-currency transfers are deferred). |
| **BR-119** | Both legs are created in a **single database transaction** (atomic). If either leg fails, neither is created. |
| **BR-120** | Transfers are **excluded from income/expense totals** in all reports and summaries. They must not inflate revenue or spending figures. |
| **BR-121** | Transfers are **excluded from budget spending calculations** (see BR-034). |
| **BR-122** | In account balance calculations, the debit leg reduces the source account balance and the credit leg increases the destination account balance — this is correct and expected (the money moved, not created or destroyed). |
| **BR-123** | Deleting a transfer soft-deletes **both** legs atomically. The user cannot delete only one leg of a transfer. |
| **BR-124** | Editing a transfer amount or date updates **both** legs atomically. |
| **BR-125** | In the transaction list, both legs are shown in their respective account views. When viewing "All Accounts", only **one leg** (the debit) is shown to prevent visual duplication, with an annotation "→ Transfer to [Destination Account]". |
| **BR-126** | A transfer from an asset account **to** a credit card account is treated as a credit card **payment** (reduces the credit card's outstanding balance). |
| **BR-127** | Net worth is not affected by internal transfers (money moved between owned accounts nets to zero). |

---

## 11. Recurring Transaction Rules

### 11.1 Recurrence Patterns

| Frequency | Description |
|-----------|-------------|
| `daily` | Every N days |
| `weekly` | Every N weeks on specified weekday(s) |
| `monthly` | Every N months on specified day of month |
| `yearly` | Every N years on specified month and day |
| `custom` | User-defined CRON-like expression |

| Rule ID | Rule |
|---------|------|
| **BR-128** | A recurring transaction is defined in the `recurring_transactions` table with a `frequency`, `interval` (every N units), `start_date`, and optional `end_date`. |
| **BR-129** | Recurring transactions are **materialised** (actual transaction records are created) by the Vercel Cron job running daily at `06:00 IST`. |
| **BR-130** | The cron job materialises all recurring transactions whose `next_occurrence` date is `≤ today` and that are not `paused` or `cancelled`. |
| **BR-131** | After materialisation, `next_occurrence` is advanced by the recurrence interval to calculate the next due date. |
| **BR-132** | `next_occurrence` for monthly recurrences on day 31: if the target month has fewer days, the last day of that month is used (e.g., January 31 → February 28/29). |
| **BR-133** | Materialised transactions receive `source = 'recurring'` and `recurring_transaction_id` FK for traceability. |
| **BR-134** | If the system is down and a cron job is missed, the next run will materialise **all missed occurrences** up to and including today (catch-up mode). The maximum catch-up window is **90 days**; older missed occurrences are logged but not materialised. |
| **BR-135** | Pausing a recurring rule (`status = 'paused'`) stops future materialisation. Already-materialised transactions are unaffected. |
| **BR-136** | Cancelling (`status = 'cancelled'`) permanently stops materialisation. It is equivalent to setting `end_date = today`. |
| **BR-137** | Editing a recurring rule applies to **future occurrences only**. Past materialised transactions are not retroactively modified. |
| **BR-138** | A recurring transaction without an `end_date` runs **indefinitely** until cancelled or paused. |
| **BR-139** | The user receives a notification 1 day before a large recurring transaction (amount > `settings.large_transaction_threshold`, default ₹10,000) is scheduled to materialise. |

### 11.2 Last Day of Month Handling

```
monthly recurrence on day 31:
  - January  31 → January  31  ✓
  - February 31 → February 28 (or 29 in leap year)
  - March    31 → March    31  ✓
  - April    31 → April    30
```

---

## 12. Currency Formatting Rules

FinTrack is INR-native. All monetary values are stored in the database as `NUMERIC(15,2)` representing **Indian Rupees (₹)**.

| Rule ID | Rule |
|---------|------|
| **BR-140** | The **Indian number system** (lakhs and crores) is used for all currency display: `1,00,000` = one lakh, `1,00,00,000` = one crore. |
| **BR-141** | The currency symbol `₹` always appears **before** the number with **no space**: `₹1,23,456.78`. |
| **BR-142** | Amounts are displayed with exactly **2 decimal places** at all times: `₹500.00`, not `₹500`. |
| **BR-143** | The Indian grouping pattern: first group from the right is **3 digits**, all subsequent groups are **2 digits**. Example: `1,23,45,678.90`. |
| **BR-144** | Negative amounts (expenses in some views, credit card debt) are shown with a leading minus sign: `−₹1,234.56`. A red colour is applied in the UI; the minus sign alone is the semantic indicator. |
| **BR-145** | Amounts in export files (CSV, Excel) are written as **plain numerals** without currency symbols or grouping separators, to allow easy spreadsheet arithmetic: `123456.78`. |
| **BR-146** | Amounts in PDF exports use the full formatted display: `₹1,23,456.78`. |
| **BR-147** | Input fields accept amounts with or without commas. The parser strips all non-numeric characters except the decimal point before saving. |
| **BR-148** | Zero amounts are displayed as `₹0.00`. |
| **BR-149** | For dashboard summary cards showing values in crores/lakhs (abbreviated), the formatting rules are: `< ₹1,000` → `₹XXX`, `≥ ₹1,000 and < ₹1,00,000` → `₹X.XXK`, `≥ ₹1,00,000 and < ₹1,00,00,000` → `₹X.XXL`, `≥ ₹1,00,00,000` → `₹X.XXCr`. |
| **BR-150** | The `Intl.NumberFormat` API is used in the frontend with locale `en-IN` for all formatting: `new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 })`. |
| **BR-151** | All database amounts are stored and transmitted via API as plain `number` (float) in JSON. Formatting is **always** the responsibility of the frontend display layer, never the API. |

**JavaScript formatting reference:**

```typescript
// Standard display format
const formatINR = (amount: number): string =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
// Output: ₹1,23,456.78

// Abbreviated format for dashboard cards
const formatINRAbbr = (amount: number): string => {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  if (abs >= 1_00_00_000) return `${sign}₹${(abs / 1_00_00_000).toFixed(2)}Cr`;
  if (abs >= 1_00_000)    return `${sign}₹${(abs / 1_00_000).toFixed(2)}L`;
  if (abs >= 1_000)       return `${sign}₹${(abs / 1_000).toFixed(2)}K`;
  return `${sign}₹${abs.toFixed(2)}`;
};
```

---

## 13. Soft Delete Rules

Soft delete is the standard deletion mechanism in FinTrack. Hard deletes are reserved for administrative data-purge operations only.

| Rule ID | Rule |
|---------|------|
| **BR-152** | Every deletable entity has a `deleted_at TIMESTAMPTZ` column. When `deleted_at IS NULL`, the record is **active**. When set to a non-null timestamp, the record is **soft-deleted**. |
| **BR-153** | All standard API queries append `WHERE deleted_at IS NULL` automatically via a SQLAlchemy query filter at the repository layer. Soft-deleted records are **invisible** to the user and all calculations. |
| **BR-154** | The API never returns soft-deleted records in list or fetch endpoints. Attempting to `GET /api/transactions/{id}` for a soft-deleted transaction returns `404 Not Found`. |
| **BR-155** | `DELETE /api/{resource}/{id}` performs a soft delete: sets `deleted_at = NOW()` and returns `200 OK` with the deleted record. |
| **BR-156** | A soft-deleted record retains all its data intact in the database, enabling recovery or audit. |
| **BR-157** | **Cascading soft deletes**: deleting a parent entity soft-deletes its children in the same operation. Examples: deleting an Account soft-deletes all its Transactions; deleting a Category soft-deletes all its Sub-categories. |
| **BR-158** | Cascading soft-deletes are performed in the **application layer** (not via database CASCADE), so each child record gets its own `deleted_at` timestamp and can be audited individually. |
| **BR-159** | **Orphan protection**: if a category is soft-deleted while transactions reference it, those transactions are **not** soft-deleted. They retain the `category_id` FK (which now points to a soft-deleted category). The UI shows the category name as "[Deleted] {name}". |
| **BR-160** | The `updated_at` field is **not** modified on soft delete. A separate `deleted_at` column carries this semantic. |
| **BR-161** | **Recovery**: a soft-deleted record can be restored by clearing `deleted_at` to `NULL`. This operation is available only via admin API (`/api/admin/restore`). It does **not** cascade-restore children; each must be restored individually. |
| **BR-162** | **Hard delete / purge**: records with `deleted_at` older than `settings.data_retention_days` (default: 365 days) are eligible for hard deletion by the monthly purge cron job. This is irreversible. Users are notified 30 days before purge. |
| **BR-163** | The `import_batches` table supports batch-level soft-delete: setting `import_batch.deleted_at` triggers soft-deletion of all transactions with the matching `import_batch_id` (see BR-092). |
| **BR-164** | Soft-deleted records are included in **audit logs**. The audit log entry carries both the `deleted_at` timestamp and the `deleted_by` user ID. |
| **BR-165** | For the `users` table specifically, soft-deleting a user (account closure) triggers soft-deletion of all their data across all tables (accounts, transactions, budgets, goals, borrowed/lent records). This is an async background job due to data volume. |

---

## Appendix A: Error Codes Reference

| Code | Trigger | HTTP Status |
|------|---------|-------------|
| `BR_OVERPAYMENT` | Payment exceeds outstanding amount on borrowed/lent | 422 |
| `BR_RANGE_TOO_LARGE` | Custom report range exceeds 5 years | 400 |
| `BR_TRANSFER_SAME_ACCOUNT` | Transfer source and destination are identical | 422 |
| `BR_BUDGET_DUPLICATE` | Budget already exists for this category+period | 409 |
| `BR_GOAL_ACHIEVED` | Adding contribution to already-achieved goal (warning, not error) | 200 |
| `BR_CATEGORY_HAS_CHILDREN` | Attempted to reparent a sub-category | 422 |
| `BR_SYSTEM_CATEGORY_DELETE` | Attempted to delete a system category | 403 |
| `BR_IMPORT_ROLLBACK_EXPIRED` | Rollback attempted > 24 hours after import | 410 |

---

## Appendix B: Rule Index

| ID Range | Section |
|----------|---------|
| BR-001 – BR-013 | Account Balance Calculation |
| BR-014 – BR-022 | Net Worth Calculation |
| BR-023 – BR-042 | Budget Rules |
| BR-043 – BR-051 | Savings Goal Progress |
| BR-052 – BR-070 | Borrowed / Lent Lifecycle |
| BR-071 – BR-077 | Transaction Ordering |
| BR-078 – BR-095 | Bank Statement Import |
| BR-096 – BR-106 | Report Period Rules |
| BR-107 – BR-115 | Category Hierarchy |
| BR-116 – BR-127 | Multi-Account Transfers |
| BR-128 – BR-139 | Recurring Transactions |
| BR-140 – BR-151 | Currency Formatting |
| BR-152 – BR-165 | Soft Delete Rules |

---

*This document should be updated whenever a business rule changes. All PRs that touch financial
calculation logic must reference the relevant BR-XXX rule IDs in their description.*
