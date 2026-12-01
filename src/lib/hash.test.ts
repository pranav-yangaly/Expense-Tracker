import { describe, expect, it } from 'vitest';
import { baseImportHash, importHashes } from './hash';

describe('importHash', () => {
  it('is deterministic', () => {
    const t = { date: '2024-03-01', amount: 452, narration: 'UPI-SWIGGY-X', reference: null };
    expect(baseImportHash(t)).toBe(baseImportHash({ ...t }));
  });

  it('prefers the reference number when present', () => {
    const a = baseImportHash({ date: '2024-03-01', amount: 452, narration: 'UPI-SWIGGY', reference: '406112345678' });
    const b = baseImportHash({ date: '2024-03-02', amount: 452, narration: 'different text', reference: '0000406112345678' });
    expect(a).toBe(b);
    expect(a.startsWith('rd_')).toBe(true);
  });

  it('normalizes narration whitespace and case for fallback hashes', () => {
    const a = baseImportHash({ date: '2024-03-01', amount: 100, narration: 'Chai  Point / MG Road' });
    const b = baseImportHash({ date: '2024-03-01', amount: 100.0, narration: 'chai point mg road' });
    expect(a).toBe(b);
    expect(a.startsWith('hd_')).toBe(true);
  });

  it('differs for amount, date or direction changes', () => {
    const base = { date: '2024-03-01', amount: 100, narration: 'x' };
    const h = baseImportHash(base);
    expect(baseImportHash({ ...base, amount: 101 })).not.toBe(h);
    expect(baseImportHash({ ...base, date: '2024-03-02' })).not.toBe(h);
    expect(baseImportHash({ ...base, isCredit: true })).not.toBe(h);
  });

  it('ignores all-zero references', () => {
    expect(baseImportHash({ date: '2024-03-01', amount: 1, narration: 'x', reference: '000000' }).startsWith('hd_')).toBe(true);
  });

  it('keeps identical rows in one file distinct but stable', () => {
    const rows = [
      { date: '2024-03-01', amount: 20, narration: 'chai' },
      { date: '2024-03-01', amount: 20, narration: 'chai' },
    ];
    const h1 = importHashes(rows);
    expect(h1[0]).not.toBe(h1[1]);
    expect(importHashes(rows)).toEqual(h1);
  });
});
