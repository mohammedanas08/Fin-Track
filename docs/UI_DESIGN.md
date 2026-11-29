# FinTrack – UI & UX Design Specification

## 1. Executive Summary & Design Philosophy

FinTrack is an offline-first Progressive Web Application (PWA) designed to provide Indian individuals, freelancers, and families with a clean, fast, and frictionless personal finance management experience.

### Core Design Principles
1. **Frictionless Quick Entry**: Adding an expense or income must take under 5 seconds, whether online or on a low-bandwidth 4G connection in offline mode.
2. **Clarity Over Clutter**: Financial figures must be instantly comprehensible with bold hierarchy, intuitive Indian Rupee (₹) formatting (Lakhs/Crores), and standard color conventions (Green = Income, Red = Expense, Indigo = Transfer, Amber = Warning/Due).
3. **Responsive & Native Feel**: The web application behaves identically to a native mobile app on iOS/Android (bottom navigation, swipe gestures, haptic-friendly buttons) while utilizing wide layouts with sidebars and rich data tables on desktop and tablet screens.
4. **Offline Confidence**: The UI constantly communicates sync state unobtrusively, giving users complete confidence that their data is safe even without internet connectivity.

---

## 2. Design System & Theme Tokens

The design system is built atop **Tailwind CSS** and **Shadcn UI** (Radix UI primitives), optimized for both Light and Dark modes.

### 2.1 Color Palette

| Token Name | Hex (Light Mode) | Hex (Dark Mode) | Purpose / Meaning |
| :--- | :--- | :--- | :--- |
| `background` | `#F8FAFC` (Slate 50) | `#0B0F17` (Slate 950) | Primary app background |
| `surface` | `#FFFFFF` (White) | `#131B2E` (Slate 900) | Cards, modals, drawers |
| `surface-hover` | `#F1F5F9` (Slate 100) | `#1E293B` (Slate 800) | Row hover, interactive surfaces |
| `border` | `#E2E8F0` (Slate 200) | `#334155` (Slate 700) | Dividers, card borders, inputs |
| `text-primary` | `#0F172A` (Slate 900) | `#F8FAFC` (Slate 50) | Primary typography, headlines |
| `text-secondary`| `#475569` (Slate 600) | `#94A3B8` (Slate 400) | Subtitles, labels, timestamps |
| `text-muted` | `#94A3B8` (Slate 400) | `#64748B` (Slate 500) | Placeholders, inactive icons |
| `primary` | `#2563EB` (Blue 600) | `#3B82F6` (Blue 500) | Primary CTA buttons, active tabs |
| `income` | `#16A34A` (Green 600) | `#22C55E` (Green 500) | Incomes, credits, positive balance |
| `expense` | `#DC2626` (Red 600) | `#EF4444` (Red 500) | Expenses, debits, overdue debts |
| `transfer` | `#4F46E5` (Indigo 600) | `#6366F1` (Indigo 500) | Inter-account transfers |
| `warning` | `#D97706` (Amber 600) | `#F59E0B` (Amber 500) | 80% budget alerts, impending dues |
| `info` | `#0891B2` (Cyan 600) | `#06B6D4` (Cyan 500) | Informational tags, sync updates |

### 2.2 Typography Scale
Font Family: **Inter** (system fallback: `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`)
Number Font (Tabular Numerals): `font-feature-settings: "tnum"` enabled globally for financial tables.

- **Display 1**: `2.25rem` (36px) / Line-height `2.5rem` / Bold (Dashboard Net Worth)
- **Heading 1**: `1.875rem` (30px) / Line-height `2.25rem` / SemiBold (Page titles)
- **Heading 2**: `1.5rem` (24px) / Line-height `2rem` / SemiBold (Section headers)
- **Heading 3**: `1.25rem` (20px) / Line-height `1.75rem` / Medium (Card titles)
- **Body Large**: `1rem` (16px) / Line-height `1.5rem` / Regular (Form inputs, primary lists)
- **Body Regular**: `0.875rem` (14px) / Line-height `1.25rem` / Regular (Default body, table data)
- **Caption / Small**: `0.75rem` (12px) / Line-height `1rem` / Regular (Timestamps, badges, secondary notes)

