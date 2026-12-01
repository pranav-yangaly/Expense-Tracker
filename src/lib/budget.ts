export type BudgetLevel = 'ok' | 'warn' | 'over';

export function budgetPercent(spent: number, limit: number): number {
  if (!limit || limit <= 0) return 0;
  return (spent / limit) * 100;
}

/** <80% ok (green), 80–99% warn (amber), >=100% over (red). */
export function budgetLevel(spent: number, limit: number): BudgetLevel {
  const pct = budgetPercent(spent, limit);
  if (pct >= 100) return 'over';
  if (pct >= 80) return 'warn';
  return 'ok';
}

/** Returns the highest threshold (80 or 100) crossed by moving from `before` to `after`, else null. */
export function crossedThreshold(before: number, after: number, limit: number): 80 | 100 | null {
  if (!limit || limit <= 0) return null;
  const b = budgetPercent(before, limit);
  const a = budgetPercent(after, limit);
  if (b < 100 && a >= 100) return 100;
  if (b < 80 && a >= 80) return 80;
  return null;
}

export const LEVEL_COLORS: Record<BudgetLevel, { bar: string; text: string; soft: string }> = {
  ok: { bar: 'bg-emerald-500', text: 'text-emerald-600 dark:text-emerald-400', soft: 'bg-emerald-500/10' },
  warn: { bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400', soft: 'bg-amber-500/10' },
  over: { bar: 'bg-rose-500', text: 'text-rose-600 dark:text-rose-400', soft: 'bg-rose-500/10' },
};
