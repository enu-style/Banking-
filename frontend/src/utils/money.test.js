import { toCents, fromCents, isValidAmount, normalizeAmount, addMoney, subtractMoney, compareMoney, MAX_CENTS } from './money';

describe('money arithmetic (exact, in cents)', () => {
  test('toCents and fromCents', () => {
    expect(toCents('2000')).toBe(200000);
    expect(toCents('10.5')).toBe(1050);
    expect(toCents(' 0.07 ')).toBe(7);
    expect(toCents('abc')).toBeNull();
    expect(toCents('1.234')).toBeNull();
    expect(toCents('')).toBeNull();
    expect(toCents(null)).toBeNull();
    expect(fromCents(650050)).toBe('6500.50');
    expect(fromCents(5)).toBe('0.05');
    expect(fromCents(-150)).toBe('-1.50');
  });

  test('addition and subtraction are exact (no floating-point drift)', () => {
    expect(addMoney('0.10', '0.20')).toBe('0.30');
    expect(addMoney('12100.00', '2000')).toBe('14100.00');
    expect(subtractMoney('1300.50', '200')).toBe('1100.50');
    expect(subtractMoney('100.00', '100.01')).toBe('-0.01');
    expect(addMoney('9999999999999.98', '0.01')).toBe('9999999999999.99');
  });

  test('compareMoney', () => {
    expect(compareMoney('10.00', '9.99')).toBe(1);
    expect(compareMoney('10', '10.00')).toBe(0);
    expect(compareMoney('1.5', '2')).toBe(-1);
  });

  test('isValidAmount: positive, at most 2 decimals, within the database limit', () => {
    for (const ok of ['1', '0.01', '2000.50', '9999999999999.99']) expect(isValidAmount(ok)).toBe(true);
    for (const bad of ['0', '0.00', '-5', '1.234', 'abc', '', '1e3', '99999999999999999']) expect(isValidAmount(bad)).toBe(false);
    expect(MAX_CENTS).toBe(999999999999999);
  });

  test('normalizeAmount', () => {
    expect(normalizeAmount('10.5')).toBe('10.50');
    expect(normalizeAmount('2000')).toBe('2000.00');
  });
});
