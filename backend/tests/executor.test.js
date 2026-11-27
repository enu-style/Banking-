'use strict';

const { compile } = require('../src/compiler');
const { getExamples } = require('../src/compiler/examples');
const {
  runProgram,
  markRolledBack,
  matchesPrediction,
  assertProgramSize,
  formatStatement,
  canonicalAmount,
  MAX_EXECUTABLE_STATEMENTS,
} = require('../src/compiler/executor');
const { compileSchema, executeSchema, historyQuery } = require('../src/validators/compiler.validators');

// The demo database: ACC101..ACC105, ACC105 suspended.
const DEMO_ACCOUNTS = [
  { accountNumber: 'ACC101', balance: '12100.00', status: 'ACTIVE' },
  { accountNumber: 'ACC102', balance: '17000.00', status: 'ACTIVE' },
  { accountNumber: 'ACC103', balance: '5800.00', status: 'ACTIVE' },
  { accountNumber: 'ACC104', balance: '3000.00', status: 'ACTIVE' },
  { accountNumber: 'ACC105', balance: '1000.00', status: 'SUSPENDED' },
];

const SAMPLE = 'account ACC200 = 5000;\ndeposit ACC200, 2000;\nwithdraw ACC200, 500;\nbalance ACC200;';

// A fake set of banking functions that records every call.
function fakeDeps({ failOnCall } = {}) {
  const calls = [];
  const balances = new Map();
  let txCounter = 0;
  const fmt = (n) => n.toFixed(2);
  return {
    calls,
    lockAccount: async (tx, n) => calls.push(['lock', n]),
    createAccount: async (tx, args) => {
      calls.push(['createAccount', args]);
      balances.set(args.accountNumber, Number(args.openingBalance));
      return { accountNumber: args.accountNumber, balance: args.openingBalance };
    },
    applyTransaction: async (tx, args) => {
      calls.push(['applyTransaction', args]);
      txCounter += 1;
      if (failOnCall && txCounter === failOnCall) {
        const err = new Error('Insufficient funds: simulated');
        err.code = 'INSUFFICIENT_FUNDS';
        throw err;
      }
      const prev = balances.get(args.accountNumber) ?? 1000;
      const next = args.type === 'DEPOSIT' ? prev + Number(args.amount) : prev - Number(args.amount);
      balances.set(args.accountNumber, next);
      return { referenceNumber: `TXN-${txCounter}`, previousBalance: fmt(prev), newBalance: fmt(next) };
    },
    readBalances: async (tx, numbers) => {
      calls.push(['readBalances', numbers]);
      return numbers.map((n) => ({ accountNumber: n, balance: fmt(balances.get(n) ?? 0) })).sort((a, b) => a.accountNumber.localeCompare(b.accountNumber));
    },
  };
}

function programFor(source, extra = {}) {
  const compiled = compile(source, { existingAccounts: DEMO_ACCOUNTS });
  const ast = compiled.ast;
  return {
    compiled,
    program: {
      ast,
      lockAccounts: compiled.symbolTable.filter((s) => s.origin === 'database').map((s) => s.name),
      accountNumbers: [...new Set(ast.body.map((n) => n.account))],
      customerId: 'cust-1',
      executionId: 'abcdef12-3456-7890-abcd-ef1234567890',
      ...extra,
    },
  };
}

const actor = { id: 'user-1', fullName: 'Selam Teller' };

describe('example programs match what the compiler does', () => {
  const examples = getExamples();

  test('there are valid examples and error examples', () => {
    expect(examples.filter((e) => e.category === 'valid').length).toBeGreaterThan(2);
    expect(examples.filter((e) => e.category === 'error').length).toBeGreaterThan(5);
    expect(new Set(examples.map((e) => e.id)).size).toBe(examples.length);
  });

  test('every valid example compiles successfully on the demo database', () => {
    for (const ex of examples.filter((e) => e.category === 'valid')) {
      const r = compile(ex.source, { existingAccounts: DEMO_ACCOUNTS });
      expect(`${ex.id}: ${r.success}`).toBe(`${ex.id}: true`);
    }
  });

  test('every error example fails in the phase and with the error code it claims', () => {
    for (const ex of examples.filter((e) => e.category === 'error')) {
      const r = compile(ex.source, { existingAccounts: DEMO_ACCOUNTS });
      expect(`${ex.id}: ${r.success}`).toBe(`${ex.id}: false`);
      expect(`${ex.id}: ${r.failedPhase}`).toBe(`${ex.id}: ${ex.expected.failedPhase}`);
      expect(r.errors.some((e) => e.code === ex.expected.code)).toBe(true);
    }
  });

  test('examples that create accounts say so, and all others do not', () => {
    for (const ex of examples) {
      const creates = /^account /m.test(ex.source) && ex.category === 'valid';
      expect(`${ex.id}: ${ex.requiresCustomer}`).toBe(`${ex.id}: ${creates}`);
    }
  });

  test('the sample program ends with a balance of 6,500', () => {
    const ex = examples.find((e) => e.id === 'sample-program');
    expect(compile(ex.source).symbolTable[0].finalBalance).toBe('6500');
  });

  test('generated account names are valid BankLang identifiers and differ between the examples', () => {
    const sample = examples.find((e) => e.id === 'sample-program').source.match(/PRG\d{4}/)[0];
    const demo = examples.find((e) => e.id === 'optimization-demo').source.match(/PRG\d{4}/)[0];
    expect(sample).toMatch(/^[A-Z][A-Z0-9]{2,9}$/);
    expect(sample).not.toBe(demo);
  });
});

