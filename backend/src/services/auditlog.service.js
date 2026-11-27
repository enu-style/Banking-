'use strict';

const prisma = require('../config/prisma');
const { dayRange } = require('../utils/dates');
const { buildPagination } = require('../utils/pagination');

// Read-only view of the audit trail (administrators only). Audit rows are never edited here.
async function listAuditLogs({ action, entityType, userId, from, to, tzOffset, page, limit }) {
  const filters = [];
  if (action) filters.push({ action });
  if (entityType) filters.push({ entityType });
  if (userId) filters.push({ userId });
  const range = dayRange(from, to, tzOffset);
  if (range.gte || range.lt) filters.push({ createdAt: range });
  const where = filters.length ? { AND: filters } : {};

  const [total, rows] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { id: true, fullName: true, role: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    items: rows.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      description: a.description,
      createdAt: a.createdAt,
      user: a.user ? { id: a.user.id, fullName: a.user.fullName, role: a.user.role } : null,
    })),
    pagination: buildPagination(total, page, limit),
  };
}

module.exports = { listAuditLogs };
