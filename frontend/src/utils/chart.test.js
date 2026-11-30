import { shortDate, toChartData, hasActivity, formatCompact } from './chart';
import { filenameFromDisposition } from './download';
import { fieldProps } from './forms';

describe('chart helpers', () => {
  test('shortDate formats a local day without time-zone shifts', () => {
    expect(shortDate('2026-11-26')).toBe('Nov 26');
    expect(shortDate('2026-12-01')).toBe('Dec 1');
    expect(shortDate('2026-01-09')).toBe('Jan 9');
  });

  test('toChartData converts the API strings to numbers', () => {
    const data = toChartData([{ date: '2026-11-25', depositTotal: '1500.50', withdrawalTotal: '200.00', depositCount: 1, withdrawalCount: 1, transactionCount: 2 }]);
    expect(data).toEqual([{ date: '2026-11-25', label: 'Nov 25', Deposits: 1500.5, Withdrawals: 200, Transactions: 2 }]);
  });

  test('hasActivity is false when no day has a transaction', () => {
    expect(hasActivity([{ transactionCount: 0 }, { transactionCount: 0 }])).toBe(false);
    expect(hasActivity([{ transactionCount: 0 }, { transactionCount: 3 }])).toBe(true);
    expect(hasActivity([])).toBe(false);
  });

  test('formatCompact', () => {
    expect(formatCompact(0)).toBe('0');
    expect(formatCompact(950)).toBe('950');
    expect(formatCompact(1000)).toBe('1K');
    expect(formatCompact(1250)).toBe('1.3K');
    expect(formatCompact(2500000)).toBe('2.5M');
    expect(formatCompact(3000000000)).toBe('3B');
  });
});

describe('download and form helpers', () => {
  test('filenameFromDisposition reads quoted and unquoted names and falls back', () => {
    expect(filenameFromDisposition('attachment; filename="statement-ACC101.csv"', 'x.csv')).toBe('statement-ACC101.csv');
    expect(filenameFromDisposition('attachment; filename=statement-all.csv', 'x.csv')).toBe('statement-all.csv');
    expect(filenameFromDisposition(undefined, 'x.csv')).toBe('x.csv');
    expect(filenameFromDisposition('inline', 'x.csv')).toBe('x.csv');
  });

  test('fieldProps links a control to its error message', () => {
    expect(fieldProps('email', 'Required')).toEqual({ id: 'email', 'aria-invalid': 'true', 'aria-describedby': 'email-error' });
    expect(fieldProps('email', undefined)).toEqual({ id: 'email', 'aria-invalid': 'false', 'aria-describedby': undefined });
  });
});
