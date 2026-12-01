import type { Expense } from './types';
import { addDays, daysBetweenInclusive, periodForKey, shiftPeriodKey, todayISO, type Period } from './dates';

export function inPeriod(e: Expense, p: Period): boolean {
  return e.date >= p.start && e.date <= p.end;
}

export function sum(list: Expense[]): number {
  return Math.round(list.reduce((s, e) => s + (e.amount || 0), 0) * 100) / 100;
}

export function byCategory(list: Expense[]): Map<string, number> {
  const m = new Map<string, number>();
  for (const e of list) m.set(e.categoryId, (m.get(e.categoryId) ?? 0) + e.amount);
  return m;
}

export function dailySeries(list: Expense[], p: Period): { date: string; day: number; amount: number }[] {
  const totals = new Map<string, number>();
  for (const e of list) totals.set(e.date, (totals.get(e.date) ?? 0) + e.amount);
  const out: { date: string; day: number; amount: number }[] = [];
  for (let d = p.start; d <= p.end; d = addDays(d, 1)) {
    out.push({ date: d, day: Number(d.slice(8)), amount: Math.round((totals.get(d) ?? 0) * 100) / 100 });
  }
  return out;
}

export function trend(all: Expense[], endKey: string, monthStartDay: number, months = 6) {
  const out: { key: string; label: string; amount: number }[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = shiftPeriodKey(endKey, -i);
    const p = periodForKey(key, monthStartDay);
    const [y, m] = key.split('-').map(Number);
    const label = new Intl.DateTimeFormat(undefined, { month: 'short' }).format(new Date(y, m - 1, 1));
    out.push({ key, label, amount: sum(all.filter((e) => inPeriod(e, p))) });
  }
  return out;
}

/** Days elapsed in the period (capped at today) — for daily average. */
export function elapsedDays(p: Period, today = todayISO()): number {
  if (today < p.start) return 1;
  const end = today < p.end ? today : p.end;
  return Math.max(1, daysBetweenInclusive(p.start, end));
}

export function daysLeft(p: Period, today = todayISO()): number {
  if (today > p.end) return 0;
  if (today < p.start) return daysBetweenInclusive(p.start, p.end);
  return daysBetweenInclusive(today, p.end);
}
