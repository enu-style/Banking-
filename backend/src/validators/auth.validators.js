'use strict';

const { z } = require('zod');

// Emails are trimmed and lower-cased so "Teller@Bank.local" and "teller@bank.local" are the same user.
const email = z
  .string({ required_error: 'Email is required' })
  .trim()
  .toLowerCase()
  .email('Enter a valid email address')
  .max(160, 'Email is too long');

// bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently cut.
const strongPassword = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

const loginSchema = z
  .object({
    email,
    password: z
      .string({ required_error: 'Password is required' })
      .min(1, 'Password is required')
      .max(128),
    rememberMe: z.boolean().optional().default(false),
  })
  .strict();

// Only employees are registered here. Customer logins are created together
// with the customer record (Phase 4).
const registerSchema = z
  .object({
    fullName: z.string({ required_error: 'Full name is required' }).trim().min(2, 'Full name is too short').max(120),
    email,
    password: strongPassword,
    role: z.enum(['ADMIN', 'TELLER'], { errorMap: () => ({ message: 'Role must be ADMIN or TELLER' }) }),
  })
  .strict();

module.exports = { loginSchema, registerSchema, strongPassword, email };
