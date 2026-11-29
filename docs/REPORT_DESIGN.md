# FinTrack – Report & Statement Design Specification

## 1. Overview & Report Engine Architecture

FinTrack provides comprehensive, printable, and exportable financial statements catering to personal accounting, freelance billing records, tax prep, and household expense audits.

The reporting subsystem supports four delivery formats:
1. **Direct Browser Print (`@media print` CSS)**: Instant, zero-latency vector rendering directly from the browser window.
2. **Server-Side PDF (ReportLab)**: High-fidelity, multi-page vector documents with embedded receipt images, custom fonts supporting the Indian Rupee symbol (`₹`), and pagination.
3. **Structured Excel (`.xlsx` via OpenPyXL)**: Formatted workbooks with native Excel formulas (`SUM`, `AVERAGE`), auto-column widths, and distinct summary sheets.
4. **Universal CSV (`.csv`)**: Clean tabular data formatted with UTF-8 BOM for seamless import into Google Sheets, MS Excel, or accounting packages like Tally/Zoho Books.

---

## 2. Statement Types & Layout Specifications

### 2.1 Individual Expense Voucher

A single-page formal receipt / payment voucher suitable for tax deductions, reimbursable expense submissions to employers, or personal physical record-keeping.

#### Voucher Layout Specification (A5 or Half A4 Landscape)
```text
+----------------------------------------------------------------------------------------------------+
|                                      FINTRACK EXPENSE VOUCHER                                      |
|                                     Document Ref: VCH-20261128-0042                                |
+----------------------------------------------------------------------------------------------------+
| Date: 28 Nov 2026, 02:45 PM                      | Account Debited: HDFC Salary A/c (...4012)      |
| Category: Office & Electronics Equipment         | Payment Method: UPI (Ref: 632910482910)         |
| Status: Cleared                                  | Recorded By: Alex Kumar                         |
+----------------------------------------------------------------------------------------------------+
| Paid To / Beneficiary:                           | Amount (in figures):                            |
| Croma Electronics Retail Pvt Ltd                 | ₹ 14,999.00                                     |
+----------------------------------------------------------------------------------------------------+
| Amount in Words:                                                                                   |
| Fourteen Thousand Nine Hundred and Ninety-Nine Rupees Only                                         |
+----------------------------------------------------------------------------------------------------+
| Description / Purpose:                                                                             |
| Dell 27-inch 4K External Monitor for home office development setup. Invoice #CR-MUM-8912           |
+----------------------------------------------------------------------------------------------------+
| Tags: #home-office, #freelance-tools, #tax-deductible                                              |
+----------------------------------------------------------------------------------------------------+
| ATTACHED RECEIPT / BILL SNAPSHOT:                                                                  |
| +------------------------------------+                                                             |
| | [ Embedded receipt image thumbnail |                                                             |
| |   scaled with aspect ratio         |                                                             |
| |   (Max Height: 60mm) ]             |                                                             |
| +------------------------------------+                                                             |
+----------------------------------------------------------------------------------------------------+
| Verification & Sign-off:                                                                           |
|                                                                                                    |
| __________________________                                       __________________________        |
| Beneficiary / Store Stamp                                        Authorized Signature              |
+----------------------------------------------------------------------------------------------------+
```

---

### 2.2 Combined Expense & Income Statement

A chronological list of all transactions within any arbitrary date range, aggregated with daily or category subtotals.

