'use strict';

const prisma = require('../config/prisma');
const audit = require('./audit.service');
const { assertUserChangeAllowed } = require('./user.rules');
const { runInTransaction } = require('./transaction.service');
const { notFound } = require('../utils/AppError');
const { buildPagination } = require('../utils/pagination');

const userSelect = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  customer: { select: { customerNumber: true } },
};

// Never includes passwordHash.
const toUserDto = (u) => ({
  id: u.id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  status: u.status,
  createdAt: u.createdAt,
  customerNumber: u.customer ? u.customer.customerNumber : null,
});

async function listUsers({ search, role, status, page, limit }) {
  const filters = [];
  if (role) filters.push({ role });
  if (status) filters.push({ status });
  if (search) {
    filters.push({
      OR: [
        { fullName: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
      ],
    });
  }
  const where = filters.length ? { AND: filters } : {};

  const [total, rows] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, select: userSelect, orderBy: { createdAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
  ]);
  return { items: rows.map(toUserDto), pagination: buildPagination(total, page, limit) };
}

// Takes effect immediately: authenticate() reads the user from the database on every request.
async function updateUser(id, changes, actor) {
  const updated = await runInTransaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id }, select: userSelect });
    if (!target) throw notFound('User not found');

    assertUserChangeAllowed(target, changes, actor);

    const result = await tx.user.update({ where: { id }, data: changes, select: userSelect });

    const parts = [];
    if (changes.role !== undefined) parts.push(`role ${target.role} -> ${changes.role}`);
    if (changes.status !== undefined) parts.push(`status ${target.status} -> ${changes.status}`);
    await audit.log(
      {
        userId: actor.id,
        action: 'USER_UPDATED',
        entityType: 'User',
        entityId: id,
        description: `${target.email}: ${parts.join(', ')}`,
      },
      tx
    );
    return result;
  });
  return toUserDto(updated);
}

module.exports = { listUsers, updateUser, toUserDto };