### 2.3 Spacing & Grid System
- Standard baseline grid: `4px` / `8px` (`p-1` = 4px, `p-2` = 8px, `p-4` = 16px, `p-6` = 24px).
- Container Max Width: `1280px` on desktop (`max-w-7xl mx-auto`).
- Breakpoints:
  - Mobile: `< 640px` (Single column, bottom navigation, full-screen modals)
  - Tablet: `640px – 1024px` (Two column dashboard, collapsible sidebar)
  - Desktop: `> 1024px` (Full three-column layouts, sticky sidebar, rich data tables)

---

## 3. Navigation Architecture

### 3.1 Mobile Navigation (Viewport < 768px)
- **Top App Bar**:
  - Left: Brand Logo + Sync Status Pill (`🟢 Synced` / `🟡 2 Pending` / `🔴 Offline`)
  - Right: Quick Search icon, Notification Bell, User Avatar menu
- **Floating Action Button (FAB)**:
  - Center bottom elevated button (`+`), pulsing blue gradient, opens the quick "Add Transaction" modal immediately.
- **Bottom Navigation Bar** (5 tabs):
  1. `🏠 Home` (Dashboard)
  2. `📊 Transactions` (Full searchable & filterable register)
  3. `[ + ]` (FAB Placeholder)
  4. `💳 Accounts & Budgets` (Combined sub-hub)
  5. `📑 Reports & More` (Statements, Borrowed/Lent, Settings)

### 3.2 Desktop & Tablet Navigation (Viewport >= 768px)
- **Collapsible Left Sidebar** (width: 260px expanded, 72px collapsed):
  - Brand identity: "FinTrack" icon + title
  - Primary navigation links:
    - Dashboard (`LayoutDashboard`)
    - Transactions (`ArrowLeftRight`)
    - Accounts & Wallets (`Landmark`)
    - Budgets (`PieChart`)
    - Savings Goals (`Target`)
    - Borrowed & Lent (`HandCoins`)
    - Reports & Statements (`FileSpreadsheet`)
    - Bank Import (`UploadCloud`)
  - Bottom area:
    - Sync status indicator with manual "Sync Now" button
    - Dark/Light mode toggle
    - User Profile dropdown (`Settings`, `Logout`)

---

## 4. Detailed Screen Wireframes & UI Specifications

### 4.1 Dashboard (Home)

#### Desktop Wireframe (1280px)
```text
+----------------------------------------------------------------------------------------------------+
| FinTrack | [Search anything...]                  | Sync: [🟢 Online] | [Dark] [🔔] [👤 Alex Kumar] |
+----------------------------------------------------------------------------------------------------+
| [NAV]    |  SUMMARY OVERVIEW                                          [ + Add Transaction ] [ 📅 Nov 2026 v ]
| Dashboard|  +-------------------+  +-------------------+  +-------------------+  +-------------------+
| Txns     |  | Total Balance     |  | Monthly Income    |  | Monthly Expense   |  | Net Savings Rate  |
| Accounts |  | ₹ 4,82,500.00     |  | ₹ 1,45,000.00     |  | ₹ 68,240.00       |  | 52.9%             |
| Budgets  |  | +4.2% from Oct    |  | 3 credits         |  | 42 debits         |  | Target: >40%      |
| Savings  |  +-------------------+  +-------------------+  +-------------------+  +-------------------+
| Owe/Lent |
| Reports  |  CASH FLOW TREND (Last 6 Months)                 EXPENSE BY CATEGORY
| Import   |  +--------------------------------------------+  +---------------------------------+
|          |  | [ Bar & Line Chart: Income vs Expense ]    |  | [ Donut Chart ]                 |
|          |  |  ₹150k|   __      __                       |  |  Food & Dining      34% (₹23.2k)|
|          |  |  ₹100k|  |  |    |  |                      |  |  Rent & Utilities   28% (₹19.0k)|
|          |  |   ₹50k|  |  |__  |  |__                    |  |  Shopping           18% (₹12.3k)|
|          |  |     ₹0+--+--+----+--+---+                  |  |  Transport          12% (₹ 8.1k)|
|          |  |        Jun Jul  Aug Sep Oct Nov            |  |  Others              8% (₹ 5.6k)|
|          |  +--------------------------------------------+  +---------------------------------+
|          |
|          |  RECENT TRANSACTIONS               [View All ->]  ACTIVE BUDGET STATUS        [Manage]
|          |  +--------------------------------------------+  +---------------------------------+
|          |  | 28 Nov | Swiggy Order        | -₹  650.00  |  | Food & Dining (82% - Warning!)  |
|          |  |        | HDFC Bank • Food    |             |  | [████████████████░░░░] ₹23.2k/28k|
|          |  | 27 Nov | Freelance Invoice   | +₹35,000.00 |  | Fuel & Travel (45%)             |
|          |  |        | ICICI • Income      |             |  | [█████████░░░░░░░░░░░] ₹4.5k/10k |
|          |  | 26 Nov | Electricity Bill    | -₹ 2,450.00 |  | Entertainment (98% - Critical)  |
|          |  |        | Amazon Pay • Utility|             |  | [███████████████████░] ₹4.9k/5k  |
+----------+-----------------------------------------------+---------------------------------+
```

