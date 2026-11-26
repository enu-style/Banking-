'use strict';

const { z } = require('zod');
const { accountNumber, amount } = require('./common.validators');

// Used by both POST /deposit and POST /withdraw.
// Balances, roles and the performing user are never accepted from the client.
const moneyOperationSchema = z
  .object({
    accountNumber,
    amount,
    description: z.string().trim().max(255).optional(),
  })
  .strict();

module.exports = { moneyOperationSchema };
