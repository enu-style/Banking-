'use strict';

const { z } = require('zod');
const validate = require('../src/middleware/validate');
const authorize = require('../src/middleware/authorize');
const { errorHandler, notFoundHandler } = require('../src/middleware/errorHandler');
const { AppError } = require('../src/utils/AppError');
const { loginSchema, registerSchema } = require('../src/validators/auth.validators');

// Minimal fakes for Express objects
function fakeRes() {
  return {
    headersSent: false,
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

// Run a middleware and return whatever it passed to next()
function runMiddleware(mw, req) {
  let passed;
  mw(req, fakeRes(), (err) => {
    passed = err;
  });
  return passed;
}

describe('validate middleware', () => {
  const mw = validate({ body: z.object({ amount: z.number().positive() }).strict() });

  test('passes valid data through and replaces req.body with the parsed value', () => {
    const req = { body: { amount: 5 } };
    expect(runMiddleware(mw, req)).toBeUndefined();
    expect(req.body).toEqual({ amount: 5 });
  });

  test('rejects invalid data with a 400 VALIDATION_ERROR and field details', () => {
    const err = runMiddleware(mw, { body: { amount: -1 } });
    expect(err.statusCode).toBe(400);
    expect(err.code).toBe('VALIDATION_ERROR');
    expect(err.details[0].field).toBe('amount');
  });

  test('rejects unknown fields (protects against mass-assignment)', () => {
    const err = runMiddleware(mw, { body: { amount: 5, role: 'ADMIN' } });
    expect(err.code).toBe('VALIDATION_ERROR');
  });
});

describe('authorize middleware (role-based access control)', () => {
  const adminOnly = authorize('ADMIN');
  const staff = authorize('ADMIN', 'TELLER');

  test('allows a user with a permitted role', () => {
    expect(runMiddleware(adminOnly, { user: { role: 'ADMIN' } })).toBeUndefined();
    expect(runMiddleware(staff, { user: { role: 'TELLER' } })).toBeUndefined();
  });

  test('rejects a user whose role is not permitted with 403', () => {
    const err = runMiddleware(adminOnly, { user: { role: 'TELLER' } });
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('FORBIDDEN');
    expect(runMiddleware(staff, { user: { role: 'CUSTOMER' } }).statusCode).toBe(403);
  });

  test('rejects a request that was never authenticated with 401', () => {
    expect(runMiddleware(adminOnly, {}).statusCode).toBe(401);
  });
});

describe('error handler', () => {
  const run = (err) => {
    const res = fakeRes();
    errorHandler(err, { method: 'GET', originalUrl: '/x' }, res, () => {});
    return res;
  };

  test('formats an AppError', () => {
    const res = run(new AppError('Nope', 409, 'CONFLICT'));
    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({ success: false, code: 'CONFLICT', message: 'Nope' });
  });

  test('formats a Zod error as a 400 with details', () => {
    const result = z.object({ a: z.string() }).safeParse({});
    const res = run(result.error);
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('VALIDATION_ERROR');
    expect(res.body.details[0].field).toBe('a');
  });

  test('maps Prisma unique-constraint and not-found errors', () => {
    const unique = Object.assign(new Error('x'), { name: 'PrismaClientKnownRequestError', code: 'P2002' });
    const missing = Object.assign(new Error('x'), { name: 'PrismaClientKnownRequestError', code: 'P2025' });
    expect(run(unique).statusCode).toBe(409);
    expect(run(missing).statusCode).toBe(404);
  });

  test('maps malformed JSON to 400', () => {
    const res = run(Object.assign(new Error('bad json'), { type: 'entity.parse.failed' }));
    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('INVALID_JSON');
  });

  test('hides internal details of unexpected errors', () => {
    const silence = console.error;
    console.error = () => {};
    const res = run(new Error('password=secret SELECT * FROM users'));
    console.error = silence;
    expect(res.statusCode).toBe(500);
    expect(res.body.message).toBe('Something went wrong. Please try again later.');
    expect(JSON.stringify(res.body)).not.toMatch(/secret|SELECT/);
  });

  test('unknown routes produce a 404 error', () => {
    let passed;
    notFoundHandler({ method: 'GET', originalUrl: '/api/nothing' }, fakeRes(), (e) => {
      passed = e;
    });
    expect(passed.statusCode).toBe(404);
  });
});

describe('auth validators', () => {
  test('login normalizes the email and defaults rememberMe to false', () => {
    const r = loginSchema.safeParse({ email: '  Teller@Bank.LOCAL ', password: 'x' });
    expect(r.success).toBe(true);
    expect(r.data.email).toBe('teller@bank.local');
    expect(r.data.rememberMe).toBe(false);
  });

  test('login rejects a bad email, an empty password and extra fields', () => {
    expect(loginSchema.safeParse({ email: 'nope', password: 'x' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: '' }).success).toBe(false);
    expect(loginSchema.safeParse({ email: 'a@b.co', password: 'x', role: 'ADMIN' }).success).toBe(false);
  });

  const validEmployee = {
    fullName: 'New Teller',
    email: 'new@bank.local',
    password: 'Teller@12345',
    role: 'TELLER',
  };

  test('register accepts a valid employee', () => {
    expect(registerSchema.safeParse(validEmployee).success).toBe(true);
  });

  test('register enforces the password policy', () => {
    const bad = (password) => registerSchema.safeParse({ ...validEmployee, password }).success;
    expect(bad('short1A')).toBe(false); // under 8 characters
    expect(bad('alllowercase1')).toBe(false); // no uppercase
    expect(bad('ALLUPPERCASE1')).toBe(false); // no lowercase
    expect(bad('NoNumbersHere')).toBe(false); // no digit
    expect(bad('A1' + 'a'.repeat(71))).toBe(false); // over 72 characters
  });

  test('register cannot create a CUSTOMER or inject other fields', () => {
    expect(registerSchema.safeParse({ ...validEmployee, role: 'CUSTOMER' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...validEmployee, status: 'ACTIVE' }).success).toBe(false);
  });
});
