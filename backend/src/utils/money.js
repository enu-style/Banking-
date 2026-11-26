'use strict';

// Money is handled as integer cents to avoid floating-point errors.
// MAX_CENTS matches the database column Decimal(15,2): 9,999,999,999,999.99
const MAX_CENTS = 999999999999999;

const AMOUNT_RE = /^(\d+)(?:\.(\d{1,2}))?$/;

/**
 * "2000" -> 200000, "10.5" -> 1050.
 * Returns null if the text is not a valid amount, and Infinity if the
 * amount is larger than the database can store.
 */
function toCents(text) {
  const m = AMOUNT_RE.exec(String(text));
  if (!m) return null;
  const frac = (m[2] || '').padEnd(2, '0');
  const big = BigInt(m[1]) * 100n + BigInt(frac);
  return big > BigInt(MAX_CENTS) ? Infinity : Number(big);
}

/** 650000 -> "6500", 650050 -> "6500.50"  (compact form used by the compiler) */
function fromCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = abs % 100;
  return frac === 0
    ? `${sign}${whole}`
    : `${sign}${whole}.${String(frac).padStart(2, '0')}`;
}

/** 650000 -> "6500.00"  (always 2 decimals; used by the API and receipts) */
function formatMoney(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** Formats a database value (Prisma Decimal, string or number) as "1234.50". */
function formatDecimal(value) {
  if (value !== null && value !== undefined && typeof value.toFixed === 'function') {
    return value.toFixed(2);
  }
  return formatMoney(toCents(String(value)));
}

module.exports = { MAX_CENTS, toCents, fromCents, formatMoney, formatDecimal };
