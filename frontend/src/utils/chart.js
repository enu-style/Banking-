export const CHART_COLORS = {
  deposits: '#14B8A6', // teal
  withdrawals: '#142D4E', // navy
  count: '#2563EB', // royal blue
  grid: '#E2E8F0',
  text: '#64748B',
};

/** "2026-11-26" -> "Nov 26" (the date string is already the user's local day) */
export function shortDate(isoDate) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${isoDate}T00:00:00Z`)
  );
}

// The API returns exact strings; a chart needs numbers (display only).
export function toChartData(series) {
  return series.map((day) => ({
    date: day.date,
    label: shortDate(day.date),
    Deposits: Number(day.depositTotal),
    Withdrawals: Number(day.withdrawalTotal),
    Transactions: day.transactionCount,
  }));
}

export const hasActivity = (series) => series.some((day) => day.transactionCount > 0);

/** 1200 -> "1.2K", 3400000 -> "3.4M" */
export function formatCompact(value) {
  const abs = Math.abs(value);
  const trim = (n) => n.toFixed(1).replace(/\.0$/, '');
  if (abs >= 1e9) return `${trim(value / 1e9)}B`;
  if (abs >= 1e6) return `${trim(value / 1e6)}M`;
  if (abs >= 1e3) return `${trim(value / 1e3)}K`;
  return String(value);
}
