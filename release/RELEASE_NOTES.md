# FinTrack release notes

**Latest:** 1.0.3 (build 4), 29 November 2026 · **File:** [`FinTrack.apk`](FinTrack.apk) (4.5 MB) · **Android:** 7.0 or newer (tested on Android 16)

## 1.0.3

### Clearer budget setup
- **"Budget for" comes first** in the new-budget form and must be chosen (a category or Overall). Before, it quietly defaulted to Overall, so a budget named "Food" could end up as an overall budget, and adding a second one was then refused.
- Choosing a category **fills in the budget name** for you; you can still type your own.
- **Edit a budget:** tap it, then **Edit budget** to change what it's for (a category or Overall), its name or its amount. This fixes a budget saved under the wrong one without deleting it.
- The message when a budget is refused now says which budget is in the way, and how to fix it.

Install over the previous version without uninstalling; your data is kept.

```
SHA-256  7f5d0a83191dcaa442bf5114b2b441a66da195bcac188bb3311dba5bb1e0eafd
```

---

## 1.0.2

### Overall and category budgets work together
You can now set an **overall budget** (all spending) **and** budgets for single categories, such as Travel, for the same month.

- A **Travel** expense counts in the **Travel** budget and in the **overall** budget, and **never** in any other category's budget.
- A category budget also counts that category's **sub-categories**: a Flights expense filed under Travel counts in the Travel budget.
- **Totals count every rupee once.** When an overall budget is running, the top card on Budgets & savings and the budget card on Home show the overall budget's own figures, with category budgets as limits inside it. Spending in categories without their own budget shows as **Other** in the breakdown.
- If your category budgets add up to **more than** the overall budget, a note says so.
- Still one budget per category at a time, and one overall budget at a time; overlapping copies are refused.
- In the new-budget form, "All expenses" is now called **Overall (all spending)**.

### PDF export
- **Reports & export** has an **Export PDF** button next to Export CSV. The PDF has a green title band with the report name, period, statement number and date, then the full table (amounts right-aligned), totals, and page numbers.
- It's built on the phone, so it works offline. On Android it opens the share sheet, so you can save it to Files or Drive or send it.

Install over the previous version without uninstalling; your data is kept.

```
SHA-256 (1.0.2 file)  662c9b7f891db4cfc522d1437ce5f959f606679a0811f50dd7a3b520ac57b56e
```

---

## 1.0.1

**Budgets no longer overlap.** Before this fix, two budgets could count the same spending. For example, a Food budget plus an "All expenses" budget in the same month counted every grocery expense twice, which inflated the budget total, the spent amount and the savings.

- **One budget per category at a time.** A new budget is refused if the same category already has a budget whose dates overlap, with a message naming the existing budget and its dates.
- ~~**No mixing.** In any period, use either one "All expenses" budget or category budgets, not both.~~ *Replaced in 1.0.2: overall and category budgets now work together.*
- **Delete budget.** Tap a budget, then **Delete budget**. Your entries are not touched; only that budget is removed.
- **Warning for older overlaps.** If two budgets for the same category overlap, the Budgets & savings screen lists them and asks you to delete one, so the totals are correct again.

Install over 1.0 without uninstalling; your data is kept.

```
SHA-256 (1.0.1 file)  bf6a8863db9b91fb0aa8bed721da3aa48777dda301ffa7fb6cf2a4e72c20fe74
```

---

## 1.0

**Released:** 29 November 2026 · **Version:** 1.0 (build 1) · 4.6 MB

FinTrack 1.0 is the first release as an Android app. The old web app (FastAPI server, Neon PostgreSQL database, login) is gone. FinTrack is now a private money tracker that runs entirely on your phone, with no account, no server and no internet connection needed.

---

## Highlights

- **Fully offline, fully private.** Every account, entry and budget is stored only on your phone. Nothing is sent anywhere unless you export it yourself.
- **No login.** The app opens straight to your money.
- **Fast entry.** The amount comes first, then a one-tap category grid. Date and time fill themselves in from your phone's clock.
- **New look.** A calm green design with a balance card, colored category icons, charts, and a new logo, app icon and startup animation.
- **Budgets that count savings.** Whatever you don't spend from a budget counts as saved.

---

## What's new

### Home
- Greeting with today's date, and your name if you set one in Settings.
- Deep-green **balance card**: available balance, money owed on credit cards, and this month's income and spending.
- **Quick actions:** Expense, Income, Accounts, Budgets.
- **This month's budget** at a glance: spent, total, and how much is saved so far.
- **Recent entries** with category icons, amounts, and the date and time of each.

