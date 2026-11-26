'use strict';

// True when `err` is a Prisma unique-constraint error on the given field.
function isUniqueViolation(err, field) {
  if (!err || err.code !== 'P2002') return false;
  const target = JSON.stringify((err.meta && err.meta.target) || '');
  return !field || target.includes(field);
}

module.exports = { isUniqueViolation };
