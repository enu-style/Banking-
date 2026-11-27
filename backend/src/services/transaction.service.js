'use strict';

/**
 * The ONLY place where account balances change.
 *
 * Deposits and withdrawals from the API, and (in a later phase) the BankLang
 * executor, all go through applyTransaction(), so there is one set of rules.
 *
 * Concurrency safety, in three layers:
 *   1. The account row is locked with SELECT ... FOR UPDATE inside a database
 *      transaction, so two requests for the same account run one after the other.
 *   2. The balance is checked AFTER the lock, so the check sees the latest value.
 *   3. The database itself rejects a negative balance (CHECK constraint).
 *
 * The balance update, the transaction record and the audit log are written in
 * ONE database transaction: either all of them are saved or none are.
 */

const audit = require('./audit.service');
const { AppError, notFound } = require('../utils/AppError');
const { toCents, formatMoney, MAX_CENTS } = require('../utils/money');
const { makeReference } = require('../utils/reference');

const TX_OPTIONS = { maxWait: 5000, timeout: 10000 };

/** Locks one account row until the surrounding transaction ends. */
async function lockAccount(tx, accountNumber) {
  const rows = await tx.$queryRaw`
    SELECT id, "accountNumber", "customerId", "accountType", currency, status,
           balance::text AS balance
    FROM accounts
    WHERE "accountNumber" = ${accountNumber}
    FOR UPDATE`;
  return rows[0] || null;
}

/**
 * Applies one deposit or withdrawal inside an existing database transaction `tx`.
 * `amount` is a validated string such as "2000.00".
 * Returns a receipt.
 */
async function applyTransaction(tx, { type, accountNumber, amount, description }, actor) {
  if (type !== 'DEPOSIT' && type !== 'WITHDRAWAL') {
    throw new AppError('Invalid transaction type', 400, 'BAD_REQUEST');
  }

  const amountCents = toCents(amount);
  if (amountCents === null || amountCents === Infinity || amountCents <= 0) {
    throw new AppError('Amount must be greater than zero', 400, 'INVALID_AMOUNT');
  }

  // 1. Lock the account row
  const account = await lockAccount(tx, accountNumber);
  if (!account) throw notFound(`Account ${accountNumber} was not found`);

  // 2. Business rules, checked against the locked (latest) balance
  if (account.status !== 'ACTIVE') {
    throw new AppError(`Account ${accountNumber} is ${account.status} and cannot process transactions`, 422, 'ACCOUNT_NOT_ACTIVE');
  }

  const previousCents = toCents(account.balance);
  const newCents = type === 'DEPOSIT' ? previousCents + amountCents : previousCents - amountCents;

  if (newCents < 0) {
    throw new AppError(
      `Insufficient funds: available balance is ${formatMoney(previousCents)}, requested ${formatMoney(amountCents)}`,
      422,
      'INSUFFICIENT_FUNDS'
    );
  }
  if (newCents > MAX_CENTS) {
    throw new AppError('This deposit would exceed the maximum allowed balance', 422, 'BALANCE_LIMIT_EXCEEDED');
  }

  const previousBalance = formatMoney(previousCents);
  const newBalance = formatMoney(newCents);

  // 3. Write balance, transaction record and audit log together
  await tx.account.update({ where: { id: account.id }, data: { balance: newBalance } });

  const record = await tx.transaction.create({
    data: {
      referenceNumber: makeReference(),
      accountId: account.id,
      performedById: actor.id,
      transactionType: type,
      amount: formatMoney(amountCents),
      previousBalance,
      newBalance,
      description: description || null,
    },
  });

  await audit.log(
    {
      userId: actor.id,
      action: type,
      entityType: 'Transaction',
      entityId: record.id,
      description: `${type} of ${formatMoney(amountCents)} ${account.currency} on ${accountNumber} (${record.referenceNumber})`,
    },
    tx
  );

  const customer = await tx.customer.findUnique({
    where: { id: account.customerId },
    select: { fullName: true, customerNumber: true },
  });

  return {
    id: record.id,
    referenceNumber: record.referenceNumber,
    transactionType: type,
    amount: formatMoney(amountCents),
    previousBalance,
    newBalance,
    description: description || null,
    status: record.status,
    createdAt: record.createdAt,
    account: { accountNumber, accountType: account.accountType, currency: account.currency },
    customer: customer ? { fullName: customer.fullName, customerNumber: customer.customerNumber } : null,
    performedBy: { id: actor.id, fullName: actor.fullName },
  };
}

function runInTransaction(fn) {
  const prisma = require('../config/prisma');
  return prisma.$transaction(fn, TX_OPTIONS);
}

const deposit = (input, actor) =>
  runInTransaction((tx) => applyTransaction(tx, { ...input, type: 'DEPOSIT' }, actor));

const withdraw = (input, actor) =>
  runInTransaction((tx) => applyTransaction(tx, { ...input, type: 'WITHDRAWAL' }, actor));

module.exports = { deposit, withdraw, applyTransaction, lockAccount, runInTransaction, TX_OPTIONS };
