'use strict';

/**
 * Example BankLang programs for the compiler page.
 * They are written for the demo database (ACC101..ACC105 exist, ACC105 is
 * suspended). Programs that create accounts get a fresh random name on every
 * call, so they can be run more than once.
 *
 * `expected` says what the compiler should do, and is checked by the tests.
 */

const crypto = require('crypto');

function freshNames(count) {
  const names = new Set();
  while (names.size < count) names.add(`PRG${crypto.randomInt(1000, 10000)}`);
  return [...names];
}

function getExamples() {
  const [a, b] = freshNames(2);

  return [
    {
      id: 'sample-program',
      title: 'Complete sample program',
      category: 'valid',
      description: 'Creates an account, deposits, withdraws and checks the balance. The final balance is 6,500.',
      requiresCustomer: true,
      expected: { success: true },
      source: [`account ${a} = 5000;`, `deposit ${a}, 2000;`, `withdraw ${a}, 500;`, `balance ${a};`].join('\n'),
    },
    {
      id: 'existing-account',
      title: 'Deposit and withdraw on an existing account',
      category: 'valid',
      description: 'Uses the demo account ACC101. The optimizer cannot fold these, because the balance can change at any time.',
      requiresCustomer: false,
      expected: { success: true },
      source: ['deposit ACC101, 2000;', 'withdraw ACC101, 500;', 'balance ACC101;'].join('\n'),
    },
    {
      id: 'optimization-demo',
      title: 'Optimization demo (constant folding and dead code)',
      category: 'valid',
      description: 'Many operations on a new account. Compare the three-address code with the optimized code.',
      requiresCustomer: true,
      expected: { success: true },
      source: [
        `// every value here is known at compile time`,
        `account ${b} = 1000;`,
        `deposit ${b}, 250.50;`,
        `deposit ${b}, 100;`,
        `withdraw ${b}, 50.25;`,
        `balance ${b};`,
      ].join('\n'),
    },
    {
      id: 'error-lexical',
      title: 'Lexical error: invalid character',
      category: 'error',
      description: 'The character @ is not part of BankLang.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'lexical', code: 'INVALID_CHARACTER' },
      source: 'deposit ACC101, 20@0;',
    },
    {
      id: 'error-lexical-identifier',
      title: 'Lexical error: invalid identifier',
      category: 'error',
      description: 'Account identifiers must be 3-10 uppercase letters and digits.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'lexical', code: 'INVALID_IDENTIFIER' },
      source: 'balance acc101;',
    },
    {
      id: 'error-syntax',
      title: 'Syntax error: missing semicolon',
      category: 'error',
      description: 'The first statement does not end with a semicolon.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'syntax', code: 'MISSING_SEMICOLON' },
      source: 'deposit ACC101, 2000\nbalance ACC101;',
    },
    {
      id: 'error-unknown-account',
      title: 'Semantic error: unknown account',
      category: 'error',
      description: 'ZZZ999 does not exist in the database or in the program.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'semantic', code: 'UNKNOWN_ACCOUNT' },
      source: 'deposit ZZZ999, 100;',
    },
    {
      id: 'error-duplicate-account',
      title: 'Semantic error: duplicate account',
      category: 'error',
      description: 'ACC101 already exists.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'semantic', code: 'DUPLICATE_ACCOUNT' },
      source: 'account ACC101 = 100;',
    },
    {
      id: 'error-insufficient-balance',
      title: 'Semantic error: insufficient balance',
      category: 'error',
      description: 'The withdrawal is larger than the balance (overdrafts are not allowed).',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'semantic', code: 'INSUFFICIENT_BALANCE' },
      source: 'withdraw ACC102, 99999999;',
    },
    {
      id: 'error-suspended-account',
      title: 'Semantic error: suspended account',
      category: 'error',
      description: 'ACC105 is suspended, so it cannot receive deposits.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'semantic', code: 'ACCOUNT_NOT_ACTIVE' },
      source: 'deposit ACC105, 10;',
    },
    {
      id: 'error-zero-amount',
      title: 'Semantic error: zero amount',
      category: 'error',
      description: 'Deposits and withdrawals must be greater than zero.',
      requiresCustomer: false,
      expected: { success: false, failedPhase: 'semantic', code: 'NON_POSITIVE_AMOUNT' },
      source: 'deposit ACC101, 0;',
    },
  ];
}

module.exports = { getExamples };
