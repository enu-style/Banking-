'use strict';

const { z } = require('zod');
const { toCents, formatMoney } = require('../utils/money');

const uuid = z.string().uuid('Invalid ID');

const idParams = z.object({ id: uuid });

// Account numbers are BankLang identifiers: [A-Z][A-Z0-9]{2,9}. Input is upper-cased for convenience.
const accountNumber = z
  .string({ required_error: 'Account number is required' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{2,9}$/, 'Invalid account number format');

/**
 * Money amount from a string or number. Result is a canonical string with
 * exactly 2 decimals ("2000.00"). Rejects zero, negatives, more than
 * 2 decimals, exponent notation and amounts the database cannot store.
 */
const amount = z
  .union([z.string(), z.number()], { errorMap: () => ({ message: 'Amount is required' }) })
  .transform((raw, ctx) => {
    const text = String(raw).trim();
    const cents = /^\d+(\.\d{1,2})?$/.test(text) ? toCents(text) : null;
    if (cents === null) {
      ctx.addIssue({ code: 'custom', message: 'Amount must be a positive number with at most 2 decimal places' });
      return z.NEVER;
    }
    if (cents === Infinity) {
      ctx.addIssue({ code: 'custom', message: 'Amount is too large' });
      return z.NEVER;
    }
    if (cents <= 0) {
      ctx.addIssue({ code: 'custom', message: 'Amount must be greater than zero' });
      return z.NEVER;
    }
    return formatMoney(cents);
  });

// Optional text: "" becomes null so a form can clear a field.
const nullableText = (max) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters`)
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional();

const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};

const searchText = z.string().trim().max(100).optional();

// Filter forms often send "?type=" for "all". Treat an empty value as "not provided".
const emptyToUndefined = (schema) => z.preprocess((v) => (v === '' ? undefined : v), schema);

// A real calendar date "YYYY-MM-DD" (used for report filters).
const dateOnly = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .refine((text) => {
    const d = new Date(`${text}T00:00:00.000Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === text;
  }, 'Invalid date');

// Minutes ahead of UTC (Ethiopia = 180). Used to decide where one "day" ends.
const tzOffset = z.coerce.number().int().min(-720).max(840).default(0);

const rangeIsValid = (d) => !d.from || !d.to || d.from <= d.to;
const rangeMessage = { message: '"from" must not be after "to"', path: ['from'] };

module.exports = {
  uuid,
  idParams,
  accountNumber,
  amount,
  nullableText,
  paginationQuery,
  searchText,
  emptyToUndefined,
  dateOnly,
  tzOffset,
  rangeIsValid,
  rangeMessage,
};
