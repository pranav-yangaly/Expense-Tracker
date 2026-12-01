import { useMemo, type ReactNode } from 'react';
import { AlertTriangle, ArrowRight, CalendarClock, Plus, Receipt, Target, TrendingDown, TrendingUp } from 'lucide-react';
import { useData } from '../hooks/useData';
import { useCountUp } from '../hooks/useCountUp';
import { ExpenseRow } from '../components/ExpenseRow';
import { CategoryBadge } from '../components/CategoryIcon';
import { DailyBars } from '../components/DailyBars';
import { MoneyBreakdown, TipCard } from '../components/MoneyRail';
import { EmptyState, ProgressBar } from '../components/ui';
import { addDays, friendlyDate, periodForKey, shiftPeriodKey, todayISO } from '../lib/dates';
import { byCategory, daysLeft, elapsedDays, inPeriod, sum } from '../lib/stats';
import { budgetLevel, budgetPercent, LEVEL_COLORS } from '../lib/budget';
import type { Expense } from '../lib/types';
import type { Tab } from '../components/Layout';

function greeting() {
  const h = new Date().getHours();
  return h < 5 ? 'Good night' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
}

function SectionHead({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-baseline justify-between border-b border-slate-100 pb-3 dark:border-white/5">
      <h2 className="text-[15px] font-semibold">{title}</h2>
      {action}
    </div>
  );
}

const linkCls = 'text-[13px] font-medium text-brand-600 hover:underline dark:text-brand-400';

