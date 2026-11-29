import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/authStore';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { MainLayout } from './components/layout/MainLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { ProfilePage } from './pages/ProfilePage';
import { AdminPage } from './pages/admin/AdminPage';
import { ModulePlaceholder } from './pages/ModulePlaceholder';
import {
  ArrowLeftRight,
  Landmark,
  PieChart,
  Target,
  HandCoins,
  FileSpreadsheet,
} from 'lucide-react';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      refetchOnWindowFocus: false,
    },
  },
});

export const App: React.FC = () => {
  const { fetchCurrentUser } = useAuthStore();

  useEffect(() => {
    // Check theme preference
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }

    // Verify session
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          {/* Public Authentication Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Protected Application Routes */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <MainLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<DashboardPage />} />
            <Route path="profile" element={<ProfilePage />} />

            {/* Administrator Only Route */}
            <Route
              path="admin"
              element={
                <ProtectedRoute requiredRole="Administrator">
                  <AdminPage />
                </ProtectedRoute>
              }
            />

            {/* Upcoming Module Placeholders */}
            <Route
              path="transactions"
              element={
                <ModulePlaceholder
                  title="Transactions Register"
                  phase="Phase 3"
                  description="Complete income, expense, and transfer recording with receipts, tags, and category breakdown."
                  icon={ArrowLeftRight}
                />
              }
            />
            <Route
              path="accounts"
              element={
                <ModulePlaceholder
                  title="Accounts & Wallets"
                  phase="Phase 3"
                  description="Track bank balances, credit card limits/bills, and cash wallets with passbook reconciliation."
                  icon={Landmark}
                />
              }
            />
            <Route
              path="budgets"
              element={
                <ModulePlaceholder
                  title="Monthly Budgets"
                  phase="Phase 5"
                  description="Category budget allocation with 80% warning and 100% overspend alerts."
                  icon={PieChart}
                />
              }
            />
            <Route
              path="savings"
              element={
                <ModulePlaceholder
                  title="Savings Goals"
                  phase="Phase 5"
                  description="Set savings targets, track milestones, and forecast completion dates."
                  icon={Target}
                />
              }
            />
            <Route
              path="borrowed-lent"
              element={
                <ModulePlaceholder
                  title="Borrowed & Lent Money"
                  phase="Phase 5"
                  description="Digital Khata ledger for personal debts, repayments, and settlement tracking."
                  icon={HandCoins}
                />
              }
            />
            <Route
              path="reports"
              element={
                <ModulePlaceholder
                  title="Financial Reports & Statements"
                  phase="Phase 5"
                  description="Generate and export printable PDF vouchers, passbooks, Excel spreadsheets, and CSV files."
                  icon={FileSpreadsheet}
                />
              }
            />
          </Route>

          {/* Catch-all fallback */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
