'use strict';

// Usage (server must be running):  node scripts/smoke-reports.js
// Checks transaction history, filters, CSV statements, dashboards, charts,
// audit logs and user management against the real database.
// It adds one 1.00 deposit to ACC104 and creates one employee account.

const BASE = process.env.API_URL || 'http://localhost:5000/api';
const stamp = Date.now();
const TZ = 180; // Ethiopia, UTC+3

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = Buffer.from(await res.arrayBuffer()).toString('utf8');
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (e) {
    /* not JSON (for example CSV) */
  }
  return {
    status: res.status,
    json,
    text,
    type: res.headers.get('content-type') || '',
    disposition: res.headers.get('content-disposition') || '',
  };
}

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`);
}
const show = (r) => (r.json ? JSON.stringify(r.json).slice(0, 400) : r.text.slice(0, 400));
const cents = (s) => Math.round(parseFloat(s) * 100);
const data = (r) => (r.json && r.json.data) || {};

async function login(email, password) {
  const r = await call('POST', '/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`Login failed for ${email}: ${show(r)}`);
  return r.json.data.token;
}

async function main() {
  const teller = await login('teller@bank.local', 'Teller@12345');
  const admin = await login('admin@bank.local', 'Admin@12345');
  const abebe = await login('abebe@example.com', 'Customer@12345');

  // ---------- transaction history ----------
  const all = await call('GET', `/transactions?limit=100&tzOffset=${TZ}`, { token: teller });
  const items = data(all).items || [];
  check('teller lists the transaction history (newest first)', all.status === 200 && data(all).pagination.total >= 12 &&
    items.every((t, i) => i === 0 || new Date(items[i - 1].createdAt) >= new Date(t.createdAt)), show(all));
  check('the list includes totals for everything matching the filters', typeof data(all).totals.depositTotal === 'string' && /^\d+\.\d{2}$/.test(data(all).totals.depositTotal), show(all));

  const deposits = await call('GET', '/transactions?type=DEPOSIT&limit=100', { token: teller });
  check('filter by type=DEPOSIT', deposits.status === 200 && data(deposits).items.length > 0 && data(deposits).items.every((t) => t.transactionType === 'DEPOSIT'), show(deposits));
  const withdrawals = await call('GET', '/transactions?type=WITHDRAWAL&limit=100', { token: teller });
  check('filter by type=WITHDRAWAL', withdrawals.status === 200 && data(withdrawals).items.length > 0 && data(withdrawals).items.every((t) => t.transactionType === 'WITHDRAWAL'), show(withdrawals));

  const acc101 = await call('GET', '/transactions?accountNumber=acc101&limit=100', { token: teller });
  check('filter by account number (lower-case accepted)', acc101.status === 200 && data(acc101).items.length > 0 && data(acc101).items.every((t) => t.account.accountNumber === 'ACC101'), show(acc101));

  const balance101 = await call('GET', '/accounts/number/ACC101', { token: teller });
  const t101 = data(acc101).totals;
  check('LEDGER CHECK: ACC101 balance = total deposits - total withdrawals',
    cents(data(balance101).account.balance) === cents(t101.depositTotal) - cents(t101.withdrawalTotal),
    `balance=${data(balance101).account.balance} deposits=${t101.depositTotal} withdrawals=${t101.withdrawalTotal}`);

  const blankFilters = await call('GET', '/transactions?type=&status=&from=&to=&accountNumber=&reference=', { token: teller });
  check('empty filter values from a form are accepted', blankFilters.status === 200, show(blankFilters));

  const reversed = await call('GET', '/transactions?from=2026-11-30&to=2026-11-01', { token: teller });
  check('a reversed date range is rejected (400)', reversed.status === 400 && reversed.json.code === 'VALIDATION_ERROR', show(reversed));
  const farPast = await call('GET', '/transactions?from=2000-01-01&to=2000-01-02', { token: teller });
  check('a date range with no transactions returns an empty list', farPast.status === 200 && data(farPast).items.length === 0 && data(farPast).pagination.total === 0, show(farPast));

  const ref = items[0].referenceNumber;
  const byRef = await call('GET', `/transactions?reference=${ref.slice(-6).toLowerCase()}`, { token: teller });
  check('search by part of a reference number (case-insensitive)', byRef.status === 200 && data(byRef).items.some((t) => t.referenceNumber === ref), show(byRef));

  const one = await call('GET', `/transactions/${items[0].id}`, { token: teller });
  check('transaction details by id', one.status === 200 && data(one).transaction.referenceNumber === ref && data(one).transaction.performedBy.fullName.length > 0, show(one));
  check('an invalid transaction id is rejected (400)', (await call('GET', '/transactions/not-a-uuid', { token: teller })).status === 400);
  check('an unknown transaction id gives 404', (await call('GET', '/transactions/6f0c2f0e-2f7a-4b0e-9d0a-3a8f5f0f0a11', { token: teller })).status === 404);
  check('transactions cannot be edited (PUT has no route -> 404)', (await call('PUT', `/transactions/${items[0].id}`, { token: admin, body: { amount: 1 } })).status === 404);
  check('transactions cannot be deleted (DELETE has no route -> 404)', (await call('DELETE', `/transactions/${items[0].id}`, { token: admin })).status === 404);
  check('history requires a token (401)', (await call('GET', '/transactions')).status === 401);

  // ---------- customers only see their own transactions ----------
  const mine = await call('GET', '/transactions?limit=100', { token: abebe });
  check('Abebe sees only transactions on his own accounts', mine.status === 200 && data(mine).items.length > 0 && data(mine).items.every((t) => t.customer.customerNumber === 'CUS-0001'), show(mine));
  const widen = await call('GET', '/transactions?accountNumber=ACC103', { token: abebe });
  check("Abebe cannot read Tigist's account history by filtering (empty result)", widen.status === 200 && data(widen).items.length === 0, show(widen));
  const tigistTx = await call('GET', '/transactions?accountNumber=ACC103&limit=1', { token: teller });
  const otherTx = await call('GET', `/transactions/${data(tigistTx).items[0].id}`, { token: abebe });
  check("Abebe cannot open one of Tigist's transactions (404)", otherTx.status === 404, show(otherTx));

  // ---------- per-account history ----------
  const accId101 = data(balance101).account.id;
  const hist = await call('GET', `/accounts/${accId101}/transactions`, { token: teller });
  check('account history for ACC101 (teller)', hist.status === 200 && data(hist).items.length > 0 && data(hist).items.every((t) => t.account.accountNumber === 'ACC101'), show(hist));
  check('account history for his own account (Abebe)', (await call('GET', `/accounts/${accId101}/transactions`, { token: abebe })).status === 200);
  const accId103 = data(await call('GET', '/accounts/number/ACC103', { token: teller })).account.id;
  check("Abebe cannot read the history of Tigist's account (404)", (await call('GET', `/accounts/${accId103}/transactions`, { token: abebe })).status === 404);

  // ---------- CSV statements ----------
  const evil = '=HYPERLINK("http://example.com","click")';
  const dep = await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: 'ACC104', amount: 1, description: evil } });
  check('setup: deposit with a spreadsheet-formula description', dep.status === 201, show(dep));

  const csv = await call('GET', '/transactions/export?accountNumber=ACC104', { token: teller });
  const lines = csv.text.split('\r\n').filter((l) => l.length > 0);
  const total104 = data(await call('GET', '/transactions?accountNumber=ACC104&limit=100', { token: teller })).pagination.total;
  check('CSV export: 200, text/csv, attachment file name', csv.status === 200 && csv.type.startsWith('text/csv') && csv.disposition.includes('statement-ACC104.csv'), `${csv.status} ${csv.type} ${csv.disposition}`);
  check('CSV export: UTF-8 BOM and the expected header', csv.text.charCodeAt(0) === 0xfeff && lines[0].slice(1).startsWith('Reference,Date (UTC),Type,Account,Customer,Amount'), lines[0]);
  check('CSV export: one row per transaction', lines.length - 1 === total104, `rows=${lines.length - 1}, transactions=${total104}`);
  check('CSV export: formula in the description is neutralized', csv.text.includes("'=HYPERLINK") && !csv.text.includes(',=HYPERLINK') && !csv.text.includes(',"=HYPERLINK"'), csv.text.slice(-300));

  const emptyCsv = await call('GET', '/transactions/export?from=2000-01-01&to=2000-01-02', { token: teller });
  check('CSV export of an empty range has only the header', emptyCsv.status === 200 && emptyCsv.text.split('\r\n').filter((l) => l).length === 1, emptyCsv.text.slice(0, 200));

  const ownCsv = await call('GET', '/transactions/export', { token: abebe });
  check('Abebe exports only his own transactions', ownCsv.status === 200 && ownCsv.text.includes('ACC101') && !ownCsv.text.includes('ACC103') && !ownCsv.text.includes('ACC104'), ownCsv.text.slice(0, 200));
  const otherCsv = await call('GET', '/transactions/export?accountNumber=ACC103', { token: abebe });
  check("Abebe cannot export Tigist's account (header only)", otherCsv.status === 200 && !otherCsv.text.includes('ACC103'), otherCsv.text.slice(0, 200));
  check('export requires a token (401)', (await call('GET', '/transactions/export')).status === 401);

  // ---------- dashboards ----------
  const adminSum = await call('GET', `/dashboard/summary?tzOffset=${TZ}`, { token: admin });
  const A = data(adminSum);
  check('admin summary: customers, accounts and money totals', adminSum.status === 200 && A.role === 'ADMIN' && A.totals.customers >= 4 && A.totals.accounts >= 5 &&
    A.totals.activeAccounts + A.totals.suspendedAccounts === A.totals.accounts && A.totals.suspendedAccounts >= 1, show(adminSum));
  check('LEDGER CHECK: total balance of all accounts = all deposits - all withdrawals',
    cents(A.totals.totalBalance) === cents(A.totals.depositTotal) - cents(A.totals.withdrawalTotal),
    `balance=${A.totals.totalBalance} deposits=${A.totals.depositTotal} withdrawals=${A.totals.withdrawalTotal}`);
  check('admin summary: recent transactions and activities', A.recentTransactions.length > 0 && A.recentTransactions.length <= 8 && A.recentActivities.length > 0 && 'today' in A, show(adminSum));

  const tellerSum = await call('GET', `/dashboard/summary?tzOffset=${TZ}`, { token: teller });
  check('teller summary: own work today and all time', tellerSum.status === 200 && data(tellerSum).role === 'TELLER' && data(tellerSum).allTime.count >= 12 && typeof data(tellerSum).today.depositTotal === 'string', show(tellerSum));

  const custSum = await call('GET', '/dashboard/summary', { token: abebe });
  const C = data(custSum);
  check('customer summary: own accounts and total balance', custSum.status === 200 && C.role === 'CUSTOMER' && C.accounts.length >= 2 &&
    cents(C.totalBalance) === C.accounts.reduce((s, a) => s + cents(a.balance), 0), show(custSum));
  check('dashboard requires a token (401)', (await call('GET', '/dashboard/summary')).status === 401);

  // ---------- chart data ----------
  const stats = await call('GET', `/dashboard/transaction-statistics?days=90&tzOffset=${TZ}`, { token: admin });
  const S = data(stats);
  const todayLocal = new Date(Date.now() + TZ * 60000).toISOString().slice(0, 10);
  check('statistics: 90 consecutive days ending today (no gaps)', stats.status === 200 && S.series.length === 90 && S.to === todayLocal &&
    S.series.every((d, i) => i === 0 || d.date > S.series[i - 1].date), `to=${S.to} today=${todayLocal} length=${S.series && S.series.length}`);
  const refreshed = data(await call('GET', `/dashboard/summary?tzOffset=${TZ}`, { token: admin }));
  check('CHART CHECK: chart totals equal dashboard totals', S.totals.depositTotal === refreshed.totals.depositTotal && S.totals.withdrawalTotal === refreshed.totals.withdrawalTotal &&
    S.totals.count === refreshed.totals.count, `chart=${JSON.stringify(S.totals)} summary=${refreshed.totals.depositTotal}/${refreshed.totals.withdrawalTotal}/${refreshed.totals.count}`);
  const week = await call('GET', '/dashboard/transaction-statistics?days=7', { token: teller });
  check('statistics for a teller (own transactions), 7 days', week.status === 200 && data(week).series.length === 7, show(week));
  check('statistics for a customer (own accounts)', (await call('GET', '/dashboard/transaction-statistics', { token: abebe })).status === 200);
  check('statistics: more than 90 days is rejected (400)', (await call('GET', '/dashboard/transaction-statistics?days=91', { token: admin })).status === 400);

  // ---------- audit logs (admin only) ----------
  const logs = await call('GET', '/audit-logs?limit=50', { token: admin });
  check('admin reads the audit log', logs.status === 200 && data(logs).items.length > 0 && 'user' in data(logs).items[0], show(logs));
  const loginLogs = await call('GET', '/audit-logs?action=LOGIN_SUCCESS&limit=50', { token: admin });
  check('audit log filter by action', loginLogs.status === 200 && data(loginLogs).items.length > 0 && data(loginLogs).items.every((l) => l.action === 'LOGIN_SUCCESS'), show(loginLogs));
  const exportLogs = await call('GET', '/audit-logs?action=STATEMENT_EXPORTED', { token: admin });
  check('CSV exports are recorded in the audit log', exportLogs.status === 200 && data(exportLogs).items.length > 0, show(exportLogs));
  check('a teller cannot read the audit log (403)', (await call('GET', '/audit-logs', { token: teller })).status === 403);
  check('a customer cannot read the audit log (403)', (await call('GET', '/audit-logs', { token: abebe })).status === 403);

  // ---------- user management (admin only) ----------
  const users = await call('GET', '/users?limit=100', { token: admin });
  check('admin lists users, without password hashes', users.status === 200 && data(users).items.length >= 4 && !JSON.stringify(users.json).toLowerCase().includes('passwordhash'), show(users));
  const tellersOnly = await call('GET', '/users?role=TELLER', { token: admin });
  check('user filter by role', tellersOnly.status === 200 && data(tellersOnly).items.every((u) => u.role === 'TELLER'), show(tellersOnly));
  check('a teller cannot list users (403)', (await call('GET', '/users', { token: teller })).status === 403);

  const empEmail = `smoke-emp-${stamp}@bank.local`;
  const emp = await call('POST', '/auth/register', { token: admin, body: { fullName: 'Smoke Employee', email: empEmail, password: 'Employee@12345', role: 'TELLER' } });
  const empId = data(emp).user.id;
  const empToken = await login(empEmail, 'Employee@12345');
  check('setup: new employee can use the API', (await call('GET', '/auth/me', { token: empToken })).status === 200);

  const suspend = await call('PUT', `/users/${empId}`, { token: admin, body: { status: 'SUSPENDED' } });
  check('admin suspends the employee', suspend.status === 200 && data(suspend).user.status === 'SUSPENDED', show(suspend));
  const lockedOut = await call('GET', '/auth/me', { token: empToken });
  check('IMMEDIATE LOCKOUT: the employee\'s existing token stops working (403)', lockedOut.status === 403, show(lockedOut));
  const loginBlocked = await call('POST', '/auth/login', { body: { email: empEmail, password: 'Employee@12345' } });
  check('a suspended employee cannot log in (403)', loginBlocked.status === 403, show(loginBlocked));

  const reactivate = await call('PUT', `/users/${empId}`, { token: admin, body: { status: 'ACTIVE' } });
  check('admin re-activates the employee; the old token works again', reactivate.status === 200 && (await call('GET', '/auth/me', { token: empToken })).status === 200, show(reactivate));
  const promote = await call('PUT', `/users/${empId}`, { token: admin, body: { role: 'ADMIN' } });
  check('admin changes the role (TELLER -> ADMIN)', promote.status === 200 && data(promote).user.role === 'ADMIN', show(promote));
  const demote = await call('PUT', `/users/${empId}`, { token: admin, body: { role: 'TELLER' } });
  check('admin changes the role back (ADMIN -> TELLER)', demote.status === 200 && data(demote).user.role === 'TELLER', show(demote));

  const adminId = data(await call('GET', '/auth/me', { token: admin })).user.id;
  const self = await call('PUT', `/users/${adminId}`, { token: admin, body: { status: 'SUSPENDED' } });
  check('an administrator cannot suspend themselves (422)', self.status === 422 && self.json.code === 'SELF_CHANGE_NOT_ALLOWED', show(self));
  const custUser = data(await call('GET', '/users?role=CUSTOMER&limit=1', { token: admin })).items[0];
  const roleOfCustomer = await call('PUT', `/users/${custUser.id}`, { token: admin, body: { role: 'TELLER' } });
  check("a customer login's role cannot be changed (422)", roleOfCustomer.status === 422 && roleOfCustomer.json.code === 'ROLE_CHANGE_NOT_ALLOWED', show(roleOfCustomer));
  check('a teller cannot change users (403)', (await call('PUT', `/users/${empId}`, { token: teller, body: { status: 'SUSPENDED' } })).status === 403);
  check('user update rejects unknown fields (400)', (await call('PUT', `/users/${empId}`, { token: admin, body: { status: 'ACTIVE', passwordHash: 'x' } })).status === 400);

  console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) FAILED.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Could not run the checks:', err.message);
  process.exit(1);
});
