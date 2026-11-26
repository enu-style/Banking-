'use strict';

const { z } = require('zod');
const { uuid, accountNumber, amount, paginationQuery, searchText } = require('./common.validators');

const createAccountSchema = z
  .object({
    customerId: uuid,
    accountType: z.enum(['SAVINGS', 'CURRENT'], { errorMap: () => ({ message: 'Account type must be SAVINGS or CURRENT' }) }),
    initialDeposit: amount.optional(),
  })
  .strict();

const listAccountsQuery = z.object({
  search: searchText,
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  accountType: z.enum(['SAVINGS', 'CURRENT']).optional(),
  customerId: uuid.optional(),
  ...paginationQuery,
});

const accountNumberParams = z.object({ accountNumber });

const updateStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED'], { errorMap: () => ({ message: 'Status must be ACTIVE or SUSPENDED' }) }),
    reason: z.string().trim().max(200).optional(),
  })
  .strict();

module.exports = { createAccountSchema, listAccountsQuery, accountNumberParams, updateStatusSchema };
