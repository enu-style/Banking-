'use strict';

const { applyTransaction } = require('../src/services/transaction.service');
const { amount, accountNumber } = require('../src/validators/common.validators');
const { createCustomerSchema, updateCustomerSchema } = require('../src/validators/customer.validators');
const { createAccountSchema, listAccountsQuery, updateStatusSchema } = require('../src/validators/account.validators');
const { moneyOperationSchema } = require('../src/validators/transaction.validators');
const { formatMoney, formatDecimal } = require('../src/utils/money');
const { makeReference } = require('../src/utils/reference');
const { isUniqueViolation } = require('../src/utils/prismaErrors');

// ---------- helpers ----------

// Returns the error a promise rejects with (or null if it resolves)
async function failure(promise) {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  return null;
}

// A fake database transaction that records every write
function fakeTx(accountRow, customer = { fullName: 'Abebe Kebede', customerNumber: 'CUS-0001' }) {
  const calls = { accountUpdates: [], transactions: [], audits: [] };
  return {
    calls,
    $queryRaw: async () => (accountRow ? [accountRow] : []),
    account: {
      update: async (args) => {
        calls.accountUpdates.push(args);
        return {};
      },
    },
    transaction: {
      create: async (args) => {
        calls.transactions.push(args);
        return { id: 'txn-1', status: 'COMPLETED', createdAt: new Date('2026-11-25T10:00:00Z'), ...args.data };
      },
    },
    customer: { findUnique: async () => customer },
    auditLog: {
      create: async (args) => {
        calls.audits.push(args);
        return {};
      },
    },
  };
}

const row = (balance, status = 'ACTIVE') => ({
  id: 'acc-1',
  accountNumber: 'ACC101',
  customerId: 'cus-1',
  accountType: 'SAVINGS',
  currency: 'ETB',
  status,
  balance,
});
const teller = { id: 'user-1', fullName: 'Selam Teller', role: 'TELLER' };
const op = (type, amountText, extra = {}) => ({ type, accountNumber: 'ACC101', amount: amountText, ...extra });

// ---------- money transactions (the core banking rules) ----------

describe('applyTransaction: deposits', () => {
  test('a valid deposit increases the balance and records the transaction', async () => {
    const tx = fakeTx(row('12100.00'));
    const receipt = await applyTransaction(tx, op('DEPOSIT', '2000.00', { description: 'Salary' }), teller);

    expect(receipt.previousBalance).toBe('12100.00');
    expect(receipt.newBalance).toBe('14100.00');
    expect(receipt.amount).toBe('2000.00');
    expect(tx.calls.accountUpdates[0].data.balance).toBe('14100.00');
    expect(tx.calls.transactions).toHaveLength(1);
    expect(tx.calls.transactions[0].data.transactionType).toBe('DEPOSIT');
    expect(tx.calls.transactions[0].data.performedById).toBe('user-1');
    expect(tx.calls.transactions[0].data.previousBalance).toBe('12100.00');
    expect(tx.calls.transactions[0].data.newBalance).toBe('14100.00');
  });

  test('the receipt contains the reference, customer, account and teller', async () => {
    const receipt = await applyTransaction(fakeTx(row('0.00')), op('DEPOSIT', '500.00'), teller);
    expect(receipt.referenceNumber).toMatch(/^TXN-\d{8}-[0-9A-F]{10}$/);
    expect(receipt.customer.fullName).toBe('Abebe Kebede');
    expect(receipt.account.accountNumber).toBe('ACC101');
    expect(receipt.performedBy.fullName).toBe('Selam Teller');
    expect(receipt.status).toBe('COMPLETED');
  });

  test('every transaction writes an audit log entry in the same transaction', async () => {
    const tx = fakeTx(row('100.00'));
    await applyTransaction(tx, op('DEPOSIT', '1.00'), teller);
    expect(tx.calls.audits).toHaveLength(1);
    expect(tx.calls.audits[0].data.action).toBe('DEPOSIT');
    expect(tx.calls.audits[0].data.userId).toBe('user-1');
  });

  test('cents are added exactly (no floating-point drift)', async () => {
    const receipt = await applyTransaction(fakeTx(row('0.10')), op('DEPOSIT', '0.20'), teller);
    expect(receipt.newBalance).toBe('0.30');
  });

  test('a deposit that would exceed the maximum balance is rejected', async () => {
    const tx = fakeTx(row('9999999999999.99'));
    const err = await failure(applyTransaction(tx, op('DEPOSIT', '0.01'), teller));
    expect(err.code).toBe('BALANCE_LIMIT_EXCEEDED');
    expect(tx.calls.accountUpdates).toHaveLength(0);
  });
});