describe('executor: running a program', () => {
  test('runs the sample program through the banking functions, in order', async () => {
    const deps = fakeDeps();
    const { program } = programFor(SAMPLE);
    const results = [];
    const outcome = await runProgram({}, program, actor, deps, results);

    expect(results.map((r) => r.status)).toEqual(['OK', 'OK', 'OK', 'OK']);
    expect(results.map((r) => r.type)).toEqual(['account', 'deposit', 'withdraw', 'balance']);
    expect(deps.calls.filter((c) => c[0] === 'createAccount')).toHaveLength(1);
    expect(deps.calls.filter((c) => c[0] === 'applyTransaction').map((c) => c[1].type)).toEqual(['DEPOSIT', 'WITHDRAWAL']);
    expect(outcome.finalBalances).toEqual([{ accountNumber: 'ACC200', balance: '6500.00' }]);
  });

  test('the balance inquiry reports the balance reached at that point', async () => {
    const deps = fakeDeps();
    const { program } = programFor(SAMPLE);
    const outcome = await runProgram({}, program, actor, deps, []);
    expect(outcome.output).toEqual(['ACC200 balance: 6500.00']);
  });

  test('the opening balance is passed as a canonical amount, as the opening deposit', async () => {
    const deps = fakeDeps();
    const { program } = programFor('account ACC200 = 10.5;');
    await runProgram({}, program, actor, deps, []);
    const call = deps.calls.find((c) => c[0] === 'createAccount')[1];
    expect(call.openingBalance).toBe('10.50');
    expect(call.accountNumber).toBe('ACC200');
    expect(call.accountType).toBe('SAVINGS');
    expect(call.customerId).toBe('cust-1');
  });

  test('transactions are linked to the program run and statement line', async () => {
    const deps = fakeDeps();
    const { program } = programFor(SAMPLE);
    await runProgram({}, program, actor, deps, []);
    const deposit = deps.calls.find((c) => c[0] === 'applyTransaction')[1];
    expect(deposit.description).toBe('BankLang abcdef12 line 2');
    expect(deposit.amount).toBe('2000.00');
    expect(deposit.accountNumber).toBe('ACC200');
  });

  test('existing accounts are locked first, in sorted order, before any statement runs', async () => {
    const deps = fakeDeps();
    const { program } = programFor('withdraw ACC103, 10;\ndeposit ACC101, 10;\nwithdraw ACC102, 10;');
    await runProgram({}, program, actor, deps, []);
    const order = deps.calls.map((c) => (c[0] === 'lock' ? `lock:${c[1]}` : c[0]));
    expect(order.slice(0, 3)).toEqual(['lock:ACC101', 'lock:ACC102', 'lock:ACC103']);
    expect(order[3]).toBe('applyTransaction');
  });

  test('accounts created by the program itself are not locked up front', async () => {
    const deps = fakeDeps();
    const { program } = programFor(SAMPLE);
    await runProgram({}, program, actor, deps, []);
    expect(deps.calls.filter((c) => c[0] === 'lock')).toHaveLength(0);
  });

  test('two programs that use the same accounts in opposite orders lock them in the same order', async () => {
    const lockOrder = async (source) => {
      const deps = fakeDeps();
      const { program } = programFor(source);
      await runProgram({}, program, actor, deps, []);
      return deps.calls.filter((c) => c[0] === 'lock').map((c) => c[1]);
    };
    const a = await lockOrder('withdraw ACC101, 1;\nwithdraw ACC102, 1;');
    const b = await lockOrder('withdraw ACC102, 1;\nwithdraw ACC101, 1;');
    expect(a).toEqual(b);
  });
});

