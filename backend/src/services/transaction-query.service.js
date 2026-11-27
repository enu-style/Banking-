'use strict';

/**
 * Read-only access to the transaction ledger: history, details, CSV statements.
 * Nothing here changes data. (Money is only ever moved by transaction.service.)
 *
 * Visibility: ADMIN and TELLER see every transaction; a CUSTOMER only sees
 * transactions on their own accounts, enforced in the database query itself.
 */

const prisma = require('../config/prisma');
const audit = require('./audit.service');
const accountService = require('./account.service');
const { AppError, notFound } = require('../utils/AppError');
const { formatDecimal } = require('../utils/money');
const { dayRange } = require('../utils/dates');
const { toCsv } = require('../utils/csv');
const { buildPagination } = require('../utils/pagination');
const { summarizeGroups } = require('../utils/stats');

const EXPORT_LIMIT = 10000;

const transactionSelect = {
  id: true,
  referenceNumber: true,
  transactionType: true,
  amount: true,
  previousBalance: true,
  newBalance: true,
  description: true,
  status: true,
  createdAt: true,
  account: {
    select: {
      id: true,
      accountNumber: true,
      accountType: true,
      currency: true,
      customer: { select: { id: true, customerNumber: true, fullName: true, userId: true } },
    },
  },
  performedBy: { select: { id: true, fullName: true } },
};

function toTransactionDto(t) {
  const customer = t.account.customer;
  return {
    id: t.id,
    referenceNumber: t.referenceNumber,
    transactionType: t.transactionType,
    amount: formatDecimal(t.amount),
    previousBalance: formatDecimal(t.previousBalance),
    newBalance: formatDecimal(t.newBalance),
    description: t.description,
    status: t.status,
    createdAt: t.createdAt,
    account: {
      id: t.account.id,
      accountNumber: t.account.accountNumber,
      accountType: t.account.accountType,
      currency: t.account.currency,
    },
    customer: customer ? { id: customer.id, customerNumber: customer.customerNumber, fullName: customer.fullName } : null,
    performedBy: t.performedBy ? { id: t.performedBy.id, fullName: t.performedBy.fullName } : null,
  };
}

function buildWhere(filters, actor, accountId) {
  const and = [];
  if (accountId) and.push({ accountId });
  if (filters.accountNumber) and.push({ account: { accountNumber: filters.accountNumber } });
  if (filters.type) and.push({ transactionType: filters.type });
  if (filters.status) and.push({ status: filters.status });
  if (filters.reference) and.push({ referenceNumber: { contains: filters.reference, mode: 'insensitive' } });

  const range = dayRange(filters.from, filters.to, filters.tzOffset);
  if (range.gte || range.lt) and.push({ createdAt: range });

  // A customer is always limited to their own accounts, whatever filters they send.
  if (actor.role === 'CUSTOMER') and.push({ account: { customer: { userId: actor.id } } });

  return and.length ? { AND: and } : {};
}

async function listTransactions(filters, actor, { accountId } = {}) {
  const { page, limit } = filters;
  const where = buildWhere(filters, actor, accountId);

  const [total, rows, groups] = await Promise.all([
    prisma.transaction.count({ where }),
    prisma.transaction.findMany({
      where,
      select: transactionSelect,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    // Totals for everything that matches the filters (not just this page)
    prisma.transaction.groupBy({
      by: ['transactionType'],
      where: { AND: [where, { status: 'COMPLETED' }] },
      _sum: { amount: true },
      _count: { _all: true },
    }),
  ]);

  return {
    items: rows.map(toTransactionDto),
    pagination: buildPagination(total, page, limit),
    totals: summarizeGroups(groups),
  };
}

// History of one account. The account is loaded through account.service first,
// which applies the ownership rule (another customer's account -> 404).
async function listForAccount(accountId, filters, actor) {
  await accountService.getAccountById(accountId, actor);
  return listTransactions(filters, actor, { accountId });
}

async function getTransaction(id, actor) {
  const t = await prisma.transaction.findUnique({ where: { id }, select: transactionSelect });
  if (!t || (actor.role === 'CUSTOMER' && (!t.account.customer || t.account.customer.userId !== actor.id))) {
    throw notFound('Transaction not found');
  }
  return toTransactionDto(t);
}

const CSV_COLUMNS = [
  { header: 'Reference', value: (t) => t.referenceNumber },
  { header: 'Date (UTC)', value: (t) => t.createdAt.toISOString() },
  { header: 'Type', value: (t) => t.transactionType },
  { header: 'Account', value: (t) => t.account.accountNumber },
  { header: 'Customer', value: (t) => (t.account.customer ? t.account.customer.fullName : '') },
  { header: 'Amount', value: (t) => formatDecimal(t.amount) },
  { header: 'Currency', value: (t) => t.account.currency },
  { header: 'Balance Before', value: (t) => formatDecimal(t.previousBalance) },
  { header: 'Balance After', value: (t) => formatDecimal(t.newBalance) },
  { header: 'Description', value: (t) => t.description },
  { header: 'Status', value: (t) => t.status },
  { header: 'Performed By', value: (t) => (t.performedBy ? t.performedBy.fullName : '') },
];

// A statement in chronological order (oldest first), as a CSV string.
async function exportCsv(filters, actor) {
  const where = buildWhere(filters, actor);
  const rows = await prisma.transaction.findMany({
    where,
    select: transactionSelect,
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: EXPORT_LIMIT + 1,
  });

  if (rows.length > EXPORT_LIMIT) {
    throw new AppError(
      `This export has more than ${EXPORT_LIMIT} rows. Narrow the date range or choose an account.`,
      422,
      'EXPORT_TOO_LARGE'
    );
  }

  await audit.log({
    userId: actor.id,
    action: 'STATEMENT_EXPORTED',
    entityType: 'Transaction',
    description: `Exported ${rows.length} transactions` +
      `${filters.accountNumber ? ` for ${filters.accountNumber}` : ''}` +
      `${filters.from || filters.to ? ` (${filters.from || 'start'} to ${filters.to || 'today'})` : ''}`,
  });

  // Built only from validated values (account number and dates), so it is safe in a header.
  const filename = ['statement', filters.accountNumber || 'all', filters.from, filters.to].filter(Boolean).join('-') + '.csv';
  return { filename, csv: toCsv(CSV_COLUMNS, rows), rowCount: rows.length };
}

module.exports = {
  listTransactions,
  listForAccount,
  getTransaction,
  exportCsv,
  toTransactionDto,
  transactionSelect,
  EXPORT_LIMIT,
};
