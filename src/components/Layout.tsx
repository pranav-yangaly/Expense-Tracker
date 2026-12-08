import type { ReactNode } from 'react';
import { BarChart3, Home, ListOrdered, Plus, Repeat, Settings, WifiOff } from 'lucide-react';
import { useOnline } from '../hooks/useOnline';
import { useData } from '../hooks/useData';
import { RightRail } from './MoneyRail';

export type Tab = 'dashboard' | 'expenses' | 'analytics' | 'recurring' | 'settings';

const TABS: { id: Tab; label: string; long: string; icon: typeof Home }[] = [
  { id: 'dashboard', label: 'Home', long: 'Dashboard', icon: Home },
  { id: 'expenses', label: 'Expenses', long: 'Expenses', icon: ListOrdered },
  { id: 'analytics', label: 'Analytics', long: 'Summary', icon: BarChart3 },
  { id: 'recurring', label: 'Recurring', long: 'Recurring', icon: Repeat },
  { id: 'settings', label: 'Settings', long: 'Settings', icon: Settings },
];

function Profile({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const { user, isLocal } = useData();
  const name = user.displayName || (user.email ? user.email.split('@')[0] : isLocal ? 'My Wallet' : 'My account');
  const sub = user.email || (isLocal ? 'Saved on this device' : '');
  const box = size === 'lg' ? 'h-16 w-16 rounded-2xl text-2xl' : 'h-11 w-11 rounded-2xl text-lg';
  return (
    <div className={size === 'lg' ? '' : 'flex items-center gap-3'}>
      {user.photoURL ? (
        <img src={user.photoURL} alt="" referrerPolicy="no-referrer" className={`${box} object-cover`} />
      ) : user.displayName || user.email ? (
        <span className={`${box} grid place-items-center bg-gradient-to-br from-brand-400 to-brand-700 font-bold uppercase text-white`}>{name[0]}</span>
      ) : (
        <img src="/icon.svg" alt="" className={`${box} ring-1 ring-white/10`} />
      )}
      <div className={`min-w-0 ${size === 'lg' ? 'mt-4' : ''}`}>
        <p className={`truncate font-semibold capitalize text-white ${size === 'lg' ? 'text-xl' : 'text-base'}`}>{name}</p>
        {sub && <p className="truncate text-[13px] text-white/50">{sub}</p>}
      </div>
    </div>
  );
}

export function Layout({ tab, onTab, onAdd, children }: { tab: Tab; onTab: (t: Tab) => void; onAdd: () => void; children: ReactNode }) {
  const { isLocal } = useData();
  const online = useOnline() || isLocal; // local mode never needs the network
  const activeIdx = Math.max(0, TABS.findIndex((t) => t.id === tab));
  return (
    <div className="min-h-dvh bg-frame md:flex md:p-4 md:pl-0 dark:bg-black">
      {/* Desktop sidebar */}
      <aside className="sticky top-4 hidden h-[calc(100dvh-2rem)] w-64 shrink-0 flex-col px-8 pt-8 md:flex lg:w-72 lg:px-10">
        <Profile />
        <nav className="relative mt-14">
          {/* Sliding indicator */}
          <span
            aria-hidden
            className="absolute left-0 top-0 flex h-12 items-center transition-transform duration-500 ease-[var(--ease-spring)]"
            style={{ transform: `translateY(${activeIdx * 48}px)` }}
          >
            <span className="h-5 w-1 rounded-full bg-brand-500 shadow-[0_0_12px_rgba(31,107,255,0.9)]" />
          </span>
          {TABS.map((t) => {
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => onTab(t.id)}
                className={`flex h-12 w-full items-center pl-5 text-left text-[17px] font-semibold transition-[color,transform] duration-300 ${
                  active ? 'translate-x-1 text-white' : 'text-white/40 hover:translate-x-0.5 hover:text-white/75'
                }`}
              >
                {t.long}
              </button>
            );
          })}
        </nav>
        <button onClick={onAdd} className="btn press mt-10 w-full bg-brand-500 text-white shadow-[0_10px_30px_-10px_rgba(31,107,255,0.9)] hover:bg-brand-600">
          <Plus className="h-5 w-5" /> Add expense
        </button>
        {!online && <OfflinePill className="mt-auto mb-4 bg-white/5 text-amber-300" />}
      </aside>

      {/* Mobile header on the dark frame */}
      <header className="px-5 pb-6 pt-[max(env(safe-area-inset-top),20px)] md:hidden">
        <Profile size="sm" />
      </header>

      {/* Content panel */}
      <div className="flex min-h-[calc(100dvh-88px)] flex-1 rounded-t-[32px] bg-white md:min-h-[calc(100dvh-2rem)] md:rounded-[32px] dark:bg-ink-900">
        <main className="mx-auto w-full min-w-0 max-w-3xl flex-1 px-5 pb-36 pt-6 md:px-10 md:pb-12 md:pt-10">
          {!online && <OfflinePill className="mb-4 md:hidden" />}
          {children}
        </main>
        <aside className="hidden w-80 shrink-0 rounded-r-[32px] bg-slate-50 px-7 py-10 xl:block dark:bg-ink-850">
          <div className="sticky top-14">
            <RightRail onSettings={() => onTab('settings')} />
          </div>
        </aside>
      </div>

      {/* Mobile FAB */}
      <button
        aria-label="Add expense"
        onClick={onAdd}
        className="press fixed bottom-[calc(92px+max(env(safe-area-inset-bottom),14px))] right-4 z-40 grid h-14 w-14 place-items-center rounded-full border border-white/35 bg-brand-500/90 text-white backdrop-blur-xl shadow-[0_14px_32px_-6px_rgba(31,107,255,0.72),inset_0_1.5px_1px_rgba(255,255,255,0.55)] md:hidden"
      >
        <Plus className="h-7 w-7" strokeWidth={2.5} />
      </button>

      {/* Mobile floating Liquid Glass bottom nav */}
      <nav
        aria-label="Primary"
        className="nav-live pointer-events-none fixed inset-x-0 bottom-[max(env(safe-area-inset-bottom),14px)] z-30 flex justify-center px-3 md:hidden"
      >
        <div className="liquid-glass-nav pointer-events-auto relative w-full max-w-[430px] overflow-hidden rounded-full p-1.5">
          {/* Specular top rim sheen */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-white/90 to-transparent dark:via-white/40"
          />
          <div className="relative grid h-[54px] grid-cols-5 items-center">
            {/* Liquid glass active lens that glides across tabs */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 left-0 w-1/5 p-0.5 transition-transform duration-500 ease-[var(--ease-spring)]"
              style={{ transform: `translateX(${activeIdx * 100}%)` }}
            >
              <span className="liquid-glass-pill block h-full w-full rounded-full" />
            </span>
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => onTab(t.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`press relative z-10 flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-full px-1 text-[10.5px] font-semibold tracking-[-0.01em] transition-colors duration-300 ${
                    active
                      ? 'text-brand-600 dark:text-white'
                      : 'text-slate-600/85 hover:text-slate-900 dark:text-white/65 dark:hover:text-white/90'
                  }`}
                >
                  <Icon
                    key={active ? 'on' : 'off'}
                    className={`h-[20px] w-[20px] shrink-0 ${active ? 'icon-pop' : ''}`}
                    strokeWidth={active ? 2.35 : 1.85}
                  />
                  <span className="max-w-full truncate leading-tight">{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </div>
  );
}

function OfflinePill({ className = '' }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2 rounded-2xl bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 ${className}`}>
      <WifiOff className="h-4 w-4" /> Offline: changes will sync later
    </div>
  );
}
