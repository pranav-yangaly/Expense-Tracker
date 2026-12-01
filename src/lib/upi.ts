// Turn noisy bank narrations into readable merchant titles.

const BANK_CODES = new Set([
  'YESB', 'HDFC', 'SBIN', 'ICIC', 'UTIB', 'KKBK', 'PUNB', 'BARB', 'CNRB', 'UBIN', 'IDIB', 'IOBA', 'INDB', 'IDFB',
  'FDRL', 'AIRP', 'PYTM', 'RATN', 'AUBL', 'BKID', 'MAHB', 'CBIN', 'UCBA', 'KARB', 'SIBL', 'JAKA', 'DBSS', 'SCBL',
  'CITI', 'HSBC', 'ESFB', 'FINO', 'IBKL', 'YES BANK', 'YES BANK LIMITED', 'HDFC BANK', 'ICICI BANK', 'AXIS BANK',
  'STATE BANK OF INDIA', 'KOTAK MAHINDRA BANK', 'PAYTM PAYMENTS BANK', 'AIRTEL PAYMENTS BANK', 'SBI', 'AXIS', 'KOTAK', 'ICICI',
]);

const NOISE = new Set([
  'UPI', 'DR', 'CR', 'P2M', 'P2A', 'MOB', 'IMPS', 'NEFT', 'RTGS', 'POS', 'ECOM', 'TPT', 'MMT', 'INB', 'IB', 'BIL',
  'BILLPAY', 'ONL', 'NA', 'NULL', 'PAYMENT', 'PAY', 'PAID', 'COLLECT', 'REQUEST', 'TRANSFER', 'TXN', 'REF', 'UPIINTENT',
  'UPI INTENT', 'SENT', 'PAYMENT FROM PHONE', 'PAYMENT FROM PHONEPE', 'PAY TO', 'ACH', 'NACH', 'DEBIT', 'CREDIT', 'VPS',
]);

const NOISE_PREFIX = /^(payment (from|to|for|via|by)|paid (via|to|using)|sent (from|using|via)|upi (payment|txn)|pay to|txn |ref )/i;
const COMPANY_SUFFIX = /\b(pvt\.?|private|ltd\.?|limited|llp|inc\.?|india|technologies|technology|tech|services|solutions|retail|internet|online|payments?|corp(oration)?|co\.?)\b/gi;

export function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/\b([a-z])/g, (c) => c.toUpperCase())
    .replace(/\s+/g, ' ')
    .trim();
}

function isIFSC(t: string) {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/i.test(t);
}

function isNoise(token: string): boolean {
  const t = token.trim();
  if (!t) return true;
  const up = t.toUpperCase();
  if (NOISE.has(up) || BANK_CODES.has(up)) return true;
  if (/^[\d\sX*]+$/i.test(t)) return true; // refs, masked card numbers
  if (/^\d{4,}[A-Z]*$/i.test(t)) return true;
  if (isIFSC(t)) return true;
  if (/^[A-Z]{4}0[A-Z0-9]+$/i.test(t) && t.length > 8) return true; // IFSC-ish with junk suffix
  if (NOISE_PREFIX.test(t)) return true;
  if (t.length < 2) return true;
  return false;
}

function cleanMerchant(raw: string): string {
  let s = raw.replace(/@.*$/, ''); // VPA → handle part
  s = s.replace(/[._]/g, ' ').replace(COMPANY_SUFFIX, ' ');
  s = s.replace(/(?<=[A-Za-z])\d+\b/g, '').replace(/\d{3,}/g, ' ').replace(/[^A-Za-z0-9&' ]+/g, ' ');
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) s = raw.replace(/@.*$/, '');
  return titleCase(s).slice(0, 40);
}

/**
 * Extract a readable merchant title from a bank narration.
 * e.g. "UPI/DR/123456789012/ZOMATO/YESB/zomato@ybl/Payment" → "Zomato"
 *      "UPI-SWIGGY-SWIGGY8@YBL-YESB0YBLUPI-412345678901-PAYMENT" → "Swiggy"
 */
export function extractMerchant(narration: string): string {
  const raw = (narration || '').trim();
  if (!raw) return 'Unknown';
  const upper = raw.toUpperCase();

  if (/^(ATM|NWD|ATW|CASH ?WDL|CASH WITHDRAWAL)/.test(upper)) return 'ATM Withdrawal';

  const isTransfer = /^(UPI|IMPS|NEFT|RTGS|MMT|BIL|ACH|NACH|POS|ECOM|VPS|IPS|INB)\b/.test(upper) || /[/-]/.test(raw.slice(0, 6));
  if (isTransfer) {
    const tokens = raw.split(/[/\\|]|\s-\s|-(?=\S)/).map((t) => t.trim()).filter(Boolean);
    let vpaFallback: string | null = null;
    for (const tok of tokens) {
      if (tok.includes('@')) {
        if (!vpaFallback) vpaFallback = tok;
        continue;
      }
      // POS strings like "POS 512345XXXXXX1234 AMAZON IN"
      const words = tok.split(/\s+/).filter((w) => !isNoise(w));
      const candidate = words.join(' ');
      if (!isNoise(tok) && candidate && /[A-Za-z]{2,}/.test(candidate)) {
        return cleanMerchant(candidate);
      }
    }
    if (vpaFallback) return cleanMerchant(vpaFallback);
  }

  return cleanMerchant(raw);
}

/** Extract a UTR / reference number from a narration if present. */
export function extractReference(narration: string): string | null {
  if (!narration) return null;
  const twelve = narration.match(/(?<!\d)\d{12}(?!\d)/); // UPI / IMPS RRN
  if (twelve) return twelve[0];
  const neft = narration.match(/\b[A-Z]{4}[NRH]\d{10,}\b/); // NEFT/RTGS UTR e.g. HDFCN12345678901
  if (neft) return neft[0];
  return null;
}

/** Normalized narration used for hashing & keyword matching. */
export function normalizeNarration(s: string): string {
  return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}
