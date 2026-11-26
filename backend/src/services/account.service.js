'use strict';

const prisma = require('../config/prisma');
const audit = require('./audit.service');
const { applyTransaction, runInTransaction } = require('./transaction.service');
const { notFound, conflict } = require('../utils/AppError');
const { formatDecimal } = require('../utils/money');
const { isUniqueViolation } = require('../utils/prismaErrors');
const { buildPagination } = require('../utils/pagination');

const accountSelect = {
  id: true,
  accountNumber: true,
  accountType: true,
  balance: true,
  currency: true,
  status: true,
  createdAt: true,
  updatedAt: true,
  customer: { select: { id: true, customerNumber: true, fullName: true, userId: true } },
};

function toAccountDto(a) {
  return {
    id: a.id,
    accountNumber: a.accountNumber,
    accountType: a.accountType,
    balance: formatDecimal(a.balance),
    currency: a.currency,
    status: a.status,
    createdAt: a.createdAt,
    customer: a.customer
      ? { id: a.customer.id, customerNumber: a.customer.customerNumber, fullName: a.customer.fullName }
      : undefined,
  };
}

/**
 * Ownership rule: a CUSTOMER can only reach accounts that belong to them.
 * Another customer's account is reported as "not found" (not "forbidden"),
 * so account numbers cannot be probed.
 */
function assertAccess(account, actor) {
  if (actor.role === 'CUSTOMER' && (!account.customer || account.customer.userId !== actor.id)) {
    throw notFound('Account not found');
  }
}

// Next free ACC number: ACC106, ACC107, ... (the highest existing ACC<digits> + 1)
async function nextAccountNumber(tx) {
  const rows = await tx.$queryRaw`
    SELECT COALESCE(MAX(CAST(SUBSTRING("accountNumber" FROM 4) AS INTEGER)), 100) AS max
    FROM accounts
    WHERE "accountNumber" ~ '^ACC[0-9]{1,7}$'`;
  return `ACC${Number(rows[0].max) + 1}`;
}

/**
 * Creates an account inside an existing transaction (also used by the BankLang
 * executor, which supplies its own accountNumber). A non-zero opening balance
 * is recorded as a normal DEPOSIT, so the ledger always explains the balance.
 */
async function createAccountInTx(tx, { customerId, accountType, accountNumber, openingBalance }, actor) {
  const customer = await tx.customer.findUnique({ where: { id: customerId }, select: { id: true } });
  if (!customer) throw notFound('Customer not found');

  const number = accountNumber || (await nextAccountNumber(tx));

  try {
    await tx.account.create({ data: { accountNumber: number, customerId, accountType } });
  } catch (err) {
    if (accountNumber && isUniqueViolation(err, 'accountNumber')) {
      throw conflict(`Account number ${accountNumber} already exists`);
    }
    throw err; // auto-generated number collided: the caller retries
  }

  if (openingBalance && openingBalance !== '0' && openingBalance !== '0.00') {
    await applyTransaction(
      tx,
      { type: 'DEPOSIT', accountNumber: number, amount: openingBalance, description: 'Opening deposit' },
      actor
    );
  }

  await audit.log(
    { userId: actor.id, action: 'ACCOUNT_CREATED', entityType: 'Account', entityId: number, description: `Opened ${accountType} account ${number}` },
    tx
  );

  return tx.account.findUnique({ where: { accountNumber: number }, select: accountSelect });
}

async function createAccount({ customerId, accountType, initialDeposit }, actor) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const account = await runInTransaction((tx) =>
        createAccountInTx(tx, { customerId, accountType, openingBalance: initialDeposit }, actor)
      );
      return toAccountDto(account);
    } catch (err) {
      if (attempt < 5 && isUniqueViolation(err, 'accountNumber')) continue; // two requests picked the same number
      throw err;
    }
  }
}

async function listAccounts({ search, status, accountType, customerId, page, limit }, actor) {
  const filters = [];
  if (status) filters.push({ status });
  if (accountType) filters.push({ accountType });
  if (customerId) filters.push({ customerId });
  if (search) {
    filters.push({
      OR: [
        { accountNumber: { contains: search.toUpperCase() } },
        { customer: { fullName: { contains: search, mode: 'insensitive' } } },
        { customer: { customerNumber: { contains: search, mode: 'insensitive' } } },
      ],
    });
  }
  // A customer only ever sees their own accounts, whatever filters they send.
  if (actor.role === 'CUSTOMER') filters.push({ customer: { userId: actor.id } });

  const where = filters.length ? { AND: filters } : {};
  const [total, rows] = await Promise.all([
    prisma.account.count({ where }),
    prisma.account.findMany({
      where,
      select: accountSelect,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return { items: rows.map(toAccountDto), pagination: buildPagination(total, page, limit) };
}

async function getAccountById(id, actor) {
  const account = await prisma.account.findUnique({ where: { id }, select: accountSelect });
  if (!account) throw notFound('Account not found');
  assertAccess(account, actor);
  return toAccountDto(account);
}

async function getAccountByNumber(accountNumber, actor) {
  const account = await prisma.account.findUnique({ where: { accountNumber }, select: accountSelect });
  if (!account) throw notFound('Account not found');
  assertAccess(account, actor);
  return toAccountDto(account);
}

async function updateStatus(id, { status, reason }, actor) {
  const account = await runInTransaction(async (tx) => {
    const current = await tx.account.findUnique({ where: { id }, select: { id: true, accountNumber: true, status: true } });
    if (!current) throw notFound('Account not found');

    const updated = await tx.account.update({ where: { id }, data: { status }, select: accountSelect });
    await audit.log(
      {
        userId: actor.id,
        action: 'ACCOUNT_STATUS_CHANGED',
        entityType: 'Account',
        entityId: current.accountNumber,
        description: `${current.accountNumber}: ${current.status} -> ${status}${reason ? ` (${reason})` : ''}`,
      },
      tx
    );
    return updated;
  });
  return toAccountDto(account);
}

module.exports = {
  createAccount,
  createAccountInTx,
  listAccounts,
  getAccountById,
  getAccountByNumber,
  updateStatus,
  assertAccess,
  toAccountDto,
};
