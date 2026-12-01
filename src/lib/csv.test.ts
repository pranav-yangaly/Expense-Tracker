import { describe, expect, it } from 'vitest';
import { detectColumns, detectHeaderRow, isMappingUsable, parseCsvText, rowsToTransactions } from './csv';

const HDFC = `HDFC BANK Ltd.,,,,,,
"Account Branch : KORAMANGALA",,,,,,
"Address : 12 MAIN ROAD",,,,,,
Statement From : 01/03/24 To : 31/03/24,,,,,,
,,,,,,
Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/03/24,UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-406112345678-PAYMENT,0000406112345678,01/03/24,452.00,,10548.00
02/03/24,NEFT CR-ACME CORP-SALARY MAR,N123456789,02/03/24,,50000.00,60548.00
03/03/24,UPI-UBER INDIA-UBER@AXISBANK-UTIB0000000-406312345679-RIDE,0000406312345679,03/03/24,"1,250.50",,59297.50
,,,,,,
STATEMENT SUMMARY :-,,,,,,
Opening Balance,Dr Count,Cr Count,Debits,Credits,Closing Bal,
11000.00,2,1,1702.50,50000.00,59297.50,`;

const KOTAK = `Account Statement
Account No,1234567890
Period,01 Mar 2024 - 31 Mar 2024

Sl. No.,Transaction Date,Description,Chq / Ref No.,Amount,Dr / Cr,Balance
1,05 Mar 2024,UPI/ZOMATO LTD/406512345670/Payment from Phone,UPI-406512345670,320.00,DR,"9,680.00"
2,06 Mar 2024,IMPS/P2A/406612345671/JOHN DOE,,"2,000.00",CR,"11,680.00"`;

const SIGNED = `Date,Description,Amount
2024-03-10,AMAZON PAY INDIA,-999.00
2024-03-11,REFUND AMAZON,250.00`;

describe('CSV header detection', () => {
  it('skips HDFC metadata rows and finds the header', () => {
    const rows = parseCsvText(HDFC);
    const h = detectHeaderRow(rows);
    expect(rows[h][0]).toBe('Date');
    const m = detectColumns(rows[h]);
    expect(m.date).toBe(0);
    expect(m.description).toBe(1);
    expect(m.reference).toBe(2);
    expect(m.debit).toBe(4);
    expect(m.credit).toBe(5);
    expect(isMappingUsable(m)).toBe(true);
  });

  it('detects single Amount + Dr/Cr columns (Kotak style)', () => {
    const rows = parseCsvText(KOTAK);
    const h = detectHeaderRow(rows);
    expect(rows[h][1]).toBe('Transaction Date');
    const m = detectColumns(rows[h]);
    expect(m.amount).toBe(4);
    expect(m.drcr).toBe(5);
    expect(m.debit).toBe(-1);
  });

  it('returns -1 when no header-like row exists', () => {
    expect(detectHeaderRow([['hello', 'world'], ['foo', 'bar']])).toBe(-1);
  });
});

describe('rowsToTransactions', () => {
  it('parses debit/credit columns and ignores summary rows', () => {
    const rows = parseCsvText(HDFC);
    const h = detectHeaderRow(rows);
    const tx = rowsToTransactions(rows, h, detectColumns(rows[h]));
    expect(tx).toHaveLength(3);
    expect(tx[0]).toMatchObject({ date: '2024-03-01', amount: 452, isCredit: false, title: 'Swiggy' });
    expect(tx[1]).toMatchObject({ amount: 50000, isCredit: true });
    expect(tx[2]).toMatchObject({ date: '2024-03-03', amount: 1250.5, title: 'Uber' });
  });

  it('parses Dr/Cr indicator rows', () => {
    const rows = parseCsvText(KOTAK);
    const h = detectHeaderRow(rows);
    const tx = rowsToTransactions(rows, h, detectColumns(rows[h]));
    expect(tx[0]).toMatchObject({ date: '2024-03-05', amount: 320, isCredit: false, title: 'Zomato', reference: 'UPI-406512345670' });
    expect(tx[1]).toMatchObject({ amount: 2000, isCredit: true });
  });

  it('treats negatives as debits in signed amount files', () => {
    const rows = parseCsvText(SIGNED);
    const h = detectHeaderRow(rows);
    expect(h).toBe(0);
    const tx = rowsToTransactions(rows, h, detectColumns(rows[h]));
    expect(tx[0]).toMatchObject({ amount: 999, isCredit: false });
    expect(tx[1]).toMatchObject({ amount: 250, isCredit: true });
  });
});