describe('executor: failures', () => {
  test('a failing statement stops the program and records its line', async () => {
    const deps = fakeDeps({ failOnCall: 2 }); // the withdrawal on line 3
    const { program } = programFor(SAMPLE);
    const results = [];
    let error = null;
    try {
      await runProgram({}, program, actor, deps, results);
    } catch (e) {
      error = e;
    }
    expect(error.bankLangLine).toBe(3);
    expect(error.code).toBe('INSUFFICIENT_FUNDS');
    expect(results.map((r) => r.status)).toEqual(['OK', 'OK', 'FAILED']);
    expect(deps.calls.filter((c) => c[0] === 'readBalances')).toHaveLength(0); // the balance statement never ran
  });

  test('markRolledBack marks earlier successful statements as undone but keeps the failed one', () => {
    const results = [{ status: 'OK' }, { status: 'OK' }, { status: 'FAILED' }];
    markRolledBack(results);
    expect(results.map((r) => r.status)).toEqual(['ROLLED_BACK', 'ROLLED_BACK', 'FAILED']);
  });

  test('creating accounts without a customer is refused', async () => {
    const { program } = programFor(SAMPLE, { customerId: undefined });
    let error = null;
    try {
      await runProgram({}, program, actor, fakeDeps(), []);
    } catch (e) {
      error = e;
    }
    expect(error.code).toBe('CUSTOMER_REQUIRED');
    expect(error.bankLangLine).toBe(1);
  });
});

describe('executor: helpers', () => {
  test('formatStatement rebuilds each statement', () => {
    const ast = compile(SAMPLE).ast;
    expect(ast.body.map(formatStatement)).toEqual([
      'account ACC200 = 5000;',
      'deposit ACC200, 2000;',
      'withdraw ACC200, 500;',
      'balance ACC200;',
    ]);
  });

  test('amounts are made canonical', () => {
    expect(canonicalAmount('10.5')).toBe('10.50');
    expect(canonicalAmount('2000')).toBe('2000.00');
    expect(canonicalAmount('0.07')).toBe('0.07');
  });

  test('programs longer than the limit are refused', () => {
    const fits = { body: new Array(MAX_EXECUTABLE_STATEMENTS).fill({}) };
    const tooLong = { body: new Array(MAX_EXECUTABLE_STATEMENTS + 1).fill({}) };
    let code = 'none';
    try {
      assertProgramSize(fits);
    } catch (e) {
      code = e.code;
    }
    expect(code).toBe('none');
    code = null;
    try {
      assertProgramSize(tooLong);
    } catch (e) {
      code = e.code;
    }
    expect(code).toBe('PROGRAM_TOO_LONG');
  });

  test('matchesPrediction compares database balances with the compiler prediction', () => {
    const table = [{ name: 'ACC200', finalBalance: '6500' }];
    expect(matchesPrediction([{ accountNumber: 'ACC200', balance: '6500.00' }], table)).toBe(true);
    expect(matchesPrediction([{ accountNumber: 'ACC200', balance: '6499.99' }], table)).toBe(false);
    expect(matchesPrediction([], table)).toBe(false);
  });
});

describe('compiler request validators', () => {
  test('source is required, must be text, and is limited to 10,000 characters', () => {
    expect(compileSchema.safeParse({ source: 'balance ACC101;' }).success).toBe(true);
    expect(compileSchema.safeParse({ source: '' }).success).toBe(false);
    expect(compileSchema.safeParse({}).success).toBe(false);
    expect(compileSchema.safeParse({ source: 123 }).success).toBe(false);
    expect(compileSchema.safeParse({ source: 'a'.repeat(10000) }).success).toBe(true);
    expect(compileSchema.safeParse({ source: 'a'.repeat(10001) }).success).toBe(false);
  });

  test('execute accepts an optional customer id and rejects unknown fields', () => {
    const id = '6f0c2f0e-2f7a-4b0e-9d0a-3a8f5f0f0a11';
    expect(executeSchema.safeParse({ source: 'balance ACC101;' }).success).toBe(true);
    expect(executeSchema.safeParse({ source: 'balance ACC101;', customerId: id }).success).toBe(true);
    expect(executeSchema.safeParse({ source: 'balance ACC101;', customerId: 'nope' }).success).toBe(false);
    expect(executeSchema.safeParse({ source: 'balance ACC101;', skipValidation: true }).success).toBe(false);
  });

  test('history query defaults and filter', () => {
    expect(historyQuery.safeParse({}).data.limit).toBe(20);
    expect(historyQuery.safeParse({ status: 'FAILED' }).success).toBe(true);
    expect(historyQuery.safeParse({ status: 'MAYBE' }).success).toBe(false);
    expect(historyQuery.safeParse({ status: '' }).success).toBe(true);
  });
});
