import { describe, expect, it } from 'vitest';
import { extractMerchant, extractReference } from './upi';
import { categorize } from './categorize';
import { DEFAULT_CATEGORIES } from './defaults';

describe('UPI narration extraction', () => {
  it.each([
    ['UPI/DR/123456789012/ZOMATO/YESB/zomato@ybl/Payment', 'Zomato'],
    ['UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-412345678901-PAYMENT', 'Swiggy'],
    ['UPI/DR/412345678901/SWIGGY LIMITED/HDFC/swiggy@hdfcbank/UPI', 'Swiggy'],
    ['UPI/P2M/412345678901/Uber India Systems Pvt Ltd/UPI/UTIB', 'Uber Systems'],
    ['UPI/412345678901/Payment from PhonePe/flipkart@axisbank/YES BANK LIMITED', 'Flipkart'],
    ['UPI/ZOMATO LTD/406512345670/Payment from Phone', 'Zomato'],
    ['UPI-AIRTEL PAYMENTS-airtelpre@airtel-AIRP0000001-412345678902-RECHARGE', 'Airtel'],
    ['POS 512345XXXXXX1234 AMAZON IN', 'Amazon In'],
    ['ATM WDL 12345 MG ROAD', 'ATM Withdrawal'],
    ['NETFLIX.COM', 'Netflix Com'],
  ])('%s → %s', (input, expected) => {
    expect(extractMerchant(input)).toBe(expected);
  });

  it('falls back to VPA handle', () => {
    expect(extractMerchant('UPI/DR/412345678901/rahul.k99@okicici/SBIN')).toBe('Rahul K');
  });

  it('extracts 12-digit UTR', () => {
    expect(extractReference('UPI/DR/412345678901/ZOMATO/YESB')).toBe('412345678901');
    expect(extractReference('NEFT-HDFCN52024031512345-ACME')).toBe('HDFCN52024031512345');
    expect(extractReference('Coffee at cafe')).toBeNull();
  });
});

describe('keyword categorization', () => {
  it('categorizes common merchants', () => {
    expect(categorize('UPI-SWIGGY-SWIGGY8@YBL', DEFAULT_CATEGORIES)).toBe('food');
    expect(categorize('Ola cabs ride', DEFAULT_CATEGORIES)).toBe('transport');
    expect(categorize('BESCOM bill payment', DEFAULT_CATEGORIES)).toBe('bills');
    expect(categorize('Flipkart', DEFAULT_CATEGORIES)).toBe('shopping');
    expect(categorize('Random stuff', DEFAULT_CATEGORIES)).toBe('other');
  });
  it('does not match short keywords inside other words', () => {
    expect(categorize('Coca Cola store', DEFAULT_CATEGORIES)).toBe('other');
  });
});
