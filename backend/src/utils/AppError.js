'use strict';

/** An error whose message is safe to show to the client. */
class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const badRequest = (message, details) => new AppError(message, 400, 'BAD_REQUEST', details);
const unauthorized = (message = 'Authentication required', code = 'UNAUTHORIZED') =>
  new AppError(message, 401, code);
const forbidden = (message = 'You do not have permission to perform this action') =>
  new AppError(message, 403, 'FORBIDDEN');
const notFound = (message = 'Resource not found') => new AppError(message, 404, 'NOT_FOUND');
const conflict = (message) => new AppError(message, 409, 'CONFLICT');

module.exports = { AppError, badRequest, unauthorized, forbidden, notFound, conflict };
