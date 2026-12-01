import type { Category } from './types';
import { normalizeNarration } from './upi';

/** Match the longest keyword across categories; falls back to the "other" category. */
export function categorize(text: string, categories: Category[], fallbackId = 'other'): string {
  const hay = ` ${normalizeNarration(text)} `;
  const compact = hay.replace(/\s/g, '');
  let best: { id: string; len: number } | null = null;
  for (const c of categories) {
    for (const kw of c.keywords || []) {
      const k = normalizeNarration(kw);
      if (!k) continue;
      // Short keywords must match whole words ("ola" ≠ "coca cola"); longer ones may prefix-match ("amazonpay").
      const hit =
        k.length < 4
          ? hay.includes(` ${k} `)
          : hay.includes(` ${k}`) || (k.length >= 5 && compact.includes(k.replace(/\s/g, '')));
      if (hit && (!best || k.length > best.len)) best = { id: c.id, len: k.length };
    }
  }
  if (best) return best.id;
  return categories.find((c) => c.id === fallbackId)?.id ?? categories[categories.length - 1]?.id ?? fallbackId;
}

/** Keyword to remember for a merchant title (lowercase, first meaningful word(s)). */
export function merchantKeyword(title: string): string {
  const n = normalizeNarration(title);
  return n.split(' ').filter((w) => w.length > 2).slice(0, 2).join(' ') || n;
}
