'use strict';

const { AppError } = require('../utils/AppError');

/**
 * Rules for an administrator changing another user. Kept free of database
 * code so they can be tested on their own.
 *   - nobody can change their own role or status (prevents locking yourself
 *     out, and guarantees at least one active admin always remains)
 *   - a customer login can be suspended/re-activated, but its role is fixed
 */
function assertUserChangeAllowed(target, changes, actor) {
  if (target.id === actor.id) {
    throw new AppError('You cannot change your own role or status', 422, 'SELF_CHANGE_NOT_ALLOWED');
  }
  if (changes.role !== undefined && target.role === 'CUSTOMER') {
    throw new AppError("A customer login's role cannot be changed", 422, 'ROLE_CHANGE_NOT_ALLOWED');
  }
}

module.exports = { assertUserChangeAllowed };
