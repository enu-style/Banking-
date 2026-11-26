'use strict';

const { z } = require('zod');
const { email, strongPassword } = require('./auth.validators');
const { nullableText, paginationQuery, searchText } = require('./common.validators');

const fullName = z.string({ required_error: 'Full name is required' }).trim().min(2, 'Full name is too short').max(120);

const phone = z
  .string({ required_error: 'Phone number is required' })
  .trim()
  .regex(/^\+?[0-9][0-9\s-]{6,19}$/, 'Enter a valid phone number');

// "YYYY-MM-DD" -> Date (UTC midnight). Must be a real date, not in the future.
const dateOfBirth = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
  .transform((text, ctx) => {
    const date = new Date(`${text}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) {
      ctx.addIssue({ code: 'custom', message: 'Invalid date' });
      return z.NEVER;
    }
    if (date > new Date() || date.getUTCFullYear() < 1900) {
      ctx.addIssue({ code: 'custom', message: 'Date of birth is out of range' });
      return z.NEVER;
    }
    return date;
  });

// If a password is given, the customer also gets a login (email required).
const createCustomerSchema = z
  .object({
    fullName,
    phone,
    email: email.optional(),
    address: nullableText(255),
    dateOfBirth: dateOfBirth.optional(),
    password: strongPassword.optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.password && !data.email) {
      ctx.addIssue({ code: 'custom', path: ['email'], message: 'Email is required to create a customer login' });
    }
  });

const updateCustomerSchema = z
  .object({
    fullName: fullName.optional(),
    phone: phone.optional(),
    address: nullableText(255),
    dateOfBirth: dateOfBirth.nullable().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one field to update' });

const listCustomersQuery = z.object({ search: searchText, ...paginationQuery });

module.exports = { createCustomerSchema, updateCustomerSchema, listCustomersQuery };