#### Mobile Wireframe (390px)
```text
+-----------------------------------+
| FinTrack [🟢 Synced]        [🔔] [👤]
+-----------------------------------+
| Total Net Balance                 |
| ₹ 4,82,500.00                     |
| --------------------------------- |
| Income: +₹1,45,000 | Exp: -₹68,240|
+-----------------------------------+
| QUICK ACTIONS                     |
| [ + Expense ] [ + Income ] [Transfer]
+-----------------------------------+
| BUDGET ALERT: Food is at 82%      |
| [████████████████░░░░] ₹23.2k/₹28k |
+-----------------------------------+
| RECENT ACTIVITY         [View all]|
| 🍔 Swiggy Delivery      -₹  650.00|
|    HDFC Bank • Food       Today   |
| 💼 Client Settlement   +₹35,000.00|
|    ICICI Bank • Income    Yesterday
| ⚡ Torrent Power        -₹ 2,450.00|
|    Amazon Pay • Bills    26 Nov   |
+-----------------------------------+
| [🏠]   [📊]    [(+)]    [💳]   [📑]|
+-----------------------------------+
```

---

### 4.2 Add / Edit Transaction Modal (Bottom Sheet on Mobile)

```text
+---------------------------------------------------------------+
| Add Transaction                                           [X] |
+---------------------------------------------------------------+
|  [  EXPENSE  ]    |    [  INCOME  ]    |    [  TRANSFER  ]    |
+---------------------------------------------------------------+
| Amount (INR)                                                  |
| [ ₹  1,250.00                                               ] |
+---------------------------------------------------------------+
| Account                                Category               |
| [ HDFC Salary A/c  v ]                 [ Groceries & Veg v ]  |
+---------------------------------------------------------------+
| Date & Time                            Payment Mode           |
| [ 2026-11-29 14:30 ]                   [ UPI / QR Code    v ] |
+---------------------------------------------------------------+
| Payee / Note                                                  |
| [ Reliance Smart Bazaar - Weekly groceries                  ] |
+---------------------------------------------------------------+
| Tags                                                          |
| [ #family ] [ #essentials ] [ + Add Tag ]                     |
+---------------------------------------------------------------+
| Receipt Attachment                                            |
| +-----------------------------------------------------------+ |
| | [📷 Drag & drop receipt image or click to upload (Max 5MB)]| |
| +-----------------------------------------------------------+ |
+---------------------------------------------------------------+
| [ ] Mark as recurring (Monthly)                               |
+---------------------------------------------------------------+
| [ Cancel ]                                   [ Save Expense ] |
+---------------------------------------------------------------+
```

---

### 4.3 Transaction Register with Advanced Filters

```text
+----------------------------------------------------------------------------------------------------+
| Transactions Register                                             [ 📥 Export ] [ + New Record ]  |
+----------------------------------------------------------------------------------------------------+
| [🔍 Search description, notes, payee...] | Type: [ All v ] | Account: [ HDFC, ICICI v ] | Range: 30D |
+----------------------------------------------------------------------------------------------------+
| [X] Bulk Actions: [ Delete Selected ] [ Re-categorize ] [ Export Selection ]                      |
+----+------------+--------------------------+-----------------+-------------+------------+----------+
| [x]| Date       | Description              | Category        | Account     | Amount     | Receipt  |
+----+------------+--------------------------+-----------------+-------------+------------+----------+
| [ ]| 28-11-2026 | Swiggy Delivery Order    | Food & Dining   | HDFC Bank   | -₹  650.00 | [📎 View]|
| [ ]| 27-11-2026 | TechCorp Consultancy     | Professional Fee| ICICI Bank  | +₹35,000.00| [ -- ]   |
| [ ]| 26-11-2026 | Fuel HPCL Auto-Debit     | Fuel & Travel   | SBI Credit  | -₹ 1,800.00| [📎 View]|
| [ ]| 25-11-2026 | Transfer to Savings      | Inter-Account   | HDFC -> SBI | ₹ 10,000.00| [ -- ]   |
| [ ]| 24-11-2026 | Medical Prescription     | Healthcare      | Cash Wallet | -₹   840.00| [📎 View]|
+----+------------+--------------------------+-----------------+-------------+------------+----------+
| Showing 1 to 25 of 184 transactions                          [ < Previous ] [ Page 1 of 8 ] [ Next > ]|
+----------------------------------------------------------------------------------------------------+
```

