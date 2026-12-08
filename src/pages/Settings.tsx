import { lazy, Suspense, useMemo, useRef, useState, type ReactNode } from 'react';
import { signOut } from 'firebase/auth';
import { ChevronRight, CloudOff, Coins, Download, HardDrive, Layers, LogOut, Monitor, Moon, Plus, Search, Sun, Target, Upload } from 'lucide-react';
import { useData } from '../hooks/useData';
import { getAuthInstance } from '../firebase';
import { Sheet } from '../components/Sheet';
import { CategoryBadge } from '../components/CategoryIcon';
import { CategoryEditor } from '../components/CategoryEditor';
import { PageHeader, Segmented } from '../components/ui';
import { allCurrencies, currencyName, currencySymbol, formatMoney } from '../lib/format';
import { downloadText, expensesToCsv } from '../lib/export';
import type { Category, ThemePref } from '../lib/types';
import { haptic, themeTransition } from '../lib/motion';
import { applyNavTransparency, applyTheme } from '../hooks/useTheme';

const ImportSheet = lazy(() => import('../components/ImportSheet'));

function Section({ title, children, action }: { title: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section>
      <div className="mb-2 flex items-center justify-between px-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-muted">{title}</h2>
        {action}
      </div>
      <div className="card divide-y divide-slate-100 overflow-hidden dark:divide-white/5">{children}</div>
    </section>
  );
}

