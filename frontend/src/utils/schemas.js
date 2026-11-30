import { z } from 'zod';
import { MAX_CENTS, normalizeAmount, toCents } from '@/utils/money';

// Form validation. It mirrors the server's rules to give instant feedback;
// the server validates everything again and is the authority.

const issue = (ctx, path, message) => ctx.addIssue({ code: 'custom', path: [path], message });

// ---------- shared pieces ----------

export const passwordRule = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[a-z]/, 'Password must contain a lowercase letter')
  .regex(/[A-Z]/, 'Password must contain an uppercase letter')
  .regex(/[0-9]/, 'Password must contain a number');

export const accountNumberRule = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9]{2,9}$/, 'Enter a valid account number, for example ACC101');

const emailRule = (value) => value === '' || z.string().email().safeParse(value).success;

// An amount typed by a person: required, positive, at most 2 decimals.
const amountText = (required) =>
  z.string().trim().superRefine((value, ctx) => {
    if (value === '') {
      if (required) ctx.addIssue({ code: 'custom', message: 'Amount is required' });
      return;
    }
    if (!/^\d+(\.\d{1,2})?$/.test(value)) {
      ctx.addIssue({ code: 'custom', message: 'Enter an amount like 1500 or 1500.50' });
      return;
    }
    const cents = toCents(value);
    if (cents <= 0) ctx.addIssue({ code: 'custom', message: 'Amount must be greater than zero' });
    else if (cents > MAX_CENTS) ctx.addIssue({ code: 'custom', message: 'Amount is too large' });
  });

const validPastDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date <= new Date() && date.getUTCFullYear() >= 1900;
};

const fullName = z.string().trim().min(2, 'Full name is required').max(120, 'Full name is too long');
const phone = z.string().trim().regex(/^\+?[0-9][0-9\s-]{6,19}$/, 'Enter a valid phone number');
const optionalAddress = z.string().trim().max(255, 'Address is too long');
const optionalDate = z.string().refine((v) => v === '' || validPastDate(v), 'Enter a valid date in the past');

// ---------- deposit / withdraw ----------

export const moneyOperationSchema = z.object({
  accountNumber: accountNumberRule,
  amount: amountText(true),
  description: z.string().trim().max(255, 'At most 255 characters'),
});

export function toMoneyPayload(values) {
  const payload = { accountNumber: values.accountNumber.trim().toUpperCase(), amount: normalizeAmount(values.amount) };
  if (values.description.trim()) payload.description = values.description.trim();
  return payload;
}

// ---------- customers ----------

export const customerCreateSchema = z
  .object({
    fullName,
    phone,
    email: z.string().trim().max(160, 'Email is too long').refine(emailRule, 'Enter a valid email address'),
    address: optionalAddress,
    dateOfBirth: optionalDate,
    createLogin: z.boolean(),
    password: z.string(),
  })
  .superRefine((data, ctx) => {
    if (!data.createLogin) return;
    if (!data.email) issue(ctx, 'email', 'Email is required to create a login');
    const result = passwordRule.safeParse(data.password);
    if (!result.success) issue(ctx, 'password', result.error.issues[0].message);
  });

export function toCustomerPayload(values) {
  const body = { fullName: values.fullName.trim(), phone: values.phone.trim() };
  if (values.email.trim()) body.email = values.email.trim().toLowerCase();
  if (values.address.trim()) body.address = values.address.trim();
  if (values.dateOfBirth) body.dateOfBirth = values.dateOfBirth;
  if (values.createLogin) body.password = values.password;
  return body;
}

export const customerEditSchema = z.object({ fullName, phone, address: optionalAddress, dateOfBirth: optionalDate });

export function toCustomerUpdate(values) {
  return {
    fullName: values.fullName.trim(),
    phone: values.phone.trim(),
    address: values.address.trim() || null,
    dateOfBirth: values.dateOfBirth || null,
  };
}

// ---------- accounts ----------

export const accountCreateSchema = z.object({
  customerId: z.string().uuid('Choose a customer'),
  accountType: z.enum(['SAVINGS', 'CURRENT'], { errorMap: () => ({ message: 'Choose an account type' }) }),
  initialDeposit: amountText(false),
});

export function toAccountPayload(values) {
  const body = { customerId: values.customerId, accountType: values.accountType };
  if (values.initialDeposit.trim()) body.initialDeposit = normalizeAmount(values.initialDeposit.trim());
  return body;
}

// ---------- employees ----------

export const employeeSchema = z.object({
  fullName,
  email: z.string().trim().min(1, 'Email is required').email('Enter a valid email address').max(160),
  password: passwordRule,
  role: z.enum(['ADMIN', 'TELLER'], { errorMap: () => ({ message: 'Choose a role' }) }),
});

export function toEmployeePayload(values) {
  return { ...values, fullName: values.fullName.trim(), email: values.email.trim().toLowerCase() };
}