describe('applyTransaction: withdrawals', () => {
  test('a valid withdrawal decreases the balance', async () => {
    const tx = fakeTx(row('12100.00'));
    const receipt = await applyTransaction(tx, op('WITHDRAWAL', '1200.00'), teller);
    expect(receipt.newBalance).toBe('10900.00');
    expect(tx.calls.transactions[0].data.transactionType).toBe('WITHDRAWAL');
  });

  test('withdrawing the exact balance is allowed and leaves zero', async () => {
    const receipt = await applyTransaction(fakeTx(row('500.00')), op('WITHDRAWAL', '500.00'), teller);
    expect(receipt.newBalance).toBe('0.00');
  });

  test('a withdrawal larger than the balance is rejected and changes nothing', async () => {
    const tx = fakeTx(row('500.00'));
    const err = await failure(applyTransaction(tx, op('WITHDRAWAL', '500.01'), teller));
    expect(err.statusCode).toBe(422);
    expect(err.code).toBe('INSUFFICIENT_FUNDS');
    expect(err.message).toContain('500.00');
    expect(tx.calls.accountUpdates).toHaveLength(0);
    expect(tx.calls.transactions).toHaveLength(0);
    expect(tx.calls.audits).toHaveLength(0);
  });
});

describe('applyTransaction: rejected requests', () => {
  test('an unknown account is rejected with 404', async () => {
    const err = await failure(applyTransaction(fakeTx(null), op('DEPOSIT', '10.00'), teller));
    expect(err.statusCode).toBe(404);
  });

  test('a suspended account cannot receive deposits or pay withdrawals', async () => {
    for (const type of ['DEPOSIT', 'WITHDRAWAL']) {
      const tx = fakeTx(row('1000.00', 'SUSPENDED'));
      const err = await failure(applyTransaction(tx, op(type, '10.00'), teller));
      expect(err.code).toBe('ACCOUNT_NOT_ACTIVE');
      expect(tx.calls.accountUpdates).toHaveLength(0);
    }
  });

  test('zero, negative and malformed amounts are rejected even if validation was skipped', async () => {
    for (const bad of ['0.00', '0', '-5.00', 'abc', '1.234', '']) {
      const tx = fakeTx(row('1000.00'));
      const err = await failure(applyTransaction(tx, op('DEPOSIT', bad), teller));
      expect(err.code).toBe('INVALID_AMOUNT');
      expect(tx.calls.accountUpdates).toHaveLength(0);
    }
  });

  test('an invalid transaction type is rejected', async () => {
    const err = await failure(applyTransaction(fakeTx(row('1.00')), op('TRANSFER', '1.00'), teller));
    expect(err.statusCode).toBe(400);
  });
});

// ---------- validators ----------

describe('amount validator', () => {
  const parse = (v) => amount.safeParse(v);

  test('normalizes valid amounts to two decimals', () => {
    expect(parse('2000').data).toBe('2000.00');
    expect(parse(10.5).data).toBe('10.50');
    expect(parse('  7.05 ').data).toBe('7.05');
    expect(parse(0.07).data).toBe('0.07');
  });

  test('rejects zero, negatives, extra decimals, text and exponent notation', () => {
    for (const bad of ['0', 0, '0.00', '-5', -5, '1.234', 'abc', '', '1e3', 1e21, null, undefined]) {
      expect(parse(bad).success).toBe(false);
    }
  });

  test('rejects amounts above the database limit', () => {
    expect(parse('99999999999999999').success).toBe(false);
    expect(parse('9999999999999.99').success).toBe(true);
  });
});

describe('account number validator', () => {
  test('upper-cases and accepts valid BankLang identifiers', () => {
    expect(accountNumber.safeParse(' acc101 ').data).toBe('ACC101');
  });
  test('rejects invalid formats', () => {
    for (const bad of ['AB', '1ACC', 'ACC-101', 'ABCDEFGHIJK', '', "ACC1'; DROP"]) {
      expect(accountNumber.safeParse(bad).success).toBe(false);
    }
  });
});

describe('money operation body', () => {
  test('accepts a valid request and rejects client-supplied balance, user or role fields', () => {
    expect(moneyOperationSchema.safeParse({ accountNumber: 'acc101', amount: 5 }).success).toBe(true);
    expect(moneyOperationSchema.safeParse({ accountNumber: 'ACC101', amount: 5, newBalance: '999999' }).success).toBe(false);
    expect(moneyOperationSchema.safeParse({ accountNumber: 'ACC101', amount: 5, performedById: 'x' }).success).toBe(false);
  });
});

