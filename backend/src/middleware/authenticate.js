'use strict';

const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const asyncHandler = require('../utils/asyncHandler');
const { AppError, unauthorized, forbidden } = require('../utils/AppError');

/**
 * Verifies the Bearer token and loads the user from the database on every
 * request. Consequences:
 *   - the role and status always come from the database, never from the token
 *   - a suspended user is locked out immediately, even with a valid token
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw unauthorized('Authentication required');

  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw new AppError('Your session has expired. Please log in again.', 401, 'TOKEN_EXPIRED');
    }
    throw new AppError('Invalid authentication token', 401, 'TOKEN_INVALID');
  }

  const user = await prisma.user.findUnique({
    where: { id: String(payload.sub) },
    select: { id: true, fullName: true, email: true, role: true, status: true },
  });

  if (!user) throw new AppError('Invalid authentication token', 401, 'TOKEN_INVALID');
  if (user.status !== 'ACTIVE') throw new AppError('Your user account is suspended', 403, 'USER_SUSPENDED');

  req.user = user;
  next();
});

module.exports = authenticate;
