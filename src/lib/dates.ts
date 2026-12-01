import type { Frequency } from './types';

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
  january: 1, february: 2, march: 3, april: 4, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

const pad = (n: number) => String(n).padStart(2, '0');

export function toISO(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`;
}

export function daysInMonth(y: number, m: number): number {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function isValidYMD(y: number, m: number, d: number): boolean {
  return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}

/** Local "today" as YYYY-MM-DD (not UTC, so it matches the user's calendar). */
export function todayISO(now: Date = new Date()): string {
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

export function parseISO(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

function expandYear(y: number): number {
  if (y >= 100) return y;
  return y >= 70 ? 1900 + y : 2000 + y;
}

/**
 * Normalize common bank-statement date formats to YYYY-MM-DD.
 * Supports DD/MM/YY, DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, YYYY-MM-DD, YYYY/MM/DD,
 * DD MMM YYYY, DD-MMM-YY, DD MMM, YYYY (with optional trailing time).
 * Returns null when the value is not a recognizable date.
 */
export function normalizeDate(input: string | null | undefined): string | null {
  if (input == null) return null;
  let s = String(input).trim().replace(/\s+/g, ' ');
  if (!s) return null;
  // Strip trailing time portion e.g. "12/03/2024 10:22:11" or "2024-03-12T10:00"
  s = s.replace(/[T ]\d{1,2}:\d{2}(:\d{2})?(\s?[AP]M)?$/i, '').trim();

  let m: RegExpMatchArray | null;

  // YYYY-MM-DD or YYYY/MM/DD
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) {
    const y = +m[1], mo = +m[2], d = +m[3];
    return isValidYMD(y, mo, d) ? toISO(y, mo, d) : null;
  }

  // DD/MM/YY(YY), DD-MM-YY(YY), DD.MM.YY(YY)  (Indian banks are day-first)
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})$/))) {
    const d = +m[1], mo = +m[2], y = expandYear(+m[3]);
    return isValidYMD(y, mo, d) ? toISO(y, mo, d) : null;
  }

  // DD MMM YYYY, DD-MMM-YY, DD/MMM/YYYY, DD MMM, YYYY
  if ((m = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3,9})[-/ ,]+(\d{2}|\d{4})$/))) {
    const mo = MONTHS[m[2].toLowerCase()];
    const d = +m[1], y = expandYear(+m[3]);
    return mo && isValidYMD(y, mo, d) ? toISO(y, mo, d) : null;
  }

  // MMM DD, YYYY
  if ((m = s.match(/^([A-Za-z]{3,9})[ -](\d{1,2}),?[ -](\d{4})$/))) {
    const mo = MONTHS[m[1].toLowerCase()];
    const d = +m[2], y = +m[3];
    return mo && isValidYMD(y, mo, d) ? toISO(y, mo, d) : null;
  }

  return null;
}

export function addDays(iso: string, days: number): string {
  const { y, m, d } = parseISO(iso);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toISO(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

/** Add months, clamping to the last valid day; `anchorDay` prevents drift after short months. */
export function addMonths(iso: string, months: number, anchorDay?: number): string {
  const { y, m, d } = parseISO(iso);
  const total = y * 12 + (m - 1) + months;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  const want = anchorDay ?? d;
  return toISO(ny, nm, Math.min(want, daysInMonth(ny, nm)));
}

/** Next due date for a recurring rule after `iso`. */
export function nextDueDate(iso: string, frequency: Frequency, anchorDay?: number): string {
  switch (frequency) {
    case 'weekly':
      return addDays(iso, 7);
    case 'monthly':
      return addMonths(iso, 1, anchorDay);
    case 'yearly':
      return addMonths(iso, 12, anchorDay);
  }
}

/** All due dates <= today starting at `start`, plus the following next due date. */
export function collectDueDates(
  start: string,
  frequency: Frequency,
  today: string,
  anchorDay?: number,
  max = 500,
): { due: string[]; next: string } {
  const due: string[] = [];
  let cur = start;
  while (cur <= today && due.length < max) {
    due.push(cur);
    cur = nextDueDate(cur, frequency, anchorDay);
  }
  return { due, next: cur };
}

export interface Period {
  key: string; // YYYY-MM (the month the period starts in)
  start: string; // inclusive
  end: string; // inclusive
  label: string;
}

/** Budget period for a "month key" honoring a custom month start day (1–28). */
export function periodForKey(key: string, monthStartDay = 1): Period {
  const [y, m] = key.split('-').map(Number);
  const start = toISO(y, m, monthStartDay);
  const end = addDays(addMonths(start, 1), -1);
  const fmt = new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' });
  const monthName = fmt.format(new Date(y, m - 1, 1));
  let label = monthName;
  if (monthStartDay !== 1) {
    const f2 = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
    const s = parseISO(start), e = parseISO(end);
    label = `${f2.format(new Date(s.y, s.m - 1, s.d))} – ${f2.format(new Date(e.y, e.m - 1, e.d))}`;
  }
  return { key, start, end, label };
}

/** Period key that contains the given date. */
export function periodKeyForDate(iso: string, monthStartDay = 1): string {
  const { y, m, d } = parseISO(iso);
  if (d >= monthStartDay) return `${y}-${pad(m)}`;
  const prev = addMonths(toISO(y, m, 1), -1);
  return prev.slice(0, 7);
}

export function shiftPeriodKey(key: string, delta: number): string {
  return addMonths(`${key}-01`, delta).slice(0, 7);
}

export function daysBetweenInclusive(a: string, b: string): number {
  const pa = parseISO(a), pb = parseISO(b);
  const ms = Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d);
  return Math.round(ms / 86400000) + 1;
}

export function friendlyDate(iso: string, today = todayISO()): string {
  if (iso === today) return 'Today';
  if (iso === addDays(today, -1)) return 'Yesterday';
  const { y, m, d } = parseISO(iso);
  const sameYear = y === parseISO(today).y;
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
  }).format(new Date(y, m - 1, d));
}
