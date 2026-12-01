import { useMemo } from 'react';
import { useData } from '../hooks/useData';
import { periodForKey } from '../lib/dates';
import { byCategory, inPeriod, sum } from '../lib/stats';

function usePeriodBreakdown() {
  const { expenses, catMap, profile, currentPeriodKey } = useData();
  const period = periodForKey(currentPeriodKey, profile.monthStartDay);
  return useMemo(() => {
    const list = expenses.filter((e) => inPeriod(e, period));
    const total = sum(list);
    const rows = [...byCategory(list).entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([id, amount]) => ({ id, amount, name: catMap.get(id)?.name ?? 'Other', pct: total ? (amount / total) * 100 : 0 }));
    return { rows, total, period };
  }, [expenses, catMap, period.start, period.end]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** "Where your money goes" list: name, amount and a thin progress line per category. */
export function MoneyBreakdown({ limit = 6 }: { limit?: number }) {
  const { fmt } = useData();
  const { rows } = usePeriodBreakdown();
  if (!rows.length) return <p className="text-sm text-muted">Nothing spent yet this month.</p>;
  return (
    <ul className="space-y-5">
      {rows.slice(0, limit).map((r, i) => (
        <li key={r.id} className="rise" style={{ ["--i" as string]: i } as React.CSSProperties}>
          <div className="flex items-baseline justify-between gap-3 text-[13px]">
            <span className="truncate font-medium">{r.name}</span>
            <span className="tabular shrink-0 text-muted">{fmt(r.amount)}</span>
          </div>
          <div className="mt-2 h-[5px] overflow-hidden rounded-full bg-slate-200/80 dark:bg-white/10">
            <div className="grow-x h-full rounded-full bg-money transition-[width] duration-700" style={{ ["--i" as string]: i, width: `${Math.max(3, r.pct)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Illustration() {
  return (
    <svg viewBox="0 0 160 70" className="h-16 w-auto" aria-hidden>
      <rect x="14" y="28" width="56" height="34" rx="4" fill="#f4845f" />
      <rect x="14" y="28" width="56" height="10" rx="3" fill="#f79d7d" />
      <rect x="36" y="44" width="12" height="2.5" rx="1.25" fill="#fff" opacity=".8" />
      <rect x="22" y="6" width="44" height="24" rx="3" fill="#5a8fff" />
      <rect x="22" y="6" width="44" height="7" rx="2" fill="#8eb5ff" />
      <rect x="39" y="18" width="10" height="2.5" rx="1.25" fill="#fff" opacity=".8" />
      <path d="M128 62h16l-3 -14h-10z" fill="#bcd3ff" />
      <path d="M136 50c-2-10 -12-16 -16-28 10 2 16 12 16 28z" fill="#8eb5ff" />
      <path d="M136 50c1-12 8-22 14-28 2 12-6 22-14 28z" fill="#bcd3ff" />
      <path d="M136 50c-1-14 -1-28 4-42 6 14 2 30-4 42z" fill="#5a8fff" opacity=".85" />
    </svg>
  );
}

/** Data-driven saving tip based on this month's biggest category and budgets. */
export function TipCard({ onSettings }: { onSettings: () => void }) {
  const { fmt, budgets } = useData();
  const { rows, total } = usePeriodBreakdown();
  const top = rows[0];
  const hasBudget = top && budgets.some((b) => b.categoryId === top.id);
  const text = !top
    ? 'Add a few expenses and Spendly will show where you can save.'
    : hasBudget
      ? `${top.name} takes ${top.pct.toFixed(0)}% of the ${fmt(total)} you've spent this month. Check its budget to stay on track.`
      : `${top.name} takes ${top.pct.toFixed(0)}% of the ${fmt(total)} you've spent this month. Setting a limit for it is the easiest win.`;
  return (
    <div className="rounded-3xl bg-white p-5 shadow-[0_10px_30px_-18px_rgba(15,23,42,0.25)] dark:bg-ink-800">
      <Illustration />
      <p className="mt-3 font-semibold">Save more money</p>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted">{text}</p>
      <button onClick={onSettings} className="btn btn-primary mt-4 w-full py-2.5 text-xs uppercase tracking-wider">
        {top ? 'Set budgets' : 'Open settings'}
      </button>
    </div>
  );
}

export function RightRail({ onSettings }: { onSettings: () => void }) {
  return (
    <div className="space-y-10">
      <div>
        <h2 className="mb-6 text-[17px] font-semibold">Where your money goes</h2>
        <MoneyBreakdown />
      </div>
      <TipCard onSettings={onSettings} />
    </div>
  );
}