---

### 4.4 Accounts & Wallets Hub

Supports multiple account archetypes:
1. **Bank Accounts**: Savings, Current (Tracks actual positive ledger).
2. **Credit Cards**: Tracks credit limit, current unbilled dues, and billing cycle cut-off dates.
3. **Cash / Physical Wallets**: Petty cash on hand.
4. **Digital Wallets**: Paytm, Amazon Pay, PhonePe wallets.

```text
+----------------------------------------------------------------------------------------------------+
| Accounts Overview                                                             [ + Add New Account ]|
+----------------------------------------------------------------------------------------------------+
| BANK ACCOUNTS (2)                                                                                  |
| +------------------------------------+  +------------------------------------+                     |
| | HDFC Bank (Savings ...4012)        |  | ICICI Bank (Current ...9801)       |                     |
| | Balance: ₹ 2,34,500.00             |  | Balance: ₹ 1,92,000.00             |                     |
| | Last synced: 10 mins ago           |  | Last synced: 1 hour ago            |                     |
| | [ View Passbook ]  [ Transfer ]    |  | [ View Passbook ]  [ Transfer ]    |                     |
| +------------------------------------+  +------------------------------------+                     |
|                                                                                                    |
| CREDIT CARDS (1)                                                                                   |
| +------------------------------------+                                                             |
| | SBI SimplyCLICK (...3321)          |                                                             |
| | Outstanding Due: ₹ 14,800.00       |                                                             |
| | Available Limit: ₹ 85,200 / ₹1,00k |                                                             |
| | Due Date: 12 Dec 2026 (In 13 days) |                                                             |
| | [ Pay Bill ]  [ Card Statements ]  |                                                             |
| +------------------------------------+                                                             |
+----------------------------------------------------------------------------------------------------+
```

---

### 4.5 Borrowed & Lent Tracker ("Khata" Module)

Crucial for Indian personal finance workflows where money is frequently lent to friends, relatives, or colleagues, or borrowed temporarily.

```text
+----------------------------------------------------------------------------------------------------+
| Borrowed & Lent Money (Personal Debts)                                       [ + Record Entry ]    |
+----------------------------------------------------------------------------------------------------+
| Summary: People Owe Me: ₹ 45,000.00  |  I Owe Others: ₹ 12,000.00  |  Net Receivable: +₹ 33,000.00 |
+----------------------------------------------------------------------------------------------------+
| [  LENT TO OTHERS (PEOPLE OWE ME)  ]         |         [  BORROWED (I OWE TO OTHERS)  ]            |
+----------------------------------------------------------------------------------------------------+
| Person Name     | Original Amt | Paid Back   | Remaining Due | Due Date    | Status    | Actions    |
+-----------------+--------------+-------------+---------------+-------------+-----------+------------+
| Rahul Sharma    | ₹ 30,000.00  | ₹ 10,000.00 | ₹ 20,000.00   | 15 Dec 2026 | Pending   | [Settle v] |
| Amit Verma      | ₹ 25,000.00  | ₹         0 | ₹ 25,000.00   | 01 Nov 2026 | OVERDUE   | [Remind]   |
| Priya Patel     | ₹  5,000.00  | ₹  5,000.00 | ₹        0.00 | 10 Nov 2026 | Settled   | [Archive]  |
+-----------------+--------------+-------------+---------------+-------------+-----------+------------+
| * Actions include: [ Record Partial Payment ] [ Mark Fully Settled ] [ Send WhatsApp Reminder ]    |
+----------------------------------------------------------------------------------------------------+
```

---

### 4.6 Reports & Printable Statement Generator

Allows instant generation and preview of professional printable financial statements.