#### Layout Specification (A4 Portrait)
```text
+----------------------------------------------------------------------------------------------------+
| FINTRACK FINANCIAL STATEMENT                                                          Page 1 of 3  |
| Generated for: Alex Kumar (alex.kumar@example.com)                                                |
| Period: 01 Nov 2026 to 28 Nov 2026 | Generated on: 29 Nov 2026, 06:45 AM                          |
+----------------------------------------------------------------------------------------------------+
| EXECUTIVE SUMMARY                                                                                  |
| +---------------------+  +---------------------+  +---------------------+  +---------------------+ |
| | Total Income        |  | Total Expenses      |  | Net Surplus         |  | Savings Rate        | |
| | ₹ 1,45,000.00       |  | ₹ 68,240.00         |  | +₹ 76,760.00        |  | 52.93%              | |
| +---------------------+  +---------------------+  +---------------------+  +---------------------+ |
+----------------------------------------------------------------------------------------------------+
| DETAILED TRANSACTION REGISTER                                                                      |
+------------+------------------------------------+---------------+------------+----------+----------+
| Date       | Description / Payee                | Category      | Account    | Debits   | Credits  |
+------------+------------------------------------+---------------+------------+----------+----------+
| 01-11-2026 | TechCorp Monthly Salary            | Salary Income | HDFC Bank  |   --     | 1,10,000 |
| 02-11-2026 | House Rent Transfer to Landlord    | Housing       | HDFC Bank  |   25,000 |   --     |
| 04-11-2026 | Reliance Fresh Supermarket         | Groceries     | ICICI Bank |    4,250 |   --     |
| 07-11-2026 | Freelance UI Design Milestone      | Consulting    | ICICI Bank |   --     |   35,000 |
| 12-11-2026 | Adani Electricity Bill             | Utilities     | Amazon Pay |    2,890 |   --     |
| 18-11-2026 | Fuel Indian Oil Petrol Pump        | Transport     | SBI Card   |    2,200 |   --     |
| 28-11-2026 | Croma 27-inch Monitor              | Equipment     | HDFC Bank  |   14,999 |   --     |
+------------+------------------------------------+---------------+------------+----------+----------+
| TOTALS     | (42 Transactions Total)            |               |            |₹68,240.00|₹1,45,000 |
+------------+------------------------------------+---------------+------------+----------+----------+
| Net Net Balance for Selected Range: +₹ 76,760.00                                                   |
+----------------------------------------------------------------------------------------------------+
```

---

### 2.3 Bank Passbook / Account Ledger Statement

Mimics a conventional Indian banking passbook layout with explicit Opening Balance, chronological transactions, running balance after every operation, and Closing Balance.

#### Passbook Format Details
- **Opening Balance**: Calculated by evaluating all historical transactions strictly before the selected `start_date`.
- **Running Balance**: Computed dynamically on each line item:
  $$\text{Running Balance}_i = \text{Running Balance}_{i-1} + \text{Credit}_i - \text{Debit}_i$$
- **Reconciliation Flag**: Displays whether the closing balance aligns with verified physical bank balances.

```text
+----------------------------------------------------------------------------------------------------+
| ACCOUNT STATEMENT: HDFC SALARY ACCOUNT (...4012)                                                   |
| Currency: INR (₹) | Period: 01 Nov 2026 to 28 Nov 2026                                              |
| Opening Balance as on 01-11-2026: ₹ 1,49,500.00                                                    |
+------------+---------------------------+----------------+------------+------------+----------------+
| Date       | Particulars / Narration   | Ref / Chq No   | Debit (Dr) | Credit(Cr) | Balance (₹)    |
+------------+---------------------------+----------------+------------+------------+----------------+
| 01-11-2026 | SALARY CREDIT TECHCORP    | CMS-991823901  |    --      | 1,10,000.00| 2,59,500.00    |
| 02-11-2026 | NEFT TO LANDLORD RENT     | N110294829101  |  25,000.00 |    --      | 2,34,500.00    |
| 05-11-2026 | ATM CASH WITHDRAWAL MUM   | ATM-4910291    |  10,000.00 |    --      | 2,24,500.00    |
| 25-11-2026 | TRANSFER TO SBI SAVINGS   | INT-TRF-0019   |  10,000.00 |    --      | 2,14,500.00    |
+------------+---------------------------+----------------+------------+------------+----------------+
| Closing Balance as on 28-11-2026:                                           ₹ 2,14,500.00          |
+----------------------------------------------------------------------------------------------------+
```

---

### 2.4 Budget vs. Actual Variance Report

Assists users in reviewing fiscal discipline against predetermined budget allocations per category.

```text
+----------------------------------------------------------------------------------------------------+
| BUDGET PERFORMANCE & VARIANCE AUDIT – NOVEMBER 2026                                               |
+----------------------+--------------+--------------+---------------+------------+------------------+
| Category             | Budgeted (₹) | Actual Spent | Variance (₹)  | % Consumed | Status           |
+----------------------+--------------+--------------+---------------+------------+------------------+
| Housing & Rent       |    25,000.00 |    25,000.00 |          0.00 |     100.0% | On Target        |
| Food & Dining        |    28,000.00 |    23,240.00 |     +4,760.00 |      83.0% | Warning (>80%)   |
| Fuel & Commute       |    10,000.00 |     4,500.00 |     +5,500.00 |      45.0% | Healthy (<50%)   |
| Entertainment & OTT  |     5,000.00 |     6,150.00 |     -1,150.00 |     123.0% | OVERSPENT (Red)  |
| Medical & Wellness   |     5,000.00 |       840.00 |     +4,160.00 |      16.8% | Healthy          |
+----------------------+--------------+--------------+---------------+------------+------------------+
| TOTAL EXPENSE BUDGET |  ₹ 73,000.00 |  ₹ 59,730.00 |   +₹13,270.00 |      81.8% | Under Budget     |
+----------------------+--------------+--------------+---------------+------------+------------------+
```

