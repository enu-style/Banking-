'use strict';

const prisma = require('../config/prisma');

const clip = (value, max) => (value == null ? null : String(value).slice(0, max));

/**
 * Writes one audit log row. Pass a Prisma transaction client as `db` to make
 * the log part of a database transaction (used for money operations later).
 * Throws on failure.
 */
function log({ userId = null, action, entityType, entityId = null, description = null }, db = prisma) {
  return db.auditLog.create({
    data: {
      userId,
      action: clip(action, 60),
      entityType: clip(entityType, 40),
      entityId: clip(entityId, 60),
      description: clip(description, 500),
    },
  });
}

/** For events (like failed logins) where a logging problem must not break the request. */
async function logSafe(entry) {
  try {
    await log(entry);
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

module.exports = { log, logSafe };