```text
+----------------------------------------------------------------------------------------------------+
| Generate Financial Statements & Reports                                                            |
+----------------------------------------------------------------------------------------------------+
| Configuration Panel                               | Live Preview (Sheet Style)                     |
| -------------------                               | --------------------------                     |
| 1. Statement Type:                                | +--------------------------------------------+ |
|    (o) Individual Expense Voucher                 | |              FINTRACK STATEMENT            | |
|    ( ) Combined Expense Statement                 | | User: Alex Kumar | Period: 01 Nov - 28 Nov | |
|    ( ) Bank Passbook Account Statement            | +--------------------------------------------+ |
|    ( ) Budget vs Actual Report                    | | Date   | Particulars      | Debits |Credits| |
|                                                   | |--------+------------------+--------+-------| |
| 2. Date Range:                                    | | 02 Nov | Supermarket Groc | ₹ 3,400|   --  | |
|    [ 2026-11-01 ] to [ 2026-11-28 ]               | | 10 Nov | Client Payment   |   --   |₹45,000| |
|                                                   | | 15 Nov | Laptop Service   | ₹ 1,200|   --  | |
| 3. Account Filter:                                | |--------+------------------+--------+-------| |
|    [ All Accounts v ]                             | | Total Debits: ₹ 4,600 | Credits: ₹45,000   | |
|                                                   | | Net Savings: +₹ 40,400.00                  | |
| 4. Include Attachments / Receipts:                | +--------------------------------------------+ |
|    [X] Embed receipt thumbnails at end of PDF     |                                                |
|                                                   | [ 🖨️ Print Direct ]  [ 📄 PDF ]  [ 📊 Excel ]   |
+---------------------------------------------------+------------------------------------------------+
```

---

## 5. Offline & PWA UI Indicators

### 5.1 Connection State Banner & Status Pill
The UI communicates its connectivity state via a persistent yet unobtrusive status pill in the top header:
1. **Online & Synchronized**: Green dot `🟢 Synced` (Hover shows: "Last synced just now").
2. **Offline Mode**: Gray/Orange dot `⚪ Working Offline` (Banner at top: "You're offline. New records will sync automatically when back online").
3. **Pending Sync Queue**: Yellow badge `🟡 3 Changes Pending Sync` (Clicking opens sync drawer showing queued mutations with manual "Force Sync" option).
4. **Sync Conflict Resolution Modal**: When a 409 conflict occurs, a clear side-by-side diff modal is presented:

```text
+---------------------------------------------------------------+
| Sync Conflict Detected                                    [X] |
+---------------------------------------------------------------+
| Transaction: "Swiggy Order #8821" was updated on another      |
| device while this device was offline.                         |
+-------------------------------+-------------------------------+
| Server Version (Cloud)        | Local Version (This Device)   |
| Amount: ₹ 650.00              | Amount: ₹ 720.00              |
| Category: Food & Dining       | Category: Food & Dining       |
| Note: "Dinner with Amit"      | Note: "Dinner with Amit & Tip"|
+-------------------------------+-------------------------------+
| [ Keep Server Version ]           [ Keep Local Version (Save) ]|
+-------------------------------+-------------------------------+
```

### 5.2 PWA Install Experience
- **Install Banner / Prompt**: Triggered using the `beforeinstallprompt` browser event.
- Appears on mobile as an attractive bottom slide-up card after 2 successful transactions:
  > "Install FinTrack on your Home Screen for faster access, full offline functionality, and full-screen experience."
  > `[ Install Now ]` `[ Maybe Later ]`

---

## 6. Accessibility & Responsiveness Checklist

1. **Color Contrast**: All primary text maintains a minimum contrast ratio of `4.5:1` against backgrounds (WCAG AA).
2. **Focus Rings**: Standard visible focus rings (`focus-visible:ring-2 focus-visible:ring-blue-500`) on all interactive buttons, inputs, and links.
3. **Touch Targets**: Minimum touch target size of `44px x 44px` on mobile viewports for all buttons and list items.
4. **Screen Reader Support**:
   - Currency readings are explicitly formatted with `aria-label="48,250 Rupees"` instead of raw symbols.
   - Modals trap focus with `role="dialog"` and `aria-modal="true"`.
5. **No Data Loss on Back Navigation**: Modals with unsaved input show a confirmation prompt if user presses Android back button or browser back arrow.
