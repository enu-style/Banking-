'use strict';

// Usage (server must be running):  node scripts/smoke-banking.js
// Exercises customers, accounts, deposits, withdrawals, ownership rules,
// role checks and concurrent withdrawals against the real database.
// Each run creates one new test customer and two new accounts.
// Run "npm run db:reset" afterwards to return to the clean demo data.

const BASE = process.env.API_URL || 'http://localhost:5000/api';
const stamp = Date.now();

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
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
const show = (r) => JSON.stringify(r.json);

async function login(email, password) {
  const r = await call('POST', '/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`Login failed for ${email}: ${show(r)}`);
  return r.json.data.token;
}

async function main() {
  const teller = await login('teller@bank.local', 'Teller@12345');
  const admin = await login('admin@bank.local', 'Admin@12345');
  const abebe = await login('abebe@example.com', 'Customer@12345');

  // ---- customers ----
  const newCustomer = {
    fullName: `Smoke Test ${stamp}`,
    phone: '+251911999999',
    email: `smoke${stamp}@example.com`,
    password: 'Customer@12345',
    address: 'Test Town',
    dateOfBirth: '1999-05-05',
  };
  const created = await call('POST', '/customers', { token: teller, body: newCustomer });
  const customer = created.json && created.json.data && created.json.data.customer;
  check('teller registers a customer with a login (201, CUS-number, hasLogin)', created.status === 201 && /^CUS-\d{4,}$/.test(customer.customerNumber) && customer.hasLogin === true, show(created));
  check('customer response contains no password hash', !JSON.stringify(created.json).toLowerCase().includes('passwordhash'));

  const dup = await call('POST', '/customers', { token: teller, body: newCustomer });
  check('registering the same login email again is rejected (409)', dup.status === 409, show(dup));

  check('admin cannot register customers (403)', (await call('POST', '/customers', { token: admin, body: newCustomer })).status === 403);
  check('a customer cannot register customers (403)', (await call('POST', '/customers', { token: abebe, body: newCustomer })).status === 403);

  const list = await call('GET', '/customers?limit=50', { token: admin });
  check('admin lists customers with pagination', list.status === 200 && list.json.data.pagination.total >= 4, show(list));
  const search = await call('GET', '/customers?search=tigist', { token: teller });
  check('customer search finds Tigist', search.status === 200 && search.json.data.items.length === 1, show(search));
  const tigistId = search.json.data.items[0].id;

  const edited = await call('PUT', `/customers/${customer.id}`, { token: teller, body: { address: 'New Address 12' } });
  check('teller edits a customer profile', edited.status === 200 && edited.json.data.customer.address === 'New Address 12', show(edited));

  // ---- accounts ----
  const acc = await call('POST', '/accounts', { token: teller, body: { customerId: customer.id, accountType: 'SAVINGS', initialDeposit: 1000 } });
  const account = acc.json && acc.json.data && acc.json.data.account;
  check('teller opens an account with an opening deposit (generated ACC number, 1000.00)', acc.status === 201 && /^ACC\d+$/.test(account.accountNumber) && account.balance === '1000.00', show(acc));
  const N = account.accountNumber;

  check('admin cannot open accounts (403)', (await call('POST', '/accounts', { token: admin, body: { customerId: customer.id, accountType: 'SAVINGS' } })).status === 403);

  // ---- deposits and withdrawals ----
  const dep = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: N, amount: '500.50', description: 'Smoke deposit' } });
  const depR = dep.json && dep.json.data && dep.json.data.receipt;
  check('deposit 500.50 -> 1500.50 with a receipt reference', dep.status === 201 && depR.previousBalance === '1000.00' && depR.newBalance === '1500.50' && /^TXN-\d{8}-[0-9A-F]{10}$/.test(depR.referenceNumber), show(dep));

  const wd = await call('POST', '/transactions/withdraw', { token: teller, body: { accountNumber: N.toLowerCase(), amount: 200 } });
  check('withdraw 200 -> 1300.50 (lower-case account number accepted)', wd.status === 201 && wd.json.data.receipt.newBalance === '1300.50', show(wd));

  const over = await call('POST', '/transactions/withdraw', { token: teller, body: { accountNumber: N, amount: '999999' } });
  check('overdraft is rejected (422 INSUFFICIENT_FUNDS)', over.status === 422 && over.json.code === 'INSUFFICIENT_FUNDS', show(over));
  const afterOver = await call('GET', `/accounts/number/${N}`, { token: teller });
  check('balance is unchanged after the rejected overdraft', afterOver.json.data.account.balance === '1300.50', show(afterOver));

  for (const bad of [0, -5, 'abc', '1.234']) {
    const r = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: N, amount: bad } });
    check(`deposit amount ${JSON.stringify(bad)} is rejected (400)`, r.status === 400 && r.json.code === 'VALIDATION_ERROR', show(r));
  }
  const zeroWd = await call('POST', '/transactions/withdraw', { token: teller, body: { accountNumber: N, amount: 0 } });
  check('zero withdrawal is rejected (400)', zeroWd.status === 400, show(zeroWd));

  const unknown = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: 'ACC999', amount: 10 } });
  check('unknown account is rejected (404)', unknown.status === 404, show(unknown));

  const suspendedSeed = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: 'ACC105', amount: 10 } });
  check('the suspended demo account ACC105 rejects deposits (422 ACCOUNT_NOT_ACTIVE)', suspendedSeed.status === 422 && suspendedSeed.json.code === 'ACCOUNT_NOT_ACTIVE', show(suspendedSeed));

  const injected = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: N, amount: 10, newBalance: '999999' } });
  check('a client-supplied balance field is rejected (400)', injected.status === 400, show(injected));

  check('admin cannot deposit (403)', (await call('POST', '/transactions/deposit', { token: admin, body: { accountNumber: N, amount: 10 } })).status === 403);
  check('a customer cannot deposit (403)', (await call('POST', '/transactions/deposit', { token: abebe, body: { accountNumber: 'ACC101', amount: 10 } })).status === 403);
  check('a customer cannot withdraw (403)', (await call('POST', '/transactions/withdraw', { token: abebe, body: { accountNumber: 'ACC101', amount: 10 } })).status === 403);
  check('no token -> 401', (await call('POST', '/transactions/deposit', { body: { accountNumber: N, amount: 10 } })).status === 401);

  // ---- ownership: customers only see their own data ----
  const abebeAccounts = await call('GET', '/accounts?limit=100', { token: abebe });
  const items = (abebeAccounts.json && abebeAccounts.json.data && abebeAccounts.json.data.items) || [];
  check('Abebe sees only his own accounts', abebeAccounts.status === 200 && items.length >= 2 && items.every((a) => a.customer.customerNumber === 'CUS-0001'), show(abebeAccounts));
  const abebeFilter = await call('GET', `/accounts?customerId=${tigistId}`, { token: abebe });
  check('a customer cannot widen the list with a customerId filter', abebeFilter.status === 200 && abebeFilter.json.data.items.length === 0, show(abebeFilter));
  const other = await call('GET', '/accounts/number/ACC103', { token: abebe });
  check("Abebe cannot open Tigist's account (404, not 403)", other.status === 404, show(other));
  check('a customer cannot list all customers (403)', (await call('GET', '/customers', { token: abebe })).status === 403);
  const otherProfile = await call('GET', `/customers/${tigistId}`, { token: abebe });
  check("Abebe cannot open Tigist's profile (404)", otherProfile.status === 404, show(otherProfile));
  const mine = await call('GET', '/customers/me', { token: abebe });
  check('GET /customers/me returns the customer and accounts', mine.status === 200 && mine.json.data.customer.accounts.length >= 2, show(mine));

  const newToken = await login(newCustomer.email, newCustomer.password);
  const mine2 = await call('GET', '/accounts', { token: newToken });
  check('the new customer can log in and sees exactly their one account', mine2.status === 200 && mine2.json.data.items.length === 1 && mine2.json.data.items[0].accountNumber === N, show(mine2));
  check('the new customer cannot see ACC101 (404)', (await call('GET', '/accounts/number/ACC101', { token: newToken })).status === 404);

  // ---- account status (admin only) ----
  check('a teller cannot suspend accounts (403)', (await call('PUT', `/accounts/${account.id}/status`, { token: teller, body: { status: 'SUSPENDED' } })).status === 403);
  const susp = await call('PUT', `/accounts/${account.id}/status`, { token: admin, body: { status: 'SUSPENDED', reason: 'smoke test' } });
  check('admin suspends the account', susp.status === 200 && susp.json.data.account.status === 'SUSPENDED', show(susp));
  const blocked = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: N, amount: 10 } });
  check('a suspended account rejects deposits (422)', blocked.status === 422 && blocked.json.code === 'ACCOUNT_NOT_ACTIVE', show(blocked));
  const react = await call('PUT', `/accounts/${account.id}/status`, { token: admin, body: { status: 'ACTIVE' } });
  check('admin re-activates the account', react.status === 200 && react.json.data.account.status === 'ACTIVE', show(react));

  // ---- concurrency: 5 simultaneous withdrawals of 300 from a balance of 1000 ----
  const acc2 = await call('POST', '/accounts', { token: teller, body: { customerId: customer.id, accountType: 'CURRENT', initialDeposit: 1000 } });
  const N2 = acc2.json.data.account.accountNumber;
  const results = await Promise.all(
    Array.from({ length: 5 }, () => call('POST', '/transactions/withdraw', { token: teller, body: { accountNumber: N2, amount: 300 } }))
  );
  const ok = results.filter((r) => r.status === 201).length;
  const rejected = results.filter((r) => r.status === 422 && r.json.code === 'INSUFFICIENT_FUNDS').length;
  check('concurrent withdrawals: exactly 3 succeed and 2 are rejected (no double spending)', ok === 3 && rejected === 2, `succeeded=${ok}, rejected=${rejected}, statuses=${results.map((r) => r.status).join(',')}`);
  const final = await call('GET', `/accounts/number/${N2}`, { token: teller });
  check('concurrent withdrawals: final balance is exactly 100.00', final.json.data.account.balance === '100.00', show(final));

  console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) FAILED.`);
  console.log(`Test accounts created: ${N}, ${N2}`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Could not run the checks:', err.message);
  process.exit(1);
});
