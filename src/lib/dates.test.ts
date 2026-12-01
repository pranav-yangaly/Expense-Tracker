import { describe, expect, it } from 'vitest';
import { collectDueDates, nextDueDate, normalizeDate, periodForKey, periodKeyForDate } from './dates';

describe('normalizeDate', () => {
  it.each([
    ['05/03/24', '2024-03-05'],
    ['05/03/2024', '2024-03-05'],
    ['05-03-2024', '2024-03-05'],
    ['5.3.2024', '2024-03-05'],
    ['2024-03-05', '2024-03-05'],
    ['2024/3/5', '2024-03-05'],
    ['05 Mar 2024', '2024-03-05'],
    ['05-MAR-24', '2024-03-05'],
    ['5 March 2024', '2024-03-05'],
    ['Mar 5, 2024', '2024-03-05'],
    ['05/03/2024 10:22:11', '2024-03-05'],
    ['29/02/2024', '2024-02-29'],
  ])('%s → %s', (input, expected) => {
    expect(normalizeDate(input)).toBe(expected);
  });

  it.each(['', 'Opening Balance', '31/02/2024', '32/01/2024', '13/13/2024', null])('rejects %s', (input) => {
    expect(normalizeDate(input as string)).toBeNull();
  });
});

describe('recurring next-due-date math', () => {
  it('advances weekly by 7 days across month boundaries', () => {
    expect(nextDueDate('2024-01-29', 'weekly')).toBe('2024-02-05');
  });
  it('clamps monthly to month end and recovers with anchor day', () => {
    expect(nextDueDate('2024-01-31', 'monthly', 31)).toBe('2024-02-29');
    expect(nextDueDate('2024-02-29', 'monthly', 31)).toBe('2024-03-31');
    expect(nextDueDate('2023-01-31', 'monthly', 31)).toBe('2023-02-28');
  });
  it('handles yearly leap days', () => {
    expect(nextDueDate('2024-02-29', 'yearly', 29)).toBe('2025-02-28');
    expect(nextDueDate('2025-02-28', 'yearly', 29)).toBe('2026-02-28');
    expect(nextDueDate('2027-02-28', 'yearly', 29)).toBe('2028-02-29');
  });
  it('rolls over December', () => {
    expect(nextDueDate('2024-12-15', 'monthly')).toBe('2025-01-15');
  });
  it('collects all missed due dates up to today', () => {
    const r = collectDueDates('2024-01-10', 'monthly', '2024-04-09', 10);
    expect(r.due).toEqual(['2024-01-10', '2024-02-10', '2024-03-10']);
    expect(r.next).toBe('2024-04-10');
  });
  it('returns nothing when not yet due', () => {
    expect(collectDueDates('2024-05-01', 'weekly', '2024-04-30').due).toEqual([]);
  });
});

describe('budget periods with custom month start day', () => {
  it('computes period range', () => {
    const p = periodForKey('2024-01', 25);
    expect(p.start).toBe('2024-01-25');
    expect(p.end).toBe('2024-02-24');
  });
  it('maps a date to its period key', () => {
    expect(periodKeyForDate('2024-03-10', 25)).toBe('2024-02');
    expect(periodKeyForDate('2024-03-25', 25)).toBe('2024-03');
    expect(periodKeyForDate('2024-01-05', 10)).toBe('2023-12');
    expect(periodKeyForDate('2024-01-05', 1)).toBe('2024-01');
  });
});
