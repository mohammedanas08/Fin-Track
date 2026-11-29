# FinTrack – personal finance app (Android, fully offline)

FinTrack is a single-user Android app for tracking income, expenses, accounts, budgets and money borrowed or lent. Everything runs and is stored on the phone: there is no server, login or internet connection involved.

## Download

**[FinTrack.apk](https://github.com/mohammedanas08/Fin-Track/raw/main/release/FinTrack.apk)** (version 1.0.3, Android 7.0+). See the [release notes](release/RELEASE_NOTES.md) for what's included and how to install.

## Features

- **Entries**: record income and expenses with amount, payee, account, category, payment method, notes and an optional receipt. Date and time default to the phone's current local time and can be changed (the **Now** button resets them).
- **Accounts**: cash, bank, savings, digital wallet and credit card accounts, with balance adjustments and statement reconciliation.
- **Budgets & savings**: an overall budget plus budgets per category (daily, weekly, monthly or custom). Each expense counts in its own category's budget and in the overall budget, and whatever is left unspent counts as **saved**.
- **Borrowed & lent**: track loans with repayments and due-date reminders.
- **Recurring payments**: income, expenses or loan repayments that post automatically or wait for you to confirm.
- **Reports**: statements, cash flow, account ledgers, and category, budget and loan reports, exported as CSV or PDF.
- **Import**: import a bank statement CSV with column mapping and duplicate detection.
- **Backup**: save or restore a JSON backup, export everything as CSV, or delete all data (Settings & backup).

> Data lives in the app's private storage. Uninstalling the app or clearing its data erases it, so save a JSON backup regularly.

## Project layout

```
frontend/
├── src/
│   ├── services/localDb.ts    # IndexedDB schema, backup/restore helpers
│   ├── services/localApi.ts   # on-device business rules (balances, budgets, loans, schedules)
│   ├── pages/                 # screens
│   └── utils/files.ts         # save/share files on Android, download in a browser
├── android/                   # Capacitor Android project
└── capacitor.config.ts
```

## Develop

```bash
cd frontend
npm install
npm run dev          # http://localhost:3000 in a browser, using the same on-device storage code
```

## Build the Android APK

Requires Java 21 and the Android SDK (set `sdk.dir` in `frontend/android/local.properties`).

```bash
cd frontend
npm run build
npx cap sync android
cd android
./gradlew assembleDebug
```

The APK is written to `frontend/android/app/build/outputs/apk/debug/app-debug.apk`. Copy it to the phone and open it to install (allow installing from that source when Android asks).

Tech: React 18, TypeScript, Vite, Tailwind CSS, Dexie (IndexedDB), Capacitor 8.
