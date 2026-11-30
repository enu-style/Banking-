import { getErrorMessage, getFieldErrors, applyServerErrors } from './errors';

const apiError = (data, status = 400) => ({ response: { status, data } });

describe('getErrorMessage', () => {
  test("uses the server's message when there is one", () => {
    expect(getErrorMessage(apiError({ success: false, message: 'Invalid email or password' }, 401))).toBe('Invalid email or password');
  });

  test('explains a network failure (no response at all)', () => {
    expect(getErrorMessage({ request: {}, message: 'Network Error' })).toMatch(/Cannot reach the server/);
  });

  test('explains a timeout', () => {
    expect(getErrorMessage({ code: 'ECONNABORTED' })).toMatch(/too long/);
  });

  test('falls back to a generic message and never leaks raw error text', () => {
    expect(getErrorMessage(new Error('boom: SELECT * FROM users'))).toBe('Something went wrong. Please try again.');
    expect(getErrorMessage(null, 'Custom fallback')).toBe('Custom fallback');
  });
});

describe('field errors', () => {
  const validation = apiError({
    code: 'VALIDATION_ERROR',
    message: 'Validation failed',
    details: [
      { field: 'email', message: 'Enter a valid email address' },
      { field: 'email', message: 'second message for the same field' },
      { field: 'password', message: 'Password is required' },
    ],
  });

  test('getFieldErrors keeps the first message per field', () => {
    expect(getFieldErrors(validation)).toEqual({ email: 'Enter a valid email address', password: 'Password is required' });
  });

  test('getFieldErrors returns nothing for other errors', () => {
    expect(getFieldErrors(apiError({ message: 'x' }))).toEqual({});
    expect(getFieldErrors(null)).toEqual({});
  });

  test('applyServerErrors sets only fields the form has', () => {
    const calls = [];
    const applied = applyServerErrors(validation, (field, error) => calls.push([field, error.message]), ['email']);
    expect(applied).toBe(true);
    expect(calls).toEqual([['email', 'Enter a valid email address']]);
    expect(applyServerErrors(validation, () => {}, ['somethingElse'])).toBe(false);
  });
});
