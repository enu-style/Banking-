'use strict';

// Usage (server must be running):  node scripts/smoke-compiler.js
// Exercises the compiler API and the BankLang executor against the real database:
// compile, execute, rollback, concurrency, history and access rules.
// It creates a few new accounts (PRG####, ZRB####) and moves small amounts on ACC101-ACC104.
// Run "npm run db:reset" afterwards to return to the clean demo data.

const BASE = process.env.API_URL || 'http://localhost:5000/api';

async function call(method, path, { token, body } = {}) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch (e) {
    /* not JSON */
  }
  return { status: res.status, json, text };
}

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  -> ${detail}` : ''}`);
}
const show = (r) => (r.json ? JSON.stringify(r.json).slice(0, 500) : r.text.slice(0, 500));
const data = (r) => (r.json && r.json.data) || {};
const cents = (s) => Math.round(parseFloat(s) * 100);

async function login(email, password) {
  const r = await call('POST', '/auth/login', { body: { email, password } });
  if (r.status !== 200) throw new Error(`Login failed for ${email}: ${show(r)}`);
  return r.json.data.token;
}

async function main() {
  const teller = await login('teller@bank.local', 'Teller@12345');
  const admin = await login('admin@bank.local', 'Admin@12345');
  const abebe = await login('abebe@example.com', 'Customer@12345');
  const tellerId = data(await call('GET', '/auth/me', { token: teller })).user.id;
  const abebeCustomerId = data(await call('GET', '/customers?search=abebe', { token: teller })).items[0].id;

  const balanceOf = async (n) => data(await call('GET', `/accounts/number/${n}`, { token: teller })).account.balance;
  const txTotal = async (n) => data(await call('GET', `/transactions?accountNumber=${n}&limit=100`, { token: teller })).pagination.total;
  const compile = (source, token = teller) => call('POST', '/compiler/compile', { token, body: { source } });
  const execute = (source, customerId, token = teller) => call('POST', '/compiler/execute', { token, body: customerId ? { source, customerId } : { source } });

  // ---------- examples and access ----------
  const exRes = await call('GET', '/compiler/examples', { token: teller });
  const examples = data(exRes).examples || [];
  check('teller gets the example programs', exRes.status === 200 && examples.length >= 10 && examples.every((e) => e.id && e.source && e.category), show(exRes));
  const byId = (id) => examples.find((e) => e.id === id);

  check('a customer cannot use the compiler (403)', (await call('GET', '/compiler/examples', { token: abebe })).status === 403 &&
    (await compile('balance ACC101;', abebe)).status === 403 && (await call('GET', '/compiler/history', { token: abebe })).status === 403);
  check('the compiler requires a token (401)', (await call('POST', '/compiler/compile', { body: { source: 'balance ACC101;' } })).status === 401);

  for (const ex of examples) {
    const r = await compile(ex.source);
    const d = data(r);
    const ok = ex.category === 'valid'
      ? r.status === 200 && d.success === true
      : r.status === 200 && d.success === false && d.failedPhase === ex.expected.failedPhase && d.errors.some((e) => e.code === ex.expected.code);
    check(`example "${ex.id}" ${ex.category === 'valid' ? 'compiles' : `fails in the ${ex.expected.failedPhase} phase (${ex.expected.code})`}`, ok, show(r));
  }

  // ---------- compile: every phase is returned, nothing is changed ----------
  const sample = byId('sample-program');
  const sampleName = sample.source.match(/PRG\d{4}/)[0];
  const comp = await compile(sample.source);
  const C = data(comp);
  check('compile returns tokens, parse tree and symbol table', comp.status === 200 && C.success && C.tokens.length > 10 && C.parseTreeText.includes('<program>') &&
    C.symbolTable.length === 1 && C.symbolTable[0].finalBalance === '6500', show(comp));
  check('compile returns three-address code, optimized code and target code', C.tac.includes('t1 = balance[') && C.optimizedTac.split('\n').length < C.tac.split('\n').length &&
    C.optimizationVerified === true && C.targetCode.startsWith('; SIMULATED') && C.optimizationLog.length > 0, show(comp));
  check('compiling changes nothing in the bank (the account does not exist)', (await call('GET', `/accounts/number/${sampleName}`, { token: teller })).status === 404);
  check('compile reports an execution id', /^[0-9a-f-]{36}$/.test(C.executionId));

  const existing = data(await compile(byId('existing-account').source));
  check('an existing account is read from the database and is NOT folded by the optimizer', existing.success && existing.symbolTable[0].origin === 'database' && existing.optimizedTac === existing.tac, JSON.stringify(existing.symbolTable));

  check('an administrator can compile (200)', (await compile(sample.source, admin)).status === 200);
  check('empty source is rejected (400)', (await call('POST', '/compiler/compile', { token: teller, body: { source: '' } })).status === 400);
  check('source over 10,000 characters is rejected (400)', (await call('POST', '/compiler/compile', { token: teller, body: { source: 'a'.repeat(10001) } })).status === 400);
  check('non-text source and unknown fields are rejected (400)', (await call('POST', '/compiler/compile', { token: teller, body: { source: 5 } })).status === 400 &&
    (await call('POST', '/compiler/compile', { token: teller, body: { source: 'balance ACC101;', optimize: false } })).status === 400);

  // ---------- execute ----------
  const noCust = await execute(sample.source);
  check('a program that creates accounts needs a customer (400 CUSTOMER_REQUIRED)', noCust.status === 400 && noCust.json.code === 'CUSTOMER_REQUIRED', show(noCust));
  check('... and nothing was created', (await call('GET', `/accounts/number/${sampleName}`, { token: teller })).status === 404);

  check('an administrator cannot execute programs (403)', (await execute(sample.source, abebeCustomerId, admin)).status === 403);

  const run = await execute(sample.source, abebeCustomerId);
  const R = data(run);
  check('the sample program executes: 4 statements OK, balance inquiry printed', run.status === 200 && R.execution.status === 'EXECUTED' &&
    R.execution.statements.length === 4 && R.execution.statements.every((s) => s.status === 'OK') && R.execution.output[0] === `${sampleName} balance: 6500.00`, show(run));
  check('the database balances match the compiler\'s prediction (6500.00)', R.execution.matchesPrediction === true &&
    R.execution.finalBalances[0].accountNumber === sampleName && R.execution.finalBalances[0].balance === '6500.00', JSON.stringify(R.execution.finalBalances));

  const acc = data(await call('GET', `/accounts/number/${sampleName}`, { token: teller })).account;
  check('the account exists with balance 6500.00, owned by the chosen customer', acc && acc.balance === '6500.00' && acc.customer.customerNumber === 'CUS-0001' && acc.accountType === 'SAVINGS', JSON.stringify(acc));

  const ledger = data(await call('GET', `/transactions?accountNumber=${sampleName}&limit=100`, { token: teller }));
  const shortId = R.executionId.slice(0, 8);
  check('every operation was recorded as a real transaction (opening deposit, deposit, withdrawal)', ledger.pagination.total === 3 &&
    ledger.totals.depositTotal === '7000.00' && ledger.totals.withdrawalTotal === '500.00' &&
    ledger.items.some((t) => t.description === 'Opening deposit') && ledger.items.filter((t) => t.description && t.description.startsWith(`BankLang ${shortId} line`)).length === 2, JSON.stringify(ledger.items.map((t) => t.description)));
  check('the owner can see the new account (customer view)', (await call('GET', `/accounts/number/${sampleName}`, { token: abebe })).status === 200);

  const again = await execute(sample.source, abebeCustomerId);
  check('running the same program again is refused by the compiler (duplicate account) and NOT executed', data(again).success === false &&
    data(again).failedPhase === 'semantic' && data(again).execution.status === 'NOT_EXECUTED', show(again));
  check('... and no extra transactions were created', (await txTotal(sampleName)) === 3);

  const before104 = await balanceOf('ACC104');
  const onExisting = await execute('deposit ACC104, 2000;\nwithdraw ACC104, 500;\nbalance ACC104;');
  check('a program on an existing account executes without a customerId', data(onExisting).execution.status === 'EXECUTED' &&
    cents(data(onExisting).execution.finalBalances[0].balance) === cents(before104) + 150000 && data(onExisting).execution.matchesPrediction === true, show(onExisting));

  const lexical = await execute('deposit ACC104, 20@0;');
  check('a program with a lexical error is NOT executed', data(lexical).success === false && data(lexical).failedPhase === 'lexical' && data(lexical).execution.status === 'NOT_EXECUTED', show(lexical));

  const opt = byId('optimization-demo');
  const optRun = await execute(opt.source, abebeCustomerId);
  const O = data(optRun);
  check('optimization demo: 1300.25 in the database, and the optimizer shrank the code', O.execution.status === 'EXECUTED' &&
    O.execution.finalBalances[0].balance === '1300.25' && O.optimizedTac.includes('1300.25') && O.optimizedTac.split('\n').length < O.tac.split('\n').length, show(optRun));

  // ---------- atomic rollback ----------
  const rbName = `ZRB${Math.floor(1000 + Math.random() * 9000)}`;
  const before = { balance: await balanceOf('ACC104'), count: await txTotal('ACC104') };
  const ghostCustomer = '6f0c2f0e-2f7a-4b0e-9d0a-3a8f5f0f0a11';
  const rb = await execute(`deposit ACC104, 50;\naccount ${rbName} = 100;`, ghostCustomer);
  const RB = data(rb).execution;
  check('ROLLBACK: the 2nd statement fails, so the 1st (a real deposit) is undone', rb.status === 200 && RB.status === 'ROLLED_BACK' &&
    RB.statements[0].status === 'ROLLED_BACK' && RB.statements[1].status === 'FAILED' && RB.error.line === 2, show(rb));
  check('ROLLBACK: ACC104 balance and transaction count are exactly as before', (await balanceOf('ACC104')) === before.balance && (await txTotal('ACC104')) === before.count);
  check('ROLLBACK: the account that was being created does not exist', (await call('GET', `/accounts/number/${rbName}`, { token: teller })).status === 404);

  // ---------- limits ----------
  const long = new Array(51).fill('balance ACC101;').join('\n');
  check('a program with more than 50 statements compiles...', data(await compile(long)).success === true);
  const tooLong = await execute(long);
  check('... but is not executed (400 PROGRAM_TOO_LONG)', tooLong.status === 400 && tooLong.json.code === 'PROGRAM_TOO_LONG', show(tooLong));

  // ---------- concurrency ----------
  const b101 = await balanceOf('ACC101');
  const b102 = await balanceOf('ACC102');
  const progA = 'withdraw ACC102, 1;\nwithdraw ACC101, 1;';
  const progB = 'withdraw ACC101, 1;\nwithdraw ACC102, 1;';
  const crossing = await Promise.all([...Array(5)].flatMap(() => [execute(progA), execute(progB)]));
  const allExecuted = crossing.every((r) => r.status === 200 && data(r).execution && data(r).execution.status === 'EXECUTED');
  check('NO DEADLOCK: 10 programs lock ACC101 and ACC102 in opposite orders, and all 10 execute', allExecuted,
    crossing.map((r) => (data(r).execution ? data(r).execution.status : r.status)).join(','));
  check('... and each account lost exactly 10.00', cents(await balanceOf('ACC101')) === cents(b101) - 1000 && cents(await balanceOf('ACC102')) === cents(b102) - 1000);

  // Make the race repeatable: bring ACC103 up to at least 8000, then try to spend 60% of it twice.
  const cur103 = cents(await balanceOf('ACC103'));
  if (cur103 < 800000) {
    const topUp = ((800000 - cur103) / 100).toFixed(2); // exact: whole cents
    await call('POST', '/transactions/deposit', { token: teller, body: { accountNumber: 'ACC103', amount: topUp, description: 'smoke setup' } });
  }
  const start103 = cents(await balanceOf('ACC103'));
  const spend = Math.floor((start103 / 100) * 0.6);
  const race = await Promise.all([execute(`withdraw ACC103, ${spend};`), execute(`withdraw ACC103, ${spend};`)]);
  const outcomes = race.map((r) => data(r).execution && data(r).execution.status).sort();
  const loser = race.find((r) => data(r).execution && data(r).execution.status === 'ROLLED_BACK');
  check('RACE: both programs passed compilation, but at execution exactly one wins and one is rolled back', race.every((r) => data(r).success === true) &&
    outcomes.join(',') === 'EXECUTED,ROLLED_BACK' && loser && data(loser).execution.error.code === 'INSUFFICIENT_FUNDS', outcomes.join(','));
  check('RACE: the balance went down once, not twice', cents(await balanceOf('ACC103')) === start103 - spend * 100);

  // ---------- history ----------
  const hist = await call('GET', '/compiler/history?limit=100', { token: teller });
  const items = data(hist).items || [];
  const statuses = new Set(items.map((i) => i.executionStatus));
  check('teller history: only own runs, with executed, rolled back and not executed runs', hist.status === 200 && items.length > 10 &&
    items.every((i) => i.user.id === tellerId) && statuses.has('EXECUTED') && statuses.has('ROLLED_BACK') && statuses.has('NOT_EXECUTED'), [...statuses].join(','));
  const failedOnly = await call('GET', '/compiler/history?status=FAILED&limit=100', { token: teller });
  check('history filter by compilation status', failedOnly.status === 200 && data(failedOnly).items.length > 0 && data(failedOnly).items.every((i) => i.compilationStatus === 'FAILED'), show(failedOnly));

  const adminCompile = await compile('balance ACC101;', admin);
  const adminHist = await call('GET', '/compiler/history?limit=100', { token: admin });
  check('admin history shows runs of every user', adminHist.status === 200 && data(adminHist).items.some((i) => i.user.role === 'TELLER') &&
    data(adminHist).items.some((i) => i.user.role === 'ADMIN') && data(adminHist).pagination.total >= data(hist).pagination.total, show(adminHist));

  const detail = await call('GET', `/compiler/history/${R.executionId}`, { token: teller });
  const D = data(detail).run || {};
  check('history detail returns the stored source and every phase output', detail.status === 200 && D.sourceCode === sample.source && D.tokens.length > 10 &&
    D.symbolTable.length === 1 && typeof D.tac === 'string' && typeof D.optimizedTac === 'string' && D.targetCode.startsWith('; SIMULATED') && D.execution.status === 'EXECUTED' && D.failedPhase === null, show(detail));
  const failedDetail = data(await call('GET', `/compiler/history/${data(lexical).executionId}`, { token: teller })).run;
  check('history detail of a failed run keeps its errors', failedDetail.compilationStatus === 'FAILED' && failedDetail.failedPhase === 'lexical' && failedDetail.errors[0].phase === 'lexical' && failedDetail.errorMessage.includes('lexical'), JSON.stringify(failedDetail && failedDetail.errors));
  check("a teller cannot open an administrator's run (404)", (await call('GET', `/compiler/history/${data(adminCompile).executionId}`, { token: teller })).status === 404);
  check('an administrator can open any run', (await call('GET', `/compiler/history/${R.executionId}`, { token: admin })).status === 200);
  check('an invalid history id is rejected (400)', (await call('GET', '/compiler/history/not-a-uuid', { token: teller })).status === 400);

  // ---------- audit and integrity ----------
  const audit = await call('GET', '/audit-logs?action=BANKLANG_EXECUTED&limit=100', { token: admin });
  check('every executed program is in the audit log', audit.status === 200 && data(audit).items.length >= 4, show(audit));

  for (const n of ['ACC101', 'ACC102', 'ACC103', 'ACC104', sampleName]) {
    const t = data(await call('GET', `/transactions?accountNumber=${n}&limit=100`, { token: teller })).totals;
    check(`LEDGER CHECK ${n}: balance = deposits - withdrawals`, cents(await balanceOf(n)) === cents(t.depositTotal) - cents(t.withdrawalTotal), `${await balanceOf(n)} vs ${t.depositTotal}-${t.withdrawalTotal}`);
  }
  const sum = data(await call('GET', '/dashboard/summary?tzOffset=180', { token: admin })).totals;
  check('LEDGER CHECK (whole bank): total balance = all deposits - all withdrawals', cents(sum.totalBalance) === cents(sum.depositTotal) - cents(sum.withdrawalTotal), JSON.stringify(sum));

  console.log(failed === 0 ? '\nAll checks passed.' : `\n${failed} check(s) FAILED.`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('Could not run the checks:', err.message);
  process.exit(1);
});
