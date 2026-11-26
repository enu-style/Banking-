'use strict';

const bcrypt = require('bcrypt');
const env = require('../config/env');
const prisma = require('../config/prisma');
const audit = require('./audit.service');
const { runInTransaction } = require('./transaction.service');
const { notFound, conflict } = require('../utils/AppError');
const { formatDecimal } = require('../utils/money');
const { isUniqueViolation } = require('../utils/prismaErrors');
const { buildPagination } = require('../utils/pagination');

function toCustomerDto(c) {
  const dto = {
    id: c.id,
    customerNumber: c.customerNumber,
    fullName: c.fullName,
    email: c.email,
    phone: c.phone,
    address: c.address,
    dateOfBirth: c.dateOfBirth ? c.dateOfBirth.toISOString().slice(0, 10) : null,
    hasLogin: Boolean(c.userId),
    createdAt: c.createdAt,
  };
  if (c._count) dto.accountCount = c._count.accounts;
  if (c.accounts) {
    dto.accounts = c.accounts.map((a) => ({
      id: a.id,
      accountNumber: a.accountNumber,
      accountType: a.accountType,
      balance: formatDecimal(a.balance),
      currency: a.currency,
      status: a.status,
    }));
  }
  return dto;
}

const withAccounts = {
  accounts: {
    select: { id: true, accountNumber: true, accountType: true, balance: true, currency: true, status: true },
    orderBy: { createdAt: 'asc' },
  },
};

// Next customer number: CUS-0004, CUS-0005, ...
async function nextCustomerNumber(tx) {
  const rows = await tx.$queryRaw`
    SELECT COALESCE(MAX(CAST(SUBSTRING("customerNumber" FROM 5) AS INTEGER)), 0) AS max
    FROM customers
    WHERE "customerNumber" ~ '^CUS-[0-9]{1,10}$'`;
  return `CUS-${String(Number(rows[0].max) + 1).padStart(4, '0')}`;
}

/**
 * Registers a customer. If a password is supplied, a CUSTOMER login is created
 * in the same database transaction and linked to the customer record.
 */
async function createCustomer({ password, ...profile }, actor) {
  if (password) {
    const taken = await prisma.user.findUnique({ where: { email: profile.email }, select: { id: true } });
    if (taken) throw conflict('A user with this email already exists');
  }
  // Hash before opening the transaction: bcrypt is slow and must not hold locks.
  const passwordHash = password ? await bcrypt.hash(password, env.BCRYPT_ROUNDS) : null;

  for (let attempt = 1; ; attempt += 1) {
    try {
      const customer = await runInTransaction(async (tx) => {
        const customerNumber = await nextCustomerNumber(tx);

        let userId = null;
        if (passwordHash) {
          const user = await tx.user.create({
            data: { fullName: profile.fullName, email: profile.email, passwordHash, role: 'CUSTOMER' },
          });
          userId = user.id;
        }

        const created = await tx.customer.create({
          data: {
            customerNumber,
            userId,
            fullName: profile.fullName,
            phone: profile.phone,
            email: profile.email ?? null,
            address: profile.address ?? null,
            dateOfBirth: profile.dateOfBirth ?? null,
          },
        });

        await audit.log(
          {
            userId: actor.id,
            action: 'CUSTOMER_CREATED',
            entityType: 'Customer',
            entityId: created.id,
            description: `Registered customer ${customerNumber} (${profile.fullName})${userId ? ' with login' : ''}`,
          },
          tx
        );
        return created;
      });
      return toCustomerDto(customer);
    } catch (err) {
      if (attempt < 5 && isUniqueViolation(err, 'customerNumber')) continue; // two requests picked the same number
      if (isUniqueViolation(err, 'email')) throw conflict('A user with this email already exists');
      throw err;
    }
  }
}

async function listCustomers({ search, page, limit }) {
  const where = search
    ? {
        OR: [
          { fullName: { contains: search, mode: 'insensitive' } },
          { customerNumber: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search } },
        ],
      }
    : {};

  const [total, rows] = await Promise.all([
    prisma.customer.count({ where }),
    prisma.customer.findMany({
      where,
      include: { _count: { select: { accounts: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return { items: rows.map(toCustomerDto), pagination: buildPagination(total, page, limit) };
}

async function getCustomer(id, actor) {
  const customer = await prisma.customer.findUnique({ where: { id }, include: withAccounts });
  // Another customer's profile is reported as "not found", not "forbidden".
  if (!customer || (actor.role === 'CUSTOMER' && customer.userId !== actor.id)) {
    throw notFound('Customer not found');
  }
  return toCustomerDto(customer);
}

// The logged-in customer's own profile and accounts.
async function getMyCustomer(actor) {
  const customer = await prisma.customer.findUnique({ where: { userId: actor.id }, include: withAccounts });
  if (!customer) throw notFound('No customer profile is linked to this login');
  return toCustomerDto(customer);
}

async function updateCustomer(id, changes, actor) {
  const updated = await runInTransaction(async (tx) => {
    const current = await tx.customer.findUnique({ where: { id }, select: { id: true, userId: true, customerNumber: true } });
    if (!current) throw notFound('Customer not found');

    const result = await tx.customer.update({ where: { id }, data: changes, include: withAccounts });

    // Keep the login's display name in step with the customer record.
    if (changes.fullName && current.userId) {
      await tx.user.update({ where: { id: current.userId }, data: { fullName: changes.fullName } });
    }

    await audit.log(
      {
        userId: actor.id,
        action: 'CUSTOMER_UPDATED',
        entityType: 'Customer',
        entityId: id,
        description: `Updated ${current.customerNumber}: ${Object.keys(changes).join(', ')}`,
      },
      tx
    );
    return result;
  });
  return toCustomerDto(updated);
}

module.exports = { createCustomer, listCustomers, getCustomer, getMyCustomer, updateCustomer, toCustomerDto };
