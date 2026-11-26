'use strict';

const rateLimit = require('express-rate-limit');
const { AppError } = require('../utils/AppError');

const tooMany = (message) => (req, res, next) =>
  next(new AppError(message, 429, 'TOO_MANY_REQUESTS'));

// Login: 10 FAILED attempts per IP per 15 minutes (successful logins are not counted).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany('Too many failed login attempts. Please try again in 15 minutes.'),
});

// Whole API: generous limit that only stops abusive clients.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 1000,
  standardHeaders: true,
  legacyHeaders: false,
  handler: tooMany('Too many requests. Please slow down.'),
});

module.exports = { loginLimiter, apiLimiter };
