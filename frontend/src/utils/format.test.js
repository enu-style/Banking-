import { formatMoney, formatDateTime, formatDateOnly, initials, humanizeAction, getTzOffset } from './format';

describe('formatMoney', () => {
  test('groups thousands and always shows two decimals', () => {
    expect(formatMoney('12100.00')).toBe('12,100.00 ETB');
    expect(formatMoney('12100.5')).toBe('12,100.50 ETB');
    expect(formatMoney('6500')).toBe('6,500.00 ETB');
    expect(formatMoney('0.07')).toBe('0.07 ETB');
    expect(formatMoney('999')).toBe('999.00 ETB');
    expect(formatMoney('1000000.00')).toBe('1,000,000.00 ETB');
  });

  test('is exact for the largest amount the database can hold (no floating point)', () => {
    expect(formatMoney('9999999999999.99')).toBe('9,999,999,999,999.99 ETB');
  });

  test('can omit or change the currency', () => {
    expect(formatMoney('5.00', null)).toBe('5.00');
    expect(formatMoney('5.00', 'USD')).toBe('5.00 USD');
  });

  test('shows a dash for missing or invalid values', () => {
    expect(formatMoney(null)).toBe('—');
    expect(formatMoney(undefined)).toBe('—');
    expect(formatMoney('')).toBe('—');
    expect(formatMoney('abc')).toBe('—');
    expect(formatMoney('1e5')).toBe('—');
  });

  test('keeps the sign of negative values', () => {
    expect(formatMoney('-1500.25')).toBe('-1,500.25 ETB');
  });
});

describe('other formatters', () => {
  test('initials', () => {
    expect(initials('Abebe Kebede')).toBe('AK');
    expect(initials('System Administrator')).toBe('SA');
    expect(initials('Madonna')).toBe('M');
    expect(initials('  tigist   alemu  ')).toBe('TA');
    expect(initials('')).toBe('?');
    expect(initials(null)).toBe('?');
  });

  test('humanizeAction', () => {
    expect(humanizeAction('LOGIN_SUCCESS')).toBe('Login success');
    expect(humanizeAction('BANKLANG_EXECUTED')).toBe('Banklang executed');
    expect(humanizeAction(undefined)).toBe('');
  });

  test('formatDateTime handles bad input and formats real dates', () => {
    expect(formatDateTime(null)).toBe('—');
    expect(formatDateTime('not a date')).toBe('—');
    expect(formatDateTime('2026-11-25T10:00:00Z')).toMatch(/2026/);
  });

  test('getTzOffset is a whole number of minutes', () => {
    expect(Number.isInteger(getTzOffset())).toBe(true);
  });
});

describe('formatDateOnly', () => {
  test('formats a calendar date without shifting it', () => {
    expect(formatDateOnly('1995-04-12')).toBe('Apr 12, 1995');
    expect(formatDateOnly('2000-01-01')).toBe('Jan 1, 2000');
  });

  test('shows a dash for anything else', () => {
    expect(formatDateOnly(null)).toBe('—');
    expect(formatDateOnly('')).toBe('—');
    expect(formatDateOnly('12/04/1995')).toBe('—');
  });
});
