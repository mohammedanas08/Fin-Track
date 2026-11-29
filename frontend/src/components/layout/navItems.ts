import { BarChart3, CalendarClock, FileSpreadsheet, HandCoins, Home, Landmark, PieChart, ReceiptText, Settings, Tags, Upload } from 'lucide-react';

export const navItems = [
  { label: 'Home', path: '/dashboard', icon: Home, hint: 'Balance and recent entries' },
  { label: 'Entries', path: '/transactions', icon: ReceiptText, hint: 'All income and expenses' },
  { label: 'Analytics', path: '/analytics', icon: BarChart3, hint: 'Where your money went' },
  { label: 'Accounts', path: '/accounts', icon: Landmark, hint: 'Cash, bank, wallets and cards' },
  { label: 'Budgets & savings', path: '/budgets', icon: PieChart, hint: 'Unspent budget counts as saved' },
  { label: 'Borrowed & lent', path: '/borrowed-lent', icon: HandCoins, hint: 'Loans and repayments' },
  { label: 'Categories', path: '/categories', icon: Tags, hint: 'Income and expense groups' },
  { label: 'Recurring & reminders', path: '/schedules', icon: CalendarClock, hint: 'Bills and regular income' },
  { label: 'Import statement', path: '/import', icon: Upload, hint: 'Bring in a bank CSV' },
  { label: 'Reports & export', path: '/reports', icon: FileSpreadsheet, hint: 'Statements and CSV' },
  { label: 'Settings & backup', path: '/settings', icon: Settings, hint: 'Preferences, backup, restore' },
];
