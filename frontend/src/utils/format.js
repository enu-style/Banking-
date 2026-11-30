// Display helpers. Money arrives from the API as exact strings ("12100.00").
// It is formatted by string manipulation, never converted to a floating-point number.

/** "12100.5" -> "12,100.50 ETB" */
export function formatMoney(value, currency = 'ETB') {
  if (value === null || value === undefined || value === '') return '—';
  const match = /^(-?)(\d+)(?:\.(\d+))?$/.exec(String(value).trim());
  if (!match) return '—';
  const [, sign, whole, fraction = ''] = match;
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const decimals = `${fraction}00`.slice(0, 2);
  return `${sign}${grouped}.${decimals}${currency ? ` ${currency}` : ''}`;
}

export function formatDateTime(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

export function formatDate(iso) {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

/** "Abebe Kebede" -> "AK" */
export function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  return (words[0][0] + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
}

/** "LOGIN_SUCCESS" -> "Login success" */
export function humanizeAction(action) {
  const text = String(action || '').replace(/_/g, ' ').toLowerCase();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Minutes ahead of UTC (Ethiopia = 180). The API uses it to decide where a day ends. */
export function getTzOffset() {
  return -new Date().getTimezoneOffset() || 0;
}

/** "1995-04-12" -> "Apr 12, 1995", independent of the browser's time zone */
export function formatDateOnly(text) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(text || ''));
  if (!match) return '—';
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeZone: 'UTC' }).format(date);
}