### Adding an entry
- Tap the green **+** from any screen.
- **Amount first**, in large type, with the number keyboard.
- **Expense / Income** switch.
- **Category grid** of icons, so one tap picks the category.
- **Paid with** buttons: Cash, UPI, Debit card, Credit card, Bank transfer, Digital wallet, Other.
- **Date and time default to now** (your phone's local time). Change either one, or tap **Now** to reset both.
- Optional description, notes, and a **receipt** (photo or PDF, up to **3 MB**). A file that's too big is flagged straight away and isn't attached.
- **Save** stays at the bottom of the screen, so you never have to scroll to it.

### Entries
- All entries grouped by day: Today, Yesterday, then dates.
- Filter by **All / Income / Expenses** and by account, and search payee, description or notes.
- Tap an entry for its details: amount, date and time, account, payment method, notes and status.
- **Edit**, **Duplicate** (the copy uses the current date and time), or **Reverse** an entry with a reason. The money goes back to the account, and the entry stays in history marked as reversed.
- **Receipts open inside the app**: tap the thumbnail for a full-screen view you can pinch to zoom, or save or share it.

### Analytics (new)
- **Week / Month / Year** tabs.
- Total spending for the period, compared with the previous period.
- **Bar chart** of spending, with the current period highlighted.
- Income and **left over** for the period.
- **Top spending categories**, with amounts and percentages.

### Accounts
- Cash, bank, savings, digital wallet and credit card accounts.
- Net balance, available funds and card dues shown separately.
- Adjust a balance or reconcile it against a statement; every change is recorded in the account's audit history.
- Set a default account, or archive accounts you no longer use.

### Budgets & savings
- Daily, weekly, monthly or custom-date budgets, for all expenses or one category.
- Optionally **carry unspent money** into the next period.
- **Saved** = budget minus spent, shown for each budget and in total for finished budgets.
- Spending breakdown donut chart, and a list of past budgets.

### Borrowed & lent
- Track money you lent or borrowed: person, amount, account, due date, contact, notes, and a document.
- **Exact due labels:** *Due today*, *Due tomorrow*, *Due in N days*, *Overdue by N days*. Overdue records are shown in red.
- Record repayments; the **Full amount** button fills in everything still owed in one tap.
- Supporting documents open in the in-app viewer.

### Also included
- **Categories:** income and expense categories with a drawn icon set and colors, sub-categories, and archiving.
- **Recurring & reminders:** daily, weekly, monthly or yearly income, expenses or loan repayments, posted automatically or confirmed by you.
- **Import statement:** bring in a bank statement CSV, map its columns, review the rows (duplicates are detected), and import. Imports can be undone.
- **Reports & export:** statements, cash flow, account ledger, and category, payment-method, budget and loan reports, exported as CSV that opens in Excel (and as PDF from 1.0.2).
- **Settings & backup:** theme (system, light or dark), date format, report defaults, your name, **save or restore a JSON backup**, export everything as CSV, or delete all data.

### App behavior
- **Startup animation:** the logo draws itself on a green screen, then gives way to Home.
- **Back button:** closes an open sheet or preview first, then returns to Home from any screen. On Home it sends the app to the background, just like pressing the Home button.
- **Light and dark themes**, with large touch targets and room for notches and gesture bars.

---

## Removed

These were removed on purpose and will not return:

- Login, registration, password reset, profile, and the admin console.
- Fund transfers between accounts.
- Savings goals (budgets now show savings instead).
- Server sync and the encrypted offline vault, which aren't needed now that everything is on the phone.
- Excel (.xlsx) and PDF statement import (use CSV), and the .xlsx report download (CSV opens in Excel).

---

## Install

1. On your phone, open **[FinTrack.apk](https://github.com/mohammedanas08/Fin-Track/raw/main/release/FinTrack.apk)** and download it.
2. Open the downloaded file. Android asks once to **allow installing apps** from your browser or file manager; allow it.
3. Tap **Install**, then **Open**.

Updating from an earlier test build keeps your data: install over it without uninstalling first.

### Verify the download (optional)

The current `FinTrack.apk` is the latest version; its checksum is at the top of these notes. The 1.0 file was:

```
SHA-256  403f246b95d5a0e3214c150092d2e6533c2e0a8b890064cd005957cc8b311691
```

---

## Important: your data and backups

- Everything lives **only on this phone**. **Uninstalling the app or clearing its storage erases all of it.**
- Before switching phones, reinstalling, or clearing storage, go to **More → Settings & backup → Save backup**, and keep the `.json` file somewhere safe (Drive, email, PC).
- To bring data back, use **Restore backup** on the same screen.

---

## Known limitations

- This APK is **debug-signed**, which is fine for installing on your own phone. It is not set up for the Play Store.
- **PDF receipts** can't be drawn inside the app; the viewer offers **Save or share** to open them in another app. Images preview in the app.
- Printing from inside the Android app isn't available; export reports as CSV instead.
- Receipts and documents are limited to **3 MB** each.
- Android may close the app in the background when memory is low. Your data is safe; it just reopens with the startup animation.

---

## Security note

An earlier commit of the old web backend contained a database connection string. It has been removed from this repository's history, and the old server is no longer part of the project. The Android app holds no passwords, keys or server addresses.

---

## For developers

- Stack: React 18, TypeScript, Vite, Tailwind CSS, Dexie (IndexedDB), Capacitor 8 (`@capacitor/app`, `@capacitor/filesystem`, `@capacitor/share`), bundled Manrope font.
- Build: `cd frontend && npm install && npm run sync`, then `cd android && ./gradlew assembleDebug`.
- The design system is documented in [`DESIGN.md`](../DESIGN.md), and product decisions in [`PRODUCT.md`](../PRODUCT.md).