---

### 2.5 Borrowed & Lent Summary ("Khata Ledger")

Provides a clear audit of personal debts, outstanding receivables, and aged obligations.

- **Aging Buckets**:
  - `0 - 30 Days`: Recent
  - `31 - 60 Days`: Attention Required
  - `> 60 Days`: Critical Overdue
- **Individual Ledger**: Allows printing a statement per debtor/creditor showing initial principal, list of partial repayments, and residual balance due.

---

## 3. Server-Side PDF Generation Specification (ReportLab)

### 3.1 Font Configuration & Indian Rupee (`₹`) Rendering
Standard ReportLab fonts (Helvetica/Times) fail to render the Unicode character `₹` (`\u20b9`), resulting in black boxes or crashes.
**Engine Mandate**: FinTrack bundles the open-source **DejaVu Sans** or **Noto Sans** TTF fonts in the backend repository:
```python
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

pdfmetrics.registerFont(TTFont("DejaVuSans", "fonts/DejaVuSans.ttf"))
pdfmetrics.registerFont(TTFont("DejaVuSans-Bold", "fonts/DejaVuSans-Bold.ttf"))
```

### 3.2 PDF Styling Constants
- **Document Geometry**:
  - Size: A4 (`210mm x 297mm`)
  - Margins: Left = `15mm`, Right = `15mm`, Top = `15mm`, Bottom = `15mm`
- **Color Palette**:
  - Primary Brand: `#1E3A8A` (Deep Navy)
  - Alternate Row Background: `#F8FAFC` (Slate 50)
  - Table Borders: `#E2E8F0` (Slate 200)
  - Debit Text: `#DC2626` (Red)
  - Credit Text: `#16A34A` (Green)
- **Header & Footer Flowables**:
  - Two-pass canvas (`NumberedCanvas`) dynamically prints "Page X of Y" and timestamp in the footer.

---

## 4. Excel & CSV Export Formats

### 4.1 Excel (`.xlsx` via OpenPyXL)
Workbooks are generated with structured styling:
- **Sheet 1: Summary Dashboard**: High-level KPI cards, income vs. expense totals, savings rate.
- **Sheet 2: All Transactions**:
  - Column A: Date (`YYYY-MM-DD`)
  - Column B: Type (`Expense` / `Income` / `Transfer`)
  - Column C: Category
  - Column D: Account
  - Column E: Description
  - Column F: Reference / Cheque ID
  - Column G: Debit Amount (`₹ #,##,##0.00`)
  - Column H: Credit Amount (`₹ #,##,##0.00`)
  - Column I: Receipt Attached (`Yes` / `No`)
- **Native Formulas**: Bottom totals calculated via `=SUM(G2:G100)` rather than static text.

### 4.2 CSV Export Specifications
- **MIME Type**: `text/csv; charset=utf-8`
- **Encoding**: UTF-8 with BOM (`codecs.BOM_UTF8`) prepended so Excel immediately recognizes non-ASCII Indian characters.
- Columns separated by commas, fields with commas or quotes wrapped in standard RFC 4180 double quotes.

---

## 5. Browser Print Media CSS (`@media print`)

When a user selects "Print Voucher" or "Print Statement" from the web application, the print style sheet eliminates all extraneous UI:
```css
@media print {
  /* Hide interactive elements, navigation bars, action buttons */
  nav, aside, button, .no-print, [role="navigation"] {
    display: none !important;
  }

  /* Reset body and background for crisp ink saving */
  body {
    background: #FFFFFF !important;
    color: #000000 !important;
    font-size: 11pt !important;
    line-height: 1.4 !important;
  }

  /* Force table headers to repeat across multiple pages */
  thead {
    display: table-header-group;
  }

  tr {
    page-break-inside: avoid;
  }

  /* Preserve table borders and colors */
  * {
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }
}
```