describe('customer validators', () => {
  const valid = { fullName: 'Mulu Tesfaye', phone: '+251911000003' };

  test('accepts a customer without a login', () => {
    expect(createCustomerSchema.safeParse(valid).success).toBe(true);
  });

  test('a password requires an email (creating a login)', () => {
    const r = createCustomerSchema.safeParse({ ...valid, password: 'Customer@12345' });
    expect(r.success).toBe(false);
    expect(r.error.issues[0].path[0]).toBe('email');
    expect(createCustomerSchema.safeParse({ ...valid, password: 'Customer@12345', email: 'm@example.com' }).success).toBe(true);
  });

  test('rejects bad phone numbers and impossible or future birth dates', () => {
    expect(createCustomerSchema.safeParse({ ...valid, phone: 'abc' }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ ...valid, dateOfBirth: '2020-02-31' }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ ...valid, dateOfBirth: '2999-01-01' }).success).toBe(false);
    expect(createCustomerSchema.safeParse({ ...valid, dateOfBirth: '1990-01-20' }).success).toBe(true);
  });

  test('blank optional text becomes null, so a form can clear a field', () => {
    expect(createCustomerSchema.safeParse({ ...valid, address: '  ' }).data.address).toBeNull();
  });

  test('update requires at least one field and rejects unknown fields', () => {
    expect(updateCustomerSchema.safeParse({}).success).toBe(false);
    expect(updateCustomerSchema.safeParse({ phone: '0911000000' }).success).toBe(true);
    expect(updateCustomerSchema.safeParse({ phone: '0911000000', userId: 'x' }).success).toBe(false);
  });
});

describe('account validators', () => {
  const customerId = '6f0c2f0e-2f7a-4b0e-9d0a-3a8f5f0f0a11';

  test('create account needs a valid customer id and type; initial deposit is optional', () => {
    expect(createAccountSchema.safeParse({ customerId, accountType: 'SAVINGS' }).success).toBe(true);
    expect(createAccountSchema.safeParse({ customerId, accountType: 'CURRENT', initialDeposit: 1000 }).data.initialDeposit).toBe('1000.00');
    expect(createAccountSchema.safeParse({ customerId: 'nope', accountType: 'SAVINGS' }).success).toBe(false);
    expect(createAccountSchema.safeParse({ customerId, accountType: 'GOLD' }).success).toBe(false);
    expect(createAccountSchema.safeParse({ customerId, accountType: 'SAVINGS', balance: '999' }).success).toBe(false);
  });

  test('list query applies defaults and caps the page size', () => {
    const d = listAccountsQuery.safeParse({}).data;
    expect(d.page).toBe(1);
    expect(d.limit).toBe(20);
    expect(listAccountsQuery.safeParse({ limit: '500' }).success).toBe(false);
    expect(listAccountsQuery.safeParse({ page: '0' }).success).toBe(false);
    expect(listAccountsQuery.safeParse({ status: 'DELETED' }).success).toBe(false);
  });

  test('status update only allows ACTIVE or SUSPENDED', () => {
    expect(updateStatusSchema.safeParse({ status: 'SUSPENDED', reason: 'Fraud review' }).success).toBe(true);
    expect(updateStatusSchema.safeParse({ status: 'CLOSED' }).success).toBe(false);
  });
});

// ---------- small utilities ----------

describe('utilities', () => {
  test('formatMoney and formatDecimal always give two decimals', () => {
    expect(formatMoney(650000)).toBe('6500.00');
    expect(formatMoney(5)).toBe('0.05');
    expect(formatDecimal('12100')).toBe('12100.00');
    expect(formatDecimal({ toFixed: (n) => (1234.5).toFixed(n) })).toBe('1234.50');
  });

  test('transaction references are unique', () => {
    const refs = new Set(Array.from({ length: 500 }, () => makeReference()));
    expect(refs.size).toBe(500);
  });

  test('isUniqueViolation recognizes a Prisma P2002 on the right field', () => {
    const err = { code: 'P2002', meta: { target: ['accountNumber'] } };
    expect(isUniqueViolation(err, 'accountNumber')).toBe(true);
    expect(isUniqueViolation(err, 'email')).toBe(false);
    expect(isUniqueViolation(new Error('x'), 'email')).toBe(false);
  });
});
