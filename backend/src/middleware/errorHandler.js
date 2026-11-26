'use strict';

const { ZodError } = require('zod');
const { AppError } = require('../utils/AppError');
const { formatZodIssues } = require('../utils/validation');

function notFoundHandler(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404, 'NOT_FOUND'));
}

/**
 * Central error handler: every error becomes
 *   { success: false, code, message, details? }
 * Unexpected errors are logged on the server and shown to the client as a
 * generic message, so stack traces and SQL details never leak.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  let status = 500;
  let code = 'INTERNAL_ERROR';
  let message = 'Something went wrong. Please try again later.';
  let details;

  if (err instanceof AppError) {
    ({ statusCode: status, code, message, details } = err);
  } else if (err instanceof ZodError) {
    status = 400;
    code = 'VALIDATION_ERROR';
    message = 'Validation failed';
    details = formatZodIssues(err);
  } else if (err && err.type === 'entity.parse.failed') {
    status = 400;
    code = 'INVALID_JSON';
    message = 'Request body is not valid JSON';
  } else if (err && err.type === 'entity.too.large') {
    status = 413;
    code = 'PAYLOAD_TOO_LARGE';
    message = 'Request body is too large';
  } else if (err && err.name === 'PrismaClientKnownRequestError') {
    if (err.code === 'P2002') {
      status = 409;
      code = 'CONFLICT';
      message = 'A record with this value already exists';
    } else if (err.code === 'P2025') {
      status = 404;
      code = 'NOT_FOUND';
      message = 'Record not found';
    }
  } else if (err && err.name === 'PrismaClientInitializationError') {
    status = 503;
    code = 'DATABASE_UNAVAILABLE';
    message = 'The service is temporarily unavailable';
  }

  if (status >= 500) console.error(`[${req.method} ${req.originalUrl}]`, err);

  const body = { success: false, code, message };
  if (details) body.details = details;
  return res.status(status).json(body);
}

module.exports = { notFoundHandler, errorHandler };