export function Dashboard({ onEdit, onNavigate, onAdd }: { onEdit: (e: Expense) => void; onNavigate: (t: Tab) => void; onAdd: () => void }) {
  const { user, expenses, budgets, catMap, fmt, profile, currentPeriodKey, rules } = useData();
  const today = todayISO();
  const period = periodForKey(currentPeriodKey, profile.monthStartDay);
  const prevPeriod = periodForKey(shiftPeriodKey(currentPeriodKey, -1), profile.monthStartDay);

  const stats = useMemo(() => {
    const cur = expenses.filter((e) => inPeriod(e, period));
    const prev = expenses.filter((e) => inPeriod(e, prevPeriod));
    // Compare against the same number of elapsed days last period
    const elapsed = elapsedDays(period, today);
    const prevSameSpan = prev.filter((e) => e.date <= addDays(prevPeriod.start, elapsed - 1));
    return {
      cur,
      total: sum(cur),
      todayTotal: sum(cur.filter((e) => e.date === today)),
      prevSameSpan: sum(prevSameSpan),
      cats: [...byCategory(cur).entries()].sort((a, b) => b[1] - a[1]),
      dailyAvg: sum(cur) / elapsed,
    };
  }, [expenses, period.start, period.end, prevPeriod.start, today]); // eslint-disable-line react-hooks/exhaustive-deps

  const overall = budgets.find((b) => b.categoryId === 'overall');
  const catBudgets = budgets.filter((b) => b.categoryId !== 'overall' && catMap.has(b.categoryId));
  const remaining = overall ? overall.monthlyLimit - stats.total : 0;
  const left = daysLeft(period, today);
  const perDay = overall && left > 0 ? Math.max(0, remaining) / left : 0;
  const level = overall ? budgetLevel(stats.total, overall.monthlyLimit) : 'ok';
  const diff = stats.prevSameSpan ? ((stats.total - stats.prevSameSpan) / stats.prevSameSpan) * 100 : 0;

  const alerts = catBudgets
    .map((b) => ({ b, spent: stats.cats.find(([id]) => id === b.categoryId)?.[1] ?? 0 }))
    .filter(({ b, spent }) => budgetLevel(spent, b.monthlyLimit) !== 'ok');

  const upcoming = rules
    .filter((r) => r.isActive && r.nextDueDate <= addDays(today, 7))
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate))
    .slice(0, 3);

  const shownTotal = useCountUp(stats.total);
  const firstName = (user.displayName || user.email || '').split(/[ @]/)[0];

  return (
    <div className="space-y-9">
      <header>
        <h1 className="text-[30px] font-semibold leading-tight tracking-tight md:text-[34px]">Dashboard</h1>
        <p className="mt-1 text-[13px] capitalize text-muted">
          {greeting()}
          {firstName ? `, ${firstName}` : ''} · {period.label}
        </p>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden rounded-[28px] bg-frame p-6 text-white dark:bg-gradient-to-br dark:from-brand-600 dark:to-brand-800">
        <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-brand-500/25 blur-2xl dark:bg-white/10" />
        <div className="relative">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] text-white/60">Spent this month</p>
            {stats.prevSameSpan > 0 && (
              <span className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-medium">
                {diff >= 0 ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
                {Math.abs(diff).toFixed(0)}% vs last month
              </span>
            )}
          </div>
          <p className="tabular mt-1 text-[36px] font-semibold leading-tight tracking-tight">{fmt(shownTotal === stats.total ? stats.total : Math.round(shownTotal))}</p>

          <div className="mt-5">
            <DailyBars expenses={stats.cur} period={period} dark className="h-14" />
          </div>

          {overall ? (
            <div className="mt-5">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/15">
                <div
                  className={`h-full rounded-full transition-all duration-700 ${level === 'ok' ? 'bg-brand-500 dark:bg-white' : level === 'warn' ? 'bg-amber-400' : 'bg-rose-400'}`}
                  style={{ width: `${Math.min(100, budgetPercent(stats.total, overall.monthlyLimit))}%` }}
                />
              </div>
              <div className="mt-2.5 flex justify-between gap-2 text-[13px] text-white/60">
                <span>
                  {remaining >= 0 ? (
                    <><b className="font-semibold text-white">{fmt(remaining)}</b> left of {fmt(overall.monthlyLimit)}</>
                  ) : (
                    <><b className="font-semibold text-white">{fmt(-remaining)}</b> over budget</>
                  )}
                </span>
                {left > 0 && remaining > 0 && (
                  <span><b className="font-semibold text-white">{fmt(Math.floor(perDay))}</b>/day</span>
                )}
              </div>
            </div>
          ) : (
            <button onClick={() => onNavigate('settings')} className="mt-5 flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[13px] font-medium transition hover:bg-white/20">
              <Target className="h-4 w-4" /> Set a monthly budget <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </section>

      {/* Mini stats */}
      <section className="grid grid-cols-3 divide-x divide-slate-100 rounded-3xl border border-slate-100 py-4 dark:divide-white/5 dark:border-white/5">
        {[
          { label: 'Today', value: fmt(stats.todayTotal) },
          { label: 'Daily avg', value: fmt(Math.round(stats.dailyAvg)) },
          { label: 'Entries', value: String(stats.cur.length) },
        ].map((s) => (
          <div key={s.label} className="min-w-0 px-4">
            <p className="text-[11px] text-muted">{s.label}</p>
            <p className="tabular mt-0.5 truncate text-[17px] font-semibold">{s.value}</p>
          </div>
        ))}
      </section>

      {alerts.length > 0 && (
        <section className="space-y-2">
          {alerts.map(({ b, spent }) => {
            const c = catMap.get(b.categoryId)!;
            const lvl = budgetLevel(spent, b.monthlyLimit);
            return (
              <div key={b.id} className={`flex items-center gap-3 rounded-2xl px-4 py-3 ${LEVEL_COLORS[lvl].soft}`}>
                <AlertTriangle className={`h-5 w-5 shrink-0 ${LEVEL_COLORS[lvl].text}`} />
                <p className="text-[13px]">
                  <b className="font-semibold">{c.name}</b> {lvl === 'over' ? 'is over budget' : 'is close to its limit'}: {fmt(spent)} of {fmt(b.monthlyLimit)}
                </p>
              </div>
            );
          })}
        </section>
      )}

      {/* Recent */}
      <section>
        <SectionHead title="Recent" action={expenses.length > 0 && <button onClick={() => onNavigate('expenses')} className={linkCls}>See all</button>} />
        {expenses.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-7 w-7" />}
            title="No expenses yet"
            text="Add your first expense in seconds, or import a bank statement CSV from Expenses."
            action={<button onClick={onAdd} className="btn btn-primary"><Plus className="h-4 w-4" /> Add expense</button>}
          />
        ) : (
          expenses.slice(0, 6).map((e, i) => <ExpenseRow key={e.id} e={e} index={i} onClick={() => onEdit(e)} showDate />)
        )}
      </section>

      {/* Category budgets */}
      {catBudgets.length > 0 && (
        <section>
          <SectionHead title="Category budgets" action={<button onClick={() => onNavigate('settings')} className={linkCls}>Edit</button>} />
          <div className="space-y-5 pt-2">
            {catBudgets.map((b) => {
              const c = catMap.get(b.categoryId)!;
              const spent = stats.cats.find(([id]) => id === b.categoryId)?.[1] ?? 0;
              const lvl = budgetLevel(spent, b.monthlyLimit);
              return (
                <div key={b.id} className="flex items-center gap-4">
                  <CategoryBadge icon={c.icon} color={c.color} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="mb-2 flex justify-between gap-2 text-[13px]">
                      <span className="truncate font-medium">{c.name}</span>
                      <span className={`tabular font-medium ${LEVEL_COLORS[lvl].text}`}>
                        {fmt(spent)} <span className="text-muted">/ {fmt(b.monthlyLimit)}</span>
                      </span>
                    </div>
                    <ProgressBar spent={spent} limit={b.monthlyLimit} className="!h-[5px]" />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* On wide screens these live in the right rail */}
      <section className="xl:hidden">
        <SectionHead title="Where your money goes" action={<button onClick={() => onNavigate('analytics')} className={linkCls}>Summary</button>} />
        <div className="pt-3">
          <MoneyBreakdown />
        </div>
      </section>

      {upcoming.length > 0 && (
        <section>
          <SectionHead title="Coming up" action={<button onClick={() => onNavigate('recurring')} className={linkCls}>Manage</button>} />
          {upcoming.map((r) => {
            const c = catMap.get(r.categoryId);
            return (
              <div key={r.id} className="flex items-center gap-4 py-3">
                <CategoryBadge icon={c?.icon} color={c?.color} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-medium">{r.title}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-400 dark:text-slate-500"><CalendarClock className="h-3 w-3" /> {friendlyDate(r.nextDueDate)}</p>
                </div>
                <span className="tabular text-[15px] font-semibold">{fmt(r.amount)}</span>
              </div>
            );
          })}
        </section>
      )}

      <div className="xl:hidden">
        <TipCard onSettings={() => onNavigate('settings')} />
      </div>
    </div>
  );
}
