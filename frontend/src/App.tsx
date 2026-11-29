import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MainLayout } from './components/layout/MainLayout';
import { Splash } from './components/Splash';
import { BackButton } from './components/BackButton';
import { AccountsPage } from './pages/AccountsPage';
import { Analytics } from './pages/Analytics';
import { Entries } from './pages/Entries';
import { EntryForm } from './pages/EntryForm';
import { HomePage } from './pages/HomePage';
import { MoneyTools } from './pages/MoneyTools';
import { MorePage } from './pages/MorePage';
import { Plans } from './pages/Plans';
import { Settings } from './pages/Settings';
import { requestPersistence } from './services/localDb';

const FinanceActivity = React.lazy(() => import('./pages/FinanceActivity').then(m => ({ default: m.FinanceActivity })));

// Data is local and cheap to read, so always re-read it when a screen opens.
const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 0, refetchOnWindowFocus: false, retry: false } } });

export function applyTheme() {
  const saved = localStorage.getItem('theme');
  const dark = saved === 'dark' || ((!saved || saved === 'system') && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

export const App: React.FC = () => {
  // The startup animation plays once per app launch, not on every in-app navigation.
  const [splash, setSplash] = useState(() => !sessionStorage.getItem('fintrack-launched'));
  useEffect(() => {
    applyTheme();
    requestPersistence();
    sessionStorage.setItem('fintrack-launched', '1');
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {splash && <Splash onDone={() => setSplash(false)} />}
      <BrowserRouter>
        <BackButton />
        <React.Suspense fallback={<div className="screen muted">Loading…</div>}>
          <Routes>
            <Route path="/" element={<MainLayout />}>
              <Route index element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<HomePage />} />
              <Route path="transactions" element={<Entries />} />
              <Route path="entry/new" element={<EntryForm key="new" />} />
              <Route path="entry/:kind/:id" element={<EntryForm />} />
              <Route path="analytics" element={<Analytics />} />
              <Route path="accounts" element={<div className="mx-auto w-full max-w-3xl px-5 pt-4 pb-32"><AccountsPage /></div>} />
              <Route path="categories" element={<MoneyTools />} />
              <Route path="budgets" element={<Plans key="budget" mode="budget" />} />
              <Route path="borrowed-lent" element={<Plans key="debt" mode="debt" />} />
              <Route path="reports" element={<FinanceActivity mode="Reports" />} />
              <Route path="import" element={<FinanceActivity mode="Import" />} />
              <Route path="schedules" element={<FinanceActivity mode="Schedules" />} />
              <Route path="settings" element={<Settings />} />
              <Route path="more" element={<MorePage />} />
            </Route>
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </React.Suspense>
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;
