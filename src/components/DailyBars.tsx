import { useMemo, useState } from 'react';
import { useData } from '../hooks/useData';
import { dailySeries } from '../lib/stats';
import { todayISO, type Period } from '../lib/dates';
import type { Expense } from '../lib/types';

/** Compact per-day bar strip. Today's bar is highlighted; tap/hover a bar to read its value. */
export function DailyBars({ expenses, period, dark = false, className = 'h-16' }: { expenses: Expense[]; period: Period; dark?: boolean; className?: string }) {
  const { fmt } = useData();
  const series = useMemo(() => dailySeries(expenses, period), [expenses, period]);
  const today = todayISO();
  const focusDefault = today >= period.start && today <= period.end ? today : period.end;
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...series.map((d) => d.amount));
  const shown = series.find((d) => d.date === (active ?? focusDefault));
  const label = shown
    ? `${shown.date === today ? 'Today' : new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(new Date(shown.date + 'T00:00'))} · ${fmt(shown.amount)}`
    : '';

  return (
    <div>
      <p className={`mb-2 h-4 text-xs font-medium ${dark ? 'text-white/60' : 'text-muted'}`}>{label}</p>
      <div className={`flex items-end gap-[3px] ${className}`} onMouseLeave={() => setActive(null)} role="list" aria-label="Daily spending">
        {series.map((d, i) => {
          const isFocus = d.date === (active ?? focusDefault);
          const future = d.date > today;
          const h = d.amount ? Math.max(8, (d.amount / max) * 100) : 4;
          return (
            <button
              key={d.date}
              role="listitem"
              aria-label={`${d.date}: ${fmt(d.amount)}`}
              onMouseEnter={() => setActive(d.date)}
              onClick={() => setActive(d.date)}
              className="group flex h-full flex-1 items-end"
            >
              <span
                className={`grow-y w-full rounded-[3px] transition-[height,background-color] duration-500 ${
                  isFocus
                    ? dark ? 'bg-brand-500 dark:bg-white' : 'bg-brand-500'
                    : dark
                      ? 'bg-white/15 group-hover:bg-white/30'
                      : 'bg-brand-200/70 group-hover:bg-brand-300 dark:bg-brand-500/20 dark:group-hover:bg-brand-500/40'
                } ${future ? 'opacity-40' : ''}`}
                style={{ height: `${h}%`, ["--i" as string]: i } as React.CSSProperties}
              />
            </button>
          );
        })}
      </div>
    </div>
  );
}
