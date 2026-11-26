'use strict';

// Usage (server must be running):  node scripts/smoke-auth.js
// Checks login, token handling, role-based access and validation.
// Note: it makes 2 failed logins, which count toward the 10-per-15-minutes limit.

const BASE = process.env.API_URL || 'http://localhost:5000/api';

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch (e) {
    /* non-JSON response */
  }
  return { status: res.status, json };
}

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`);
}

const login = (email, password) => call('POST', '/auth/login', { body: { email, password } });

async function main() {
  const health = await call('GET', '/health');
  check('health endpoint reports database connected', health.status === 200 && health.json.database === 'connected', JSON.stringify(health));

  const teller = await login('teller@bank.local', 'Teller@12345');
  const tellerToken = teller.json && teller.json.data && teller.json.data.token;
  check('teller can log in and receives a token', teller.status === 200 && !!tellerToken, JSON.stringify(teller.json));
  check('login response does not contain a password hash', !JSON.stringify(teller.json).toLowerCase().includes('passwordhash'));

  const me = await call('GET', '/auth/me', { token: tellerToken });
  check('/me returns the teller profile', me.status === 200 && me.json.data.user.role === 'TELLER', JSON.stringify(me.json));
  check('/me does not expose a password hash', !JSON.stringify(me.json).toLowerCase().includes('passwordhash'));

  const noToken = await call('GET', '/auth/me');
  check('/me without a token is rejected (401)', noToken.status === 401, String(noToken.status));

  const badToken = await call('GET', '/auth/me', { token: `${tellerToken}x` });
  check('a tampered token is rejected (401 TOKEN_INVALID)', badToken.status === 401 && badToken.json.code === 'TOKEN_INVALID', JSON.stringify(badToken.json));

  const wrongPw = await login('teller@bank.local', 'Wrong@12345');
  const noUser = await login('nobody@bank.local', 'Wrong@12345');
  check('wrong password is rejected (401)', wrongPw.status === 401 && wrongPw.json.code === 'INVALID_CREDENTIALS', JSON.stringify(wrongPw.json));
  check('unknown email gives the identical error (no user enumeration)', noUser.status === 401 && noUser.json.message === wrongPw.json.message, JSON.stringify(noUser.json));

  const newEmployee = { fullName: 'Second Teller', email: 'teller2@bank.local', password: 'Teller2@12345', role: 'TELLER' };

  const tellerRegister = await call('POST', '/auth/register', { token: tellerToken, body: { ...newEmployee, email: 'hacker@bank.local', role: 'ADMIN' } });
  check('a teller cannot register users (403 FORBIDDEN)', tellerRegister.status === 403 && tellerRegister.json.code === 'FORBIDDEN', JSON.stringify(tellerRegister.json));

  const customer = await login('abebe@example.com', 'Customer@12345');
  const customerRegister = await call('POST', '/auth/register', { token: customer.json.data.token, body: newEmployee });
  check('a customer cannot register users (403 FORBIDDEN)', customerRegister.status === 403, JSON.stringify(customerRegister.json));

  const admin = await login('admin@bank.local', 'Admin@12345');
  const adminToken = admin.json && admin.json.data && admin.json.data.token;
  check('admin can log in', admin.status === 200 && !!adminToken, JSON.stringify(admin.json));

  const created = await call('POST', '/auth/register', { token: adminToken, body: newEmployee });
  check('admin can register an employee (201, or 409 if you ran this before)', created.status === 201 || created.status === 409, JSON.stringify(created.json));

  const weak = await call('POST', '/auth/register', { token: adminToken, body: { ...newEmployee, email: 'weak@bank.local', password: 'weak' } });
  check('a weak password is rejected (400 with field details)', weak.status === 400 && weak.json.code === 'VALIDATION_ERROR' && weak.json.details.length > 0, JSON.stringify(weak.json));

  const roleInject = await call('POST', '/auth/register', { token: adminToken, body: { ...newEmployee, email: 'x@bank.local', role: 'CUSTOMER' } });
  check('registering a CUSTOMER role this way is rejected (400)', roleInject.status === 400, JSON.stringify(roleInject.json));

  const badLogin = await call('POST', '/auth/login', { body: { email: 'not-an-email', password: '' } });
  check('login validation errors name each field (400)', badLogin.status === 400 && badLogin.json.details.length >= 2, JSON.stringify(badLogin.json));

  const logout = await call('POST', '/auth/logout', { token: tellerToken });
  check('logout succeeds', logout.status === 200, JSON.stringify(logout.json));

  const unknown = await call('GET', '/does-not-exist');
  check('unknown route returns 404 in the standard error format', unknown.status === 404 && unknown.json.success === false, JSON.stringify(unknown.json));

  console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) FAILED.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Could not run the checks. Is the server running on', BASE, '?\n', err.message);
  process.exit(1);
});
