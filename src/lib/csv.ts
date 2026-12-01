import Papa from 'papaparse';
import { normalizeDate } from './dates';
import { parseAmount } from './format';
import { extractMerchant, extractReference } from './upi';

export interface ColumnMapping {
  date: number;
  description: number;
  debit: number; // -1 if absent
  credit: number; // -1 if absent
  amount: number; // -1 if absent (single amount column)
  drcr: number; // -1 if absent (Dr/Cr indicator column)
  reference: number; // -1 if absent
}

export interface ParsedTxn {
  rowIndex: number;
  date: string;
  amount: number; // always positive
  isCredit: boolean;
  narration: string;
  title: string;
  reference: string | null;
}

const H = {
  date: /^(txn |tran |transaction |posting |value )?(date|dt)\.?$|^date$|^txn date|^transaction date|^tran date|^value date|^value dt|^posted date|^booking date/i,
  description: /narration|description|particulars|remarks|details|transaction remarks|merchant|payee|^desc/i,
  debit: /withdrawal|debit|^dr\.?$|^dr amount|paid out|money out|^withdrawals?( amt\.?| amount)?/i,
  credit: /deposit|credit|^cr\.?$|^cr amount|paid in|money in/i,
  amount: /^(txn |transaction )?amount( \(?(inr|rs\.?|₹|usd|eur)\)?)?$|^amt\.?$|^amount$/i,
  drcr: /^(dr ?\/ ?cr|cr ?\/ ?dr|dr\.?\/cr\.?|type|txn type|transaction type|debit\/credit|d\/c|cr\/dr indicator)$/i,
  reference: /ref|chq|cheque|utr|rrn|transaction id|txn id|instrument/i,
  balance: /balance|bal\.?$/i,
};

function cell(v: unknown): string {
  return v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
}

/** Score how much a row looks like a statement header. */
export function headerScore(row: unknown[]): number {
  let score = 0;
  let hasDate = false;
  let hasMoney = false;
  let hasDesc = false;
  for (const raw of row) {
    const c = cell(raw);
    if (!c || c.length > 40) continue;
    if (H.date.test(c)) { hasDate = true; score++; }
    else if (H.description.test(c)) { hasDesc = true; score++; }
    else if (H.debit.test(c) || H.credit.test(c) || H.amount.test(c)) { hasMoney = true; score++; }
    else if (H.balance.test(c) || H.reference.test(c) || H.drcr.test(c)) score++;
  }
  if (!(hasDate && hasMoney)) return 0;
  return score + (hasDesc ? 1 : 0);
}

/** Find the real header row, skipping bank metadata / account summary rows at the top. */
export function detectHeaderRow(rows: unknown[][], scanLimit = 60): number {
  let best = -1;
  let bestScore = 0;
  for (let i = 0; i < Math.min(rows.length, scanLimit); i++) {
    const s = headerScore(rows[i]);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  }
  return bestScore >= 3 ? best : -1;
}

/** Map header names to column indexes. */
export function detectColumns(header: unknown[]): ColumnMapping {
  const m: ColumnMapping = { date: -1, description: -1, debit: -1, credit: -1, amount: -1, drcr: -1, reference: -1 };
  header.forEach((raw, i) => {
    const c = cell(raw);
    if (!c) return;
    if (m.date === -1 && H.date.test(c)) {
      // Prefer the transaction date over value date when both exist
      m.date = i;
      return;
    }
    if (H.balance.test(c)) return;
    if (m.drcr === -1 && H.drcr.test(c)) { m.drcr = i; return; }
    if (m.debit === -1 && H.debit.test(c) && !H.credit.test(c)) { m.debit = i; return; }
    if (m.credit === -1 && H.credit.test(c) && !H.debit.test(c)) { m.credit = i; return; }
    if (m.amount === -1 && H.amount.test(c)) { m.amount = i; return; }
    if (m.description === -1 && H.description.test(c)) { m.description = i; return; }
    if (m.reference === -1 && H.reference.test(c)) { m.reference = i; return; }
  });
  return m;
}

export function isMappingUsable(m: ColumnMapping): boolean {
  return m.date >= 0 && m.description >= 0 && (m.debit >= 0 || m.credit >= 0 || m.amount >= 0);
}

export function parseCsvText(text: string): unknown[][] {
  const res = Papa.parse<unknown[]>(text.replace(/^﻿/, ''), { skipEmptyLines: 'greedy' });
  return res.data as unknown[][];
}

/** Convert data rows into normalized transactions using a mapping. */
export function rowsToTransactions(rows: unknown[][], headerIndex: number, m: ColumnMapping): ParsedTxn[] {
  const data = rows.slice(headerIndex + 1);
  const out: ParsedTxn[] = [];

  // For single-amount statements with no Dr/Cr column: if any negatives exist, negatives are debits;
  // otherwise every row is treated as a debit (typical of card statements).
  let signed = false;
  if (m.amount >= 0 && m.drcr < 0) {
    signed = data.some((r) => {
      const raw = cell(r[m.amount]);
      return (parseAmount(raw) ?? 0) < 0;
    });
  }

  data.forEach((r, idx) => {
    const date = normalizeDate(cell(r[m.date]));
    if (!date) return; // footer / summary / blank rows
    const narration = cell(r[m.description]);
    let amount = 0;
    let isCredit = false;

    if (m.debit >= 0 || m.credit >= 0) {
      const d = m.debit >= 0 ? parseAmount(cell(r[m.debit])) ?? 0 : 0;
      const c = m.credit >= 0 ? parseAmount(cell(r[m.credit])) ?? 0 : 0;
      if (Math.abs(d) > 0) { amount = Math.abs(d); isCredit = false; }
      else if (Math.abs(c) > 0) { amount = Math.abs(c); isCredit = true; }
    } else if (m.amount >= 0) {
      const raw = cell(r[m.amount]);
      const v = parseAmount(raw) ?? 0;
      amount = Math.abs(v);
      if (m.drcr >= 0) {
        const t = cell(r[m.drcr]).toUpperCase();
        isCredit = /^(CR|C|CREDIT|DEP|DEPOSIT)/.test(t);
      } else if (/cr\.?$/i.test(raw)) {
        isCredit = true;
      } else if (/dr\.?$/i.test(raw)) {
        isCredit = false;
      } else if (signed) {
        isCredit = v > 0;
      }
    }
    if (!amount) return;

    const refCell = m.reference >= 0 ? cell(r[m.reference]) : '';
    const reference = (refCell && !/^0+$/.test(refCell) ? refCell : null) ?? extractReference(narration);
    out.push({
      rowIndex: headerIndex + 1 + idx,
      date,
      amount: Math.round(amount * 100) / 100,
      isCredit,
      narration,
      title: extractMerchant(narration),
      reference,
    });
  });
  return out;
}

/** Build a CSV string for export. */
export function toCsv(rows: Record<string, string | number>[]): string {
  return Papa.unparse(rows, { quotes: true });
}
