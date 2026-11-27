'use strict';

/**
 * Dashboard figures. Everything comes from database queries; nothing is hard-coded.
 *   ADMIN    system-wide totals
 *   TELLER   own work today + branch counts
 *   CUSTOMER own accounts and activity
 * Only COMPLETED transactions are counted.
 */

const prisma = require('../config/prisma');
const { transactionSelect, toTransactionDto } = require('./transaction-query.service');
const { toCents, formatMoney, formatDecimal } = require('../utils/money');
const { dayWindow } = require('../utils/dates');
const { summarizeGroups, bucketDaily, sumSeries } = require('../utils/stats');

const RECENT_COUNT = 8;

const sumGroups = (where) =>
  prisma.transaction.groupBy({
    by: ['transactionType'],
    where: { status: 'COMPLETED', ...where },
    _sum: { amount: true },
    _count: { _all: true },
  });

const recentTransactions = async (where) => {
  const rows = await prisma.transaction.findMany({
    where,
    select: transactionSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    take: RECENT_COUNT,
  });
  return rows.map(toTransactionDto);
};

async function adminSummary({ tzOffset }) {
  const { since: todayStart } = dayWindow(1, tzOffset);

  const [customers, accountGroups, allTime, today, recent, activities, employees] = await Promise.all([
    prisma.customer.count(),
    prisma.account.groupBy({ by: ['status'], _count: { _all: true }, _sum: { balance: true } }),
    sumGroups({}),
    sumGroups({ createdAt: { gte: todayStart } }),
    recentTransactions({}),
    prisma.auditLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: RECENT_COUNT,
      include: { user: { select: { id: true, fullName: true, role: true } } },
    }),
    prisma.user.count({ where: { role: { in: ['ADMIN', 'TELLER'] }, status: 'ACTIVE' } }),
  ]);

  const byStatus = (status) => accountGroups.find((g) => g.status === status);
  const count = (g) => (g ? g._count._all : 0);
  const balance = (g) => (g ? toCents(formatDecimal(g._sum.balance ?? 0)) : 0);

  return {
    role: 'ADMIN',
    totals: {
      customers,
      employees,
      accounts: count(byStatus('ACTIVE')) + count(byStatus('SUSPENDED')),
      activeAccounts: count(byStatus('ACTIVE')),
      suspendedAccounts: count(byStatus('SUSPENDED')),
      totalBalance: formatMoney(balance(byStatus('ACTIVE')) + balance(byStatus('SUSPENDED'))),
      ...summarizeGroups(allTime),
    },
    today: summarizeGroups(today),
    recentTransactions: recent,
    recentActivities: activities.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      description: a.description,
      createdAt: a.createdAt,
      user: a.user ? { id: a.user.id, fullName: a.user.fullName, role: a.user.role } : null,
    })),
  };
}

async function tellerSummary(actor, { tzOffset }) {
  const { since: todayStart } = dayWindow(1, tzOffset);
  const mine = { performedById: actor.id };

  const [customers, activeAccounts, myToday, myAllTime, recent] = await Promise.all([
    prisma.customer.count(),
    prisma.account.count({ where: { status: 'ACTIVE' } }),
    sumGroups({ ...mine, createdAt: { gte: todayStart } }),
    sumGroups(mine),
    recentTransactions(mine),
  ]);

  return {
    role: 'TELLER',
    totals: { customers, activeAccounts },
    today: summarizeGroups(myToday),
    allTime: summarizeGroups(myAllTime),
    recentTransactions: recent,
  };
}

async function customerSummary(actor) {
  const customer = await prisma.customer.findUnique({
    where: { userId: actor.id },
    include: { accounts: { orderBy: { createdAt: 'asc' } } },
  });
  if (!customer) {
    return { role: 'CUSTOMER', accounts: [], totalBalance: '0.00', last30Days: summarizeGroups([]), recentTransactions: [] };
  }

  const ownTransactions = { account: { customerId: customer.id } };
  const { since } = dayWindow(30, 0);
  const [last30, recent] = await Promise.all([
    sumGroups({ ...ownTransactions, createdAt: { gte: since } }),
    recentTransactions(ownTransactions),
  ]);

  const totalCents = customer.accounts.reduce((sum, a) => sum + toCents(formatDecimal(a.balance)), 0);

  return {
    role: 'CUSTOMER',
    customer: { id: customer.id, customerNumber: customer.customerNumber, fullName: customer.fullName },
    accounts: customer.accounts.map((a) => ({
      id: a.id,
      accountNumber: a.accountNumber,
      accountType: a.accountType,
      balance: formatDecimal(a.balance),
      currency: a.currency,
      status: a.status,
    })),
    totalBalance: formatMoney(totalCents),
    last30Days: summarizeGroups(last30),
    recentTransactions: recent,
  };
}

function getSummary(actor, query) {
  if (actor.role === 'ADMIN') return adminSummary(query);
  if (actor.role === 'TELLER') return tellerSummary(actor, query);
  return customerSummary(actor);
}

// Daily deposit/withdrawal series for the charts.
// Teller: own transactions. Customer: own accounts. Admin: everything.
async function getTransactionStatistics({ days, tzOffset }, actor) {
  const { since, dates } = dayWindow(days, tzOffset);

  const scope =
    actor.role === 'TELLER'
      ? { performedById: actor.id }
      : actor.role === 'CUSTOMER'
        ? { account: { customer: { userId: actor.id } } }
        : {};

  const rows = await prisma.transaction.findMany({
    where: { status: 'COMPLETED', createdAt: { gte: since }, ...scope },
    select: { createdAt: true, transactionType: true, amount: true },
    orderBy: { createdAt: 'asc' },
  });

  const series = bucketDaily(rows, dates, tzOffset);
  const totals = sumSeries(series);

  return { days, from: dates[0], to: dates[dates.length - 1], series, totals };
}

module.exports = { getSummary, getTransactionStatistics };
