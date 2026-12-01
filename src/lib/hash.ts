import { normalizeNarration } from './upi';

/** cyrb53 — fast, deterministic 53-bit string hash (sync, works offline). */
export function cyrb53(str: string, seed = 0): string {
  let h1 = 0xdeadbeef ^ seed;
  let h2 = 0x41c6ce57 ^ seed;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return n.toString(16).padStart(14, '0');
}

export interface HashInput {
  date: string;
  amount: number;
  narration: string;
  reference?: string | null;
  isCredit?: boolean;
}

function cleanRef(ref?: string | null): string | null {
  if (!ref) return null;
  const r = String(ref).trim().replace(/^0+/, '');
  if (r.length < 6 || /^[0\s-]*$/.test(r)) return null;
  return r.toUpperCase();
}

/** Base import hash: prefer the UTR/reference, otherwise date + amount + normalized narration. */
export function baseImportHash(t: HashInput): string {
  const dir = t.isCredit ? 'c' : 'd';
  const amt = Math.abs(t.amount).toFixed(2);
  const ref = cleanRef(t.reference);
  if (ref) return `r${dir}_${cyrb53(`${ref}|${amt}`)}`;
  return `h${dir}_${cyrb53(`${t.date}|${amt}|${normalizeNarration(t.narration)}`)}`;
}

/**
 * Hash a list of rows; identical non-referenced rows within one file
 * (e.g. two ₹20 chai payments on the same day) get an occurrence suffix
 * so they stay distinct but remain stable on re-import.
 */
export function importHashes(rows: HashInput[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = baseImportHash(r);
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return n === 0 ? base : `${base}_${n}`;
  });
}
