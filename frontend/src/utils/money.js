// Exact money arithmetic on strings, via integer cents.
// The API sends amounts as strings ("12100.00"); these helpers never use floating point.
// (The server is always the authority: these are for previews and quick checks.)

export const MAX_CENTS = 999999999999999; // 9,999,999,999,999.99, the largest amount the database holds

const AMOUNT_RE = /^(\d+)(?:\.(\d{1,2}))?$/;

/** "2000" -> 200000, "10.5" -> 1050. Returns null if the text is not an amount. */
export function toCents(text) {
  const match = AMOUNT_RE.exec(String(text ?? '').trim());
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] || '').padEnd(2, '0'));
}

/** 650050 -> "6500.50" */
export function fromCents(cents) {
  const sign = cents < 0 ? '-' : '';
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, '0')}`;
}

/** A positive amount with at most 2 decimals that the database can store. */
export function isValidAmount(text) {
  const cents = toCents(text);
  return cents !== null && cents > 0 && cents <= MAX_CENTS;
}

/** "10.5" -> "10.50" */
export function normalizeAmount(text) {
  return fromCents(toCents(text));
}

export const addMoney = (a, b) => fromCents(toCents(a) + toCents(b));
export const subtractMoney = (a, b) => fromCents(toCents(a) - toCents(b));

/** -1, 0 or 1 */
export const compareMoney = (a, b) => Math.sign(toCents(a) - toCents(b));
