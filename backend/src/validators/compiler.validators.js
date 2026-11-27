'use strict';

const { z } = require('zod');
const { uuid, paginationQuery, emptyToUndefined } = require('./common.validators');

const MAX_SOURCE_LENGTH = 10000;

const source = z
  .string({ required_error: 'Source code is required', invalid_type_error: 'Source code must be text' })
  .min(1, 'Source code is required')
  .max(MAX_SOURCE_LENGTH, `Source code must be at most ${MAX_SOURCE_LENGTH} characters`);

const compileSchema = z.object({ source }).strict();

// customerId is only needed when the program contains `account` statements.
const executeSchema = z.object({ source, customerId: uuid.optional() }).strict();

const historyQuery = z.object({
  status: emptyToUndefined(z.enum(['SUCCESS', 'FAILED']).optional()),
  ...paginationQuery,
});

module.exports = { compileSchema, executeSchema, historyQuery, MAX_SOURCE_LENGTH };
