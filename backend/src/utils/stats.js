'use strict';

const { toCents, formatMoney, formatDecimal } = require('./money');
const { localDateString } = require('./dates');

const cents = (value) => toCents(formatDecimal(value ?? 0));

/**
 * Turns Prisma groupBy output
 *   [{ transactionType, _sum: { amount }, _count: { _all } }]
 * into totals for deposits and withdrawals.
 */
function summarizeGroups(groups) {
  let depositCents = 0;
  let withdrawalCents = 0;
  let depositCount = 0;
  let withdrawalCount = 0;
  for (const g of groups) {
    if (g.transactionType === 'DEPOSIT') {
      depositCents += cents(g._sum.amount);
      depositCount += g._count._all;
    } else if (g.transactionType === 'WITHDRAWAL') {
      withdrawalCents += cents(g._sum.amount);
      withdrawalCount += g._count._all;
    }
  }
  return {
    depositTotal: formatMoney(depositCents),
    depositCount,
    withdrawalTotal: formatMoney(withdrawalCents),
    withdrawalCount,
    volume: formatMoney(depositCents + withdrawalCents),
    count: depositCount + withdrawalCount,
  };
}

/**
 * Groups transactions into one entry per local day. Days without
 * transactions are included with zeros, so charts have no gaps.
 * rows: [{ createdAt: Date, transactionType, amount }]
 */
function bucketDaily(rows, dates, tzOffset = 0) {
  const days = new Map(
    dates.map((date) => [date, { date, depositCents: 0, withdrawalCents: 0, depositCount: 0, withdrawalCount: 0 }])
  );

  for (const row of rows) {
    const day = days.get(localDateString(row.createdAt, tzOffset));
    if (!day) continue;
    if (row.transactionType === 'DEPOSIT') {
      day.depositCents += cents(row.amount);
      day.depositCount += 1;
    } else if (row.transactionType === 'WITHDRAWAL') {
      day.withdrawalCents += cents(row.amount);
      day.withdrawalCount += 1;
    }
  }

  return [...days.values()].map((d) => ({
    date: d.date,
    depositTotal: formatMoney(d.depositCents),
    withdrawalTotal: formatMoney(d.withdrawalCents),
    depositCount: d.depositCount,
    withdrawalCount: d.withdrawalCount,
    transactionCount: d.depositCount + d.withdrawalCount,
  }));
}

/** Totals for a whole daily series (same shape as summarizeGroups). */
function sumSeries(series) {
  let depositCents = 0;
  let withdrawalCents = 0;
  let depositCount = 0;
  let withdrawalCount = 0;
  for (const day of series) {
    depositCents += toCents(day.depositTotal);
    withdrawalCents += toCents(day.withdrawalTotal);
    depositCount += day.depositCount;
    withdrawalCount += day.withdrawalCount;
  }
  return {
    depositTotal: formatMoney(depositCents),
    depositCount,
    withdrawalTotal: formatMoney(withdrawalCents),
    withdrawalCount,
    volume: formatMoney(depositCents + withdrawalCents),
    count: depositCount + withdrawalCount,
  };
}

module.exports = { summarizeGroups, bucketDaily, sumSeries };
