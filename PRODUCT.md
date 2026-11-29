# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Packaged as an Android APK with Capacitor; the UI is a web app in a WebView. It has its own custom look rather than a native Material design language, keeping Android conventions only where they help, such as the bottom bar, the back gesture and safe-area insets.)

## Users

One person: the owner, using their own Android phone (vivo V2347, Android 16). They log everyday income and spending in Indian rupees (₹) as it happens, and now and then review budgets, loans and reports.

## Product Purpose

A private, fully offline personal finance tracker. It records income and expenses against accounts (cash, bank, savings, wallets, credit cards), tracks budgets (where unspent budget counts as savings), money borrowed and lent, and recurring payments, and produces reports. Success means logging an entry takes seconds and the owner always knows where their money went.

## Positioning

There is no account, server or internet dependency: all data lives on the phone, and the owner controls backups as JSON or CSV files. Nothing leaves the device unless the owner exports it.

## Operating Context

- The most frequent job is **adding an entry quickly**, often right after paying. The new-entry action must be one tap from anywhere and finish in seconds.
- Entry date and time default to the phone's local now and can be changed.
- Occasional review: the dashboard for the period, budget progress, loans outstanding, reports and CSV export.
- Single-handed phone use; light and dark themes.

## Capabilities and Constraints

- Screens: Dashboard, Entries (income/expense list and form), Accounts, Budgets & savings, Borrowed & lent, Categories, Recurring & reminders, Import statement (CSV), Reports & export, Settings & backup, More.
- Removed by the owner and must not return: login and registration, fund transfers between accounts, savings goals.
- Currency is INR only. Credit card balances are liabilities and shown separately from available funds.
- Must work fully offline. No web fonts or CDN assets at runtime; anything needed ships inside the APK.
- Stack: React 18, TypeScript, Vite, Tailwind CSS, Dexie (IndexedDB), Capacitor 8 (Android).

## Brand Commitments

The name is "FinTrack". The logo and app icon (redesigned at the owner's request) are a white rising line ending in a mint coin, on a deep-green rounded tile (`LogoMark` in `frontend/src/components/ui.tsx`; rasters drawn by `frontend/scripts/brand.ps1`). The owner pinned the visual direction to a Pinterest reference board (`.impeccable/reference/pinterest-green-finance.jpg`).

## Evidence on Hand

There is no real user data in the repository, and none should be fabricated beyond clearly labelled sample entries used for screenshots.

## Product Principles

1. Fast entry first: logging money must never feel like paperwork.
2. Private by construction: nothing leaves the device unless the owner exports it.
3. Honest numbers: balances, liabilities and savings are always shown accurately and distinctly.
4. Calm review: the overview answers "where did my money go?" at a glance.
