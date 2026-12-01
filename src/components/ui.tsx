import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { budgetLevel, budgetPercent, LEVEL_COLORS } from '../lib/budget';
import { periodForKey, shiftPeriodKey } from '../lib/dates';
import { haptic } from '../lib/motion';

export function ProgressBar({ spent, limit, className = '' }: { spent: number; limit: number; className?: string }) {
  const pct = Math.min(100, budgetPercent(spent, limit));
  const lvl = budgetLevel(spent, limit);
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-slate-200/70 dark:bg-white/10 ${className}`}>
      <div className={`grow-x h-full rounded-full transition-[width] duration-500 ${LEVEL_COLORS[lvl].bar}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function PageHeader({ title, subtitle, right }: { title: string; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 pb-6">
      <div className="min-w-0">
        <h1 className="text-[30px] font-semibold leading-tight tracking-tight md:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1 text-[13px] text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  );
}

export function MonthSwitcher({
  value,
  onChange,
  monthStartDay,
  maxKey,
}: {
  value: string;
  onChange: (k: string) => void;
  monthStartDay: number;
  maxKey?: string;
}) {
  const p = periodForKey(value, monthStartDay);
  const canNext = !maxKey || value < maxKey;
  return (
    <div className="flex items-center gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-900/5 dark:bg-ink-800 dark:ring-white/5">
      <button aria-label="Previous month" className="grid h-8 w-8 place-items-center rounded-xl hover:bg-slate-100 dark:hover:bg-ink-700" onClick={() => onChange(shiftPeriodKey(value, -1))}>
        <ChevronLeft className="h-4 w-4" />
      </button>
      <span className="min-w-[96px] px-1 text-center text-sm font-semibold">{p.label}</span>
      <button
        aria-label="Next month"
        disabled={!canNext}
        className="grid h-8 w-8 place-items-center rounded-xl hover:bg-slate-100 disabled:opacity-30 dark:hover:bg-ink-700"
        onClick={() => onChange(shiftPeriodKey(value, 1))}
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: ReactNode; title: string; text?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-4 grid h-16 w-16 place-items-center rounded-3xl bg-brand-500/10 text-brand-500">{icon}</div>
      <p className="font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-xs text-sm text-muted">{text}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        haptic(8);
        onChange(!checked);
      }}
      className={`group relative h-7 w-12 shrink-0 rounded-full transition-colors duration-300 ${checked ? 'bg-brand-500' : 'bg-slate-300 dark:bg-ink-600'}`}
    >
      {/* Knob springs across and stretches while pressed, like iOS */}
      <span
        className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow-md transition-all duration-400 ease-[var(--ease-spring)] group-active:w-7 ${
          checked ? 'left-[calc(100%-1.625rem)] group-active:left-[calc(100%-1.875rem)]' : 'left-0.5'
        }`}
      />
    </button>
  );
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
}: {
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: ReactNode }[];
}) {
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div className="relative flex rounded-2xl bg-slate-100 p-1 dark:bg-ink-700">
      {/* Selection pill glides between options */}
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-xl bg-white shadow-sm transition-transform duration-500 ease-[var(--ease-spring)] dark:bg-ink-500"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${idx * 100}%)` }}
      />
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`relative flex flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition-colors duration-300 ${
            value === o.value ? 'text-slate-900 dark:text-white' : 'text-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}