function Row({ icon, label, value, onClick, children }: { icon?: ReactNode; label: string; value?: ReactNode; onClick?: () => void; children?: ReactNode }) {
  const inner = (
    <>
      {icon && <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-ink-700 dark:text-slate-300">{icon}</span>}
      <span className="min-w-0 flex-1 truncate font-medium">{label}</span>
      {value && <span className="truncate text-sm text-muted">{value}</span>}
      {children}
      {onClick && <ChevronRight className="h-4 w-4 shrink-0 text-muted" />}
    </>
  );
  return onClick ? (
    <button onClick={onClick} className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50 dark:hover:bg-white/5">
      {inner}
    </button>
  ) : (
    <div className="flex items-center gap-3 px-4 py-3.5">{inner}</div>
  );
}

function BudgetInput({ value, onCommit, currency }: { value: number; onCommit: (n: number) => void; currency: string }) {
  const [v, setV] = useState(value ? String(value) : '');
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setV(value ? String(value) : '');
  }
  const commit = () => {
    const n = parseFloat(v) || 0;
    if (n !== value) onCommit(Math.round(n * 100) / 100);
  };
  return (
    <div className="relative w-32 shrink-0">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted">{currencySymbol(currency)}</span>
      <input
        className="input tabular py-2 pl-8 text-right text-sm font-semibold"
        inputMode="decimal"
        placeholder="No limit"
        value={v}
        onChange={(e) => setV(e.target.value.replace(/[^0-9.]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </div>
  );
}

export function Settings() {
  const { user, isLocal, profile, updateProfile, categories, budgets, setBudget, expenses, catMap } = useData();
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [cq, setCq] = useState('');
  const [catEdit, setCatEdit] = useState<{ open: boolean; cat: Category | null }>({ open: false, cat: null });
  const [importOpen, setImportOpen] = useState(false);
  // Stay mounted after first open so the sheet can animate out.
  const importSeen = useRef(false);
  if (importOpen) importSeen.current = true;
  const [confirmOut, setConfirmOut] = useState(false);

  const currencies = useMemo(() => allCurrencies().map((c) => ({ code: c, name: currencyName(c) })), []);
  const filteredCur = currencies.filter((c) => !cq || c.code.toLowerCase().includes(cq.toLowerCase()) || c.name.toLowerCase().includes(cq.toLowerCase()));
  const budgetFor = (id: string) => budgets.find((b) => b.categoryId === id)?.monthlyLimit ?? 0;
  const countByCat = useMemo(() => {
    const m = new Map<string, number>();
    expenses.forEach((e) => m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + 1));
    return m;
  }, [expenses]);

  const savedTransparency = profile.navTransparency ?? 50;
  const [transparency, setTransparency] = useState(savedTransparency);
  const [prevTransparency, setPrevTransparency] = useState(savedTransparency);
  if (prevTransparency !== savedTransparency) {
    setPrevTransparency(savedTransparency);
    setTransparency(savedTransparency);
  }
  const commitTransparency = (next: number) => {
    if (next !== savedTransparency) updateProfile({ navTransparency: next });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />

      {/* Account */}
      {isLocal ? (
        <div className="card p-4">
          <div className="flex items-center gap-4">
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
              <HardDrive className="h-6 w-6" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-lg font-bold">Local mode</p>
              <p className="text-sm text-muted">Saved in this browser only, with no account and no sync.</p>
            </div>
          </div>
          <p className="mt-3 flex gap-2 rounded-2xl bg-slate-100 p-3 text-xs text-muted dark:bg-ink-700">
            <CloudOff className="h-4 w-4 shrink-0" />
            <span>
              Clearing browser data deletes your expenses, so export a CSV backup now and then. To sync across devices, add your Firebase config to
              <code className="mx-1 font-mono">.env.local</code>(see README).
            </span>
          </p>
        </div>
      ) : (
      <div className="card flex items-center gap-4 p-4">
        {user.photoURL ? (
          <img src={user.photoURL} referrerPolicy="no-referrer" alt="" className="h-14 w-14 rounded-2xl object-cover" />
        ) : (
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-fuchsia-500 text-xl font-bold uppercase text-white">
            {(user.displayName || user.email || '?')[0]}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-bold">{user.displayName || 'My account'}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
      </div>
      )}

      <Section title="Appearance">
        <div className="p-3">
          <Segmented<ThemePref>
            value={profile.theme}
            onChange={(theme) => { haptic(10); themeTransition(() => { applyTheme(theme); updateProfile({ theme }); }); }}
            options={[
              { value: 'light', label: <><Sun className="h-4 w-4" /> Light</> },
              { value: 'dark', label: <><Moon className="h-4 w-4" /> Dark</> },
              { value: 'system', label: <><Monitor className="h-4 w-4" /> Auto</> },
            ]}
          />
        </div>
        <div className="px-4 py-3.5">
          <div className="flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-ink-700 dark:text-slate-300">
              <Layers className="h-4.5 w-4.5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">Bottom nav transparency</p>
              <p className="text-xs text-muted">Mobile floating glass bar</p>
            </div>
            <div className="flex items-center gap-2">
              {transparency !== 50 && (
                <button
                  type="button"
                  onClick={() => {
                    haptic(6);
                    setTransparency(50);
                    applyNavTransparency(50);
                    commitTransparency(50);
                  }}
                  className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-400"
                >
                  Reset
                </button>
              )}
              <span className="tabular w-10 text-right text-sm font-semibold text-muted">{transparency}%</span>
            </div>
          </div>
          <div className="mt-3 pl-12">
            <input
              type="range"
              aria-label="Bottom nav transparency"
              min={0}
              max={100}
              step={5}
              value={transparency}
              onChange={(e) => {
                const next = Number(e.target.value);
                setTransparency(next);
                applyNavTransparency(next);
              }}
              onPointerUp={(e) => commitTransparency(Number(e.currentTarget.value))}
              onTouchEnd={(e) => commitTransparency(Number(e.currentTarget.value))}
              onKeyUp={(e) => commitTransparency(Number(e.currentTarget.value))}
              onBlur={(e) => commitTransparency(Number(e.currentTarget.value))}
              className="h-2 w-full cursor-pointer appearance-none rounded-full bg-slate-200 accent-brand-500 dark:bg-ink-700"
            />
            <div className="mt-1.5 flex justify-between text-[11px] font-medium text-muted">
              <span>Frosted</span>
              <span>Clear</span>
            </div>
          </div>
        </div>
      </Section>

      <Section title="Money">
        <Row icon={<Coins className="h-4.5 w-4.5" />} label="Currency" value={`${profile.currency} · ${currencySymbol(profile.currency)}`} onClick={() => setCurrencyOpen(true)} />
        <Row icon={<Target className="h-4.5 w-4.5" />} label="Month starts on" >
          <select
            className="input w-auto py-2 text-sm font-semibold"
            value={profile.monthStartDay}
            onChange={(e) => updateProfile({ monthStartDay: Number(e.target.value) })}
          >
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
              <option key={d} value={d}>
                Day {d}
              </option>
            ))}
          </select>
        </Row>
      </Section>

      <Section title="Monthly budgets">
        <Row label="Overall budget">
          <BudgetInput value={budgetFor('overall')} currency={profile.currency} onCommit={(n) => setBudget('overall', n)} />
        </Row>
        {categories.map((c) => (
          <Row key={c.id} icon={<CategoryBadge icon={c.icon} color={c.color} size="sm" />} label={c.name}>
            <BudgetInput value={budgetFor(c.id)} currency={profile.currency} onCommit={(n) => setBudget(c.id, n)} />
          </Row>
        ))}
      </Section>

      <Section
        title="Categories"
        action={
          <button onClick={() => setCatEdit({ open: true, cat: null })} className="flex items-center gap-1 text-sm font-semibold text-brand-600 dark:text-brand-400">
            <Plus className="h-4 w-4" /> Add
          </button>
        }
      >
        {categories.map((c) => (
          <Row
            key={c.id}
            icon={<CategoryBadge icon={c.icon} color={c.color} size="sm" />}
            label={c.name}
            value={`${countByCat.get(c.id) ?? 0} · ${c.keywords.length} keywords`}
            onClick={() => setCatEdit({ open: true, cat: c })}
          />
        ))}
      </Section>

      <Section title="Data">
        <Row icon={<Upload className="h-4.5 w-4.5" />} label="Import bank statement (CSV)" onClick={() => setImportOpen(true)} />
        <Row
          icon={<Download className="h-4.5 w-4.5" />}
          label="Export all expenses (CSV)"
          value={`${expenses.length}`}
          onClick={() => downloadText(`expenses-all-${new Date().toISOString().slice(0, 10)}.csv`, expensesToCsv(expenses, catMap, profile.currency))}
        />
      </Section>

      {!isLocal && (
        <button
          onClick={() => (confirmOut ? signOut(getAuthInstance()) : setConfirmOut(true))}
          className={`btn w-full ${confirmOut ? 'bg-rose-500 text-white' : 'btn-ghost text-rose-500'}`}
        >
          <LogOut className="h-4 w-4" /> {confirmOut ? 'Tap again to sign out' : 'Sign out'}
        </button>
      )}
      <p className="pb-4 text-center text-xs text-muted">
        {isLocal ? 'Spendly · local mode, data stays on this device.' : 'Spendly · your data is private to your account and works offline.'}
      </p>

      <Sheet open={currencyOpen} onClose={() => setCurrencyOpen(false)} title="Currency">
        <div className="sticky top-0 bg-white pb-2 dark:bg-ink-850">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input className="input pl-10" placeholder="Search currency" value={cq} onChange={(e) => setCq(e.target.value)} />
          </div>
        </div>
        <div className="space-y-0.5">
          {filteredCur.map((c) => (
            <button
              key={c.code}
              onClick={() => {
                updateProfile({ currency: c.code });
                setCurrencyOpen(false);
                setCq('');
              }}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition ${
                c.code === profile.currency ? 'bg-brand-500/10 text-brand-700 dark:text-brand-300' : 'hover:bg-slate-100 dark:hover:bg-white/5'
              }`}
            >
              <span className="w-12 font-mono text-sm font-bold">{c.code}</span>
              <span className="min-w-0 flex-1 truncate text-sm">{c.name}</span>
              <span className="text-sm text-muted">{formatMoney(1234.5, c.code)}</span>
            </button>
          ))}
        </div>
      </Sheet>

      <CategoryEditor open={catEdit.open} category={catEdit.cat} onClose={() => setCatEdit((s) => ({ ...s, open: false }))} />
      {(importOpen || importSeen.current) && (
        <Suspense fallback={null}>
          <ImportSheet open={importOpen} onClose={() => setImportOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
