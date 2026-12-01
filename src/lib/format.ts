const cache = new Map<string, Intl.NumberFormat>();

function getFormatter(currency: string, compact: boolean): Intl.NumberFormat {
  const key = `${currency}|${compact}`;
  let f = cache.get(key);
  if (!f) {
    const locale = currency === 'INR' ? 'en-IN' : undefined;
    try {
      f = new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: compact ? 1 : 2,
        minimumFractionDigits: 0,
        ...(compact ? { notation: 'compact' as const } : {}),
      });
    } catch {
      f = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
    }
    cache.set(key, f);
  }
  return f;
}

export function formatMoney(amount: number, currency: string, compact = false): string {
  return getFormatter(currency, compact).format(amount || 0);
}

export function currencySymbol(currency: string): string {
  try {
    const parts = getFormatter(currency, false).formatToParts(0);
    return parts.find((p) => p.type === 'currency')?.value ?? currency;
  } catch {
    return currency;
  }
}

export const POPULAR_CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD', 'CAD', 'JPY', 'CHF', 'CNY', 'SAR', 'NZD', 'ZAR', 'MYR', 'THB', 'BDT', 'LKR', 'NPR', 'PKR'];

export function allCurrencies(): string[] {
  const intl = Intl as unknown as { supportedValuesOf?: (k: string) => string[] };
  const list = intl.supportedValuesOf ? intl.supportedValuesOf('currency') : [];
  const rest = list.filter((c) => !POPULAR_CURRENCIES.includes(c));
  return [...POPULAR_CURRENCIES, ...rest];
}

export function currencyName(code: string): string {
  try {
    const dn = new Intl.DisplayNames(undefined, { type: 'currency' });
    return dn.of(code) ?? code;
  } catch {
    return code;
  }
}

/** Parse a user-typed or bank-formatted amount: "1,23,456.50", "₹ 120", "(45.00)", "-12". */
export function parseAmount(input: string | number | null | undefined): number | null {
  if (input == null) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  let s = String(input).trim();
  if (!s || s === '-' || s === '--') return null;
  let neg = false;
  if (/^\(.*\)$/.test(s)) {
    neg = true;
    s = s.slice(1, -1);
  }
  s = s.replace(/\b(dr|cr)\.?$/i, '').trim();
  if (s.startsWith('-')) {
    neg = true;
    s = s.slice(1);
  }
  s = s.replace(/[^0-9.,-]/g, '').replace(/,/g, '');
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return neg ? -n : n;
}
