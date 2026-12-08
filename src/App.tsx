import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { haptic, viewTransition } from './lib/motion';
import { getRedirectResult, onAuthStateChanged, type User } from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { getAuthInstance, getDb, isFirebaseConfigured } from './firebase';
import { firestoreBackend } from './data/firestoreBackend';
import { localBackend, LOCAL_USER } from './data/localBackend';
import { ToastProvider } from './hooks/useToast';
import { DataProvider, useData } from './hooks/useData';
import { useTheme } from './hooks/useTheme';
import { Layout, type Tab } from './components/Layout';
import { QuickAdd } from './components/QuickAdd';
import { AuthScreen } from './pages/AuthScreen';
import { Dashboard } from './pages/Dashboard';
import { Expenses } from './pages/Expenses';
import { Recurring } from './pages/Recurring';
import { Settings } from './pages/Settings';
import type { Expense } from './lib/types';

const Analytics = lazy(() => import('./pages/Analytics'));

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center">
      <div className="flex flex-col items-center gap-4">
        <img src="/icon.svg" alt="" className="h-14 w-14 animate-pulse" />
        <Loader2 className="h-5 w-5 animate-spin text-brand-500" />
      </div>
    </div>
  );
}

const TAB_KEY = 'spendly.tab';
const TAB_ORDER: Tab[] = ['dashboard', 'expenses', 'analytics', 'recurring', 'settings'];

function Shell() {
  const { ready, profile } = useData();
  useTheme(profile.theme, profile.navTransparency);
  const [tab, setTabState] = useState<Tab>(() => (sessionStorage.getItem(TAB_KEY) as Tab) || 'dashboard');
  const [sheet, setSheet] = useState<{ open: boolean; expense: Expense | null }>({ open: false, expense: null });

  const tabRef = useRef(tab);
  const setTab = useCallback((t: Tab) => {
    if (t === tabRef.current) return;
    const dir = TAB_ORDER.indexOf(t) < TAB_ORDER.indexOf(tabRef.current) ? 'back' : 'forward';
    tabRef.current = t;
    haptic(6);
    sessionStorage.setItem(TAB_KEY, t);
    // Slide between screens like a native app (View Transitions API; instant fallback).
    viewTransition(() => {
      setTabState(t);
      window.scrollTo({ top: 0 });
    }, { dir });
  }, []);

  // Warm up the lazily-loaded charts so the first visit animates without a loading flash.
  useEffect(() => {
    const id = window.setTimeout(() => void import('./pages/Analytics'), 1500);
    return () => window.clearTimeout(id);
  }, []);
  const openAdd = useCallback(() => setSheet({ open: true, expense: null }), []);
  const openEdit = useCallback((e: Expense) => setSheet({ open: true, expense: e }), []);
  const close = useCallback(() => setSheet((s) => ({ ...s, open: false })), []);

  // Android launcher shortcut / share target: ?add=1 opens Quick-Add directly.
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    if (p.get('add') === '1') {
      openAdd();
      history.replaceState(null, '', location.pathname);
    }
  }, [openAdd]);

  if (!ready) return <Splash />;

  return (
    <Layout tab={tab} onTab={setTab} onAdd={openAdd}>
      <div key={tab} className="page-view">
        {tab === 'dashboard' && <Dashboard onEdit={openEdit} onNavigate={setTab} onAdd={openAdd} />}
        {tab === 'expenses' && <Expenses onEdit={openEdit} onAdd={openAdd} />}
        {tab === 'analytics' && (
          <Suspense fallback={<div className="grid h-64 place-items-center"><Loader2 className="h-5 w-5 animate-spin text-brand-500" /></div>}>
            <Analytics />
          </Suspense>
        )}
        {tab === 'recurring' && <Recurring />}
        {tab === 'settings' && <Settings />}
      </div>
      <QuickAdd open={sheet.open} expense={sheet.expense} onClose={close} />
    </Layout>
  );
}

function AuthGate() {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    const auth = getAuthInstance();
    getRedirectResult(auth).catch(() => {});
    return onAuthStateChanged(auth, setUser);
  }, []);
  useTheme((localStorage.getItem('theme') as 'system' | 'light' | 'dark') || 'system');

  const backend = useMemo(() => (user ? firestoreBackend(getDb(), user.uid) : null), [user]);

  if (user === undefined) return <Splash />;
  if (!user || !backend) return <AuthScreen />;
  return (
    <DataProvider key={user.uid} user={user} backend={backend}>
      <Shell />
    </DataProvider>
  );
}

/** No Firebase config: everything is stored in this browser only. */
function LocalMode() {
  const backend = useMemo(() => localBackend(), []);
  return (
    <DataProvider user={LOCAL_USER} backend={backend}>
      <Shell />
    </DataProvider>
  );
}

export default function App() {
  return <ToastProvider>{isFirebaseConfigured ? <AuthGate /> : <LocalMode />}</ToastProvider>;
}
