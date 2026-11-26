'use strict';

const { unauthorized, forbidden } = require('../utils/AppError');

/**
 * Role-based access control. Must run after `authenticate`.
 * The role comes from the database (req.user), never from the request.
 *
 *   router.get('/x', authenticate, authorize('ADMIN', 'TELLER'), handler)
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) return next(unauthorized());
    if (!allowedRoles.includes(req.user.role)) return next(forbidden());
    return next();
  };
}

module.exports = authorize;
