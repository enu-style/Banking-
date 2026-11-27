'use strict';

const { z } = require('zod');
const {
  accountNumber,
  amount,
  paginationQuery,
  emptyToUndefined,
  dateOnly,
  tzOffset,
  rangeIsValid,
  rangeMessage,
} = require('./common.validators');

// Used by both POST /deposit and POST /withdraw.
// Balances, roles and the performing user are never accepted from the client.
const moneyOperationSchema = z
  .object({
    accountNumber,
    amount,
    description: z.string().trim().max(255).optional(),
  })
  .strict();

// Filters shared by the history list, the account history and the CSV export.
const baseFilters = {
  type: emptyToUndefined(z.enum(['DEPOSIT', 'WITHDRAWAL']).optional()),
  status: emptyToUndefined(z.enum(['COMPLETED', 'REVERSED']).optional()),
  reference: emptyToUndefined(z.string().trim().max(40).optional()),
  from: emptyToUndefined(dateOnly.optional()),
  to: emptyToUndefined(dateOnly.optional()),
  tzOffset,
};

const listTransactionsQuery = z
  .object({ ...baseFilters, accountNumber: emptyToUndefined(accountNumber.optional()), ...paginationQuery })
  .refine(rangeIsValid, rangeMessage);

const accountTransactionsQuery = z
  .object({ ...baseFilters, ...paginationQuery })
  .refine(rangeIsValid, rangeMessage);

const exportTransactionsQuery = z
  .object({ ...baseFilters, accountNumber: emptyToUndefined(accountNumber.optional()) })
  .refine(rangeIsValid, rangeMessage);

module.exports = {
  moneyOperationSchema,
  listTransactionsQuery,
  accountTransactionsQuery,
  exportTransactionsQuery,
};
