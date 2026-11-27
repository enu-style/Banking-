'use strict';

const { z } = require('zod');
const {
  uuid,
  paginationQuery,
  searchText,
  emptyToUndefined,
  dateOnly,
  tzOffset,
  rangeIsValid,
  rangeMessage,
} = require('./common.validators');

const listUsersQuery = z.object({
  search: searchText,
  role: emptyToUndefined(z.enum(['ADMIN', 'TELLER', 'CUSTOMER']).optional()),
  status: emptyToUndefined(z.enum(['ACTIVE', 'SUSPENDED']).optional()),
  ...paginationQuery,
});

// Only employee roles can be assigned. Customer logins are created with the customer record.
const updateUserSchema = z
  .object({
    status: z.enum(['ACTIVE', 'SUSPENDED'], { errorMap: () => ({ message: 'Status must be ACTIVE or SUSPENDED' }) }).optional(),
    role: z.enum(['ADMIN', 'TELLER'], { errorMap: () => ({ message: 'Role must be ADMIN or TELLER' }) }).optional(),
  })
  .strict()
  .refine((d) => d.status !== undefined || d.role !== undefined, { message: 'Provide a status or a role to change' });

const listAuditLogsQuery = z
  .object({
    action: emptyToUndefined(z.string().trim().max(60).optional()),
    entityType: emptyToUndefined(z.string().trim().max(40).optional()),
    userId: emptyToUndefined(uuid.optional()),
    from: emptyToUndefined(dateOnly.optional()),
    to: emptyToUndefined(dateOnly.optional()),
    tzOffset,
    ...paginationQuery,
  })
  .refine(rangeIsValid, rangeMessage);

module.exports = { listUsersQuery, updateUserSchema, listAuditLogsQuery };
