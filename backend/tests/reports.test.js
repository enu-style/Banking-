'use strict';

const { dayStartUtc, dayRange, localDateString, dayWindow } = require('../src/utils/dates');
const { csvCell, toCsv } = require('../src/utils/csv');
const { summarizeGroups, bucketDaily, sumSeries } = require('../src/utils/stats');
const { listTransactionsQuery, exportTransactionsQuery } = require('../src/validators/transaction.validators');
const { statisticsQuery } = require('../src/validators/dashboard.validators');
const { updateUserSchema, listAuditLogsQuery } = require('../src/validators/admin.validators');
const { assertUserChangeAllowed } = require('../src/services/user.rules');

const iso = (d) => d.toISOString();

describe('date helpers (time zones)', () => {
  test('a local day starts at a different UTC instant depending on the offset', () => {
    expect(iso(dayStartUtc('2026-11-26', 0))).toBe('2026-11-26T00:00:00.000Z');
    expect(iso(dayStartUtc('2026-11-26', 180))).toBe('2026-11-25T21:00:00.000Z'); // Ethiopia, UTC+3
  });

  test('dayRange covers whole local days, both ends inclusive', () => {
    const r = dayRange('2026-11-26', '2026-11-26', 180);
    expect(iso(r.gte)).toBe('2026-11-25T21:00:00.000Z');
    expect(iso(r.lt)).toBe('2026-11-26T21:00:00.000Z');
    expect(dayRange(undefined, undefined, 0)).toEqual({});
    expect(Object.keys(dayRange('2026-11-01', undefined, 0))).toEqual(['gte']);
  });

  test('a late-evening UTC time is already "tomorrow" in Ethiopia', () => {
    const t = new Date('2026-11-25T22:30:00Z');
    expect(localDateString(t, 0)).toBe('2026-11-25');
    expect(localDateString(t, 180)).toBe('2026-11-26');
  });

  test('dayWindow returns consecutive local dates ending today', () => {
    const w = dayWindow(3, 180, new Date('2026-11-25T22:30:00Z'));
    expect(w.dates).toEqual(['2026-11-24', '2026-11-25', '2026-11-26']);
    expect(iso(w.since)).toBe('2026-11-23T21:00:00.000Z');
  });

  test('dayWindow works across a month boundary', () => {
    expect(dayWindow(3, 0, new Date('2026-12-01T05:00:00Z')).dates).toEqual(['2026-11-29', '2026-11-30', '2026-12-01']);
    expect(dayWindow(1, 0, new Date('2026-12-01T05:00:00Z')).dates).toEqual(['2026-12-01']);
  });
});

describe('CSV export safety', () => {
  test('quotes cells that contain commas, quotes or line breaks', () => {
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell('line1\nline2')).toBe('"line1\nline2"');
    expect(csvCell('500.00')).toBe('500.00');
    expect(csvCell(null)).toBe('');
    expect(csvCell(undefined)).toBe('');
  });

  test('neutralizes spreadsheet formulas (CSV injection)', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('+5')).toBe("'+5");
    expect(csvCell('-2')).toBe("'-2");
    expect(csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(csvCell('=HYPERLINK("http://x","y")')).toBe('"\'=HYPERLINK(""http://x"",""y"")"');
  });

  test('toCsv writes a BOM, a header, and one CRLF-separated line per row', () => {
    const csv = toCsv(
      [
        { header: 'Ref', value: (r) => r.ref },
        { header: 'Note', value: (r) => r.note },
      ],
      [{ ref: 'T1', note: 'ok' }, { ref: 'T2', note: '=cmd' }]
    );
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split('\r\n')).toEqual(['Ref,Note', 'T1,ok', "T2,'=cmd", '']);
  });
});

describe('dashboard statistics helpers', () => {
  test('summarizeGroups adds deposits and withdrawals exactly', () => {
    const s = summarizeGroups([
      { transactionType: 'DEPOSIT', _sum: { amount: '12500.10' }, _count: { _all: 3 } },
      { transactionType: 'WITHDRAWAL', _sum: { amount: { toFixed: (n) => (1200.2).toFixed(n) } }, _count: { _all: 2 } },
    ]);
    expect(s.depositTotal).toBe('12500.10');
    expect(s.withdrawalTotal).toBe('1200.20');
    expect(s.volume).toBe('13700.30');
    expect(s.depositCount).toBe(3);
    expect(s.count).toBe(5);
  });

  test('summarizeGroups handles no transactions at all', () => {
    const s = summarizeGroups([]);
    expect(s.depositTotal).toBe('0.00');
    expect(s.count).toBe(0);
    expect(summarizeGroups([{ transactionType: 'DEPOSIT', _sum: { amount: null }, _count: { _all: 0 } }]).depositTotal).toBe('0.00');
  });

  const dates = ['2026-11-24', '2026-11-25', '2026-11-26'];
  const rows = [
    { createdAt: new Date('2026-11-25T22:30:00Z'), transactionType: 'DEPOSIT', amount: '100.00' }, // 26 Nov in Ethiopia
    { createdAt: new Date('2026-11-25T10:00:00Z'), transactionType: 'WITHDRAWAL', amount: '30.50' },
    { createdAt: new Date('2026-11-25T11:00:00Z'), transactionType: 'WITHDRAWAL', amount: '0.10' },
    { createdAt: new Date('2026-11-20T10:00:00Z'), transactionType: 'DEPOSIT', amount: '999.00' }, // outside the window
  ];

  test('bucketDaily groups by LOCAL day and fills empty days with zeros', () => {
    const series = bucketDaily(rows, dates, 180);
    expect(series.map((d) => d.date)).toEqual(dates);
    expect(series[0]).toEqual({ date: '2026-11-24', depositTotal: '0.00', withdrawalTotal: '0.00', depositCount: 0, withdrawalCount: 0, transactionCount: 0 });
    expect(series[1].withdrawalTotal).toBe('30.60');
    expect(series[1].withdrawalCount).toBe(2);
    expect(series[2].depositTotal).toBe('100.00');
  });

  test('the same transactions fall on different days in UTC', () => {
    const series = bucketDaily(rows, dates, 0);
    expect(series[1].depositTotal).toBe('100.00'); // 22:30 UTC is still the 25th
    expect(series[2].depositTotal).toBe('0.00');
  });

  test('sumSeries equals the sum of the days (and ignores transactions outside the window)', () => {
    const t = sumSeries(bucketDaily(rows, dates, 180));
    expect(t.depositTotal).toBe('100.00');
    expect(t.withdrawalTotal).toBe('30.60');
    expect(t.volume).toBe('130.60');
    expect(t.count).toBe(3);
  });
});

describe('report query validators', () => {
  test('defaults: first page, 20 rows, UTC', () => {
    const d = listTransactionsQuery.safeParse({}).data;
    expect(d.page).toBe(1);
    expect(d.limit).toBe(20);
    expect(d.tzOffset).toBe(0);
  });

  test('empty filter values from a form are treated as "not provided"', () => {
    const r = listTransactionsQuery.safeParse({ type: '', status: '', accountNumber: '', from: '', to: '', reference: '' });
    expect(r.success).toBe(true);
    expect(r.data.type).toBeUndefined();
    expect(r.data.from).toBeUndefined();
  });

  test('values are normalized and coerced from the query string', () => {
    const d = listTransactionsQuery.safeParse({ accountNumber: ' acc101 ', type: 'DEPOSIT', tzOffset: '180', limit: '50', page: '2' }).data;
    expect(d.accountNumber).toBe('ACC101');
    expect(d.tzOffset).toBe(180);
    expect(d.limit).toBe(50);
    expect(d.page).toBe(2);
  });

  test('rejects bad types, impossible dates, reversed ranges and oversized pages', () => {
    expect(listTransactionsQuery.safeParse({ type: 'TRANSFER' }).success).toBe(false);
    expect(listTransactionsQuery.safeParse({ from: '2026-02-30' }).success).toBe(false);
    expect(listTransactionsQuery.safeParse({ from: 'yesterday' }).success).toBe(false);
    expect(listTransactionsQuery.safeParse({ limit: '101' }).success).toBe(false);
    expect(listTransactionsQuery.safeParse({ tzOffset: 'abc' }).success).toBe(false);
    const reversed = listTransactionsQuery.safeParse({ from: '2026-11-30', to: '2026-11-01' });
    expect(reversed.success).toBe(false);
    expect(reversed.error.issues[0].path[0]).toBe('from');
    expect(listTransactionsQuery.safeParse({ from: '2026-11-01', to: '2026-11-01' }).success).toBe(true);
  });

  test('the export accepts the same filters but no pagination', () => {
    const r = exportTransactionsQuery.safeParse({ accountNumber: 'ACC101', from: '2026-11-01' });
    expect(r.success).toBe(true);
    expect(r.data.page).toBeUndefined();
  });

  test('statistics: 30 days by default, at most 90', () => {
    expect(statisticsQuery.safeParse({}).data.days).toBe(30);
    expect(statisticsQuery.safeParse({ days: '7' }).data.days).toBe(7);
    expect(statisticsQuery.safeParse({ days: '91' }).success).toBe(false);
    expect(statisticsQuery.safeParse({ days: '0' }).success).toBe(false);
  });

  test('audit log filters', () => {
    expect(listAuditLogsQuery.safeParse({ action: 'LOGIN_FAILED', from: '2026-11-01' }).success).toBe(true);
    expect(listAuditLogsQuery.safeParse({ userId: 'not-a-uuid' }).success).toBe(false);
  });

  test('user update needs a status or role, only employee roles, no extra fields', () => {
    expect(updateUserSchema.safeParse({}).success).toBe(false);
    expect(updateUserSchema.safeParse({ status: 'SUSPENDED' }).success).toBe(true);
    expect(updateUserSchema.safeParse({ role: 'TELLER' }).success).toBe(true);
    expect(updateUserSchema.safeParse({ role: 'CUSTOMER' }).success).toBe(false);
    expect(updateUserSchema.safeParse({ status: 'DELETED' }).success).toBe(false);
    expect(updateUserSchema.safeParse({ status: 'ACTIVE', passwordHash: 'x' }).success).toBe(false);
  });
});

describe('user management rules', () => {
  const admin = { id: 'u-admin', role: 'ADMIN' };
  const code = (fn) => {
    try {
      fn();
    } catch (e) {
      return e.code;
    }
    return null;
  };

  test('an administrator cannot change their own role or status', () => {
    expect(code(() => assertUserChangeAllowed(admin, { status: 'SUSPENDED' }, admin))).toBe('SELF_CHANGE_NOT_ALLOWED');
    expect(code(() => assertUserChangeAllowed(admin, { role: 'TELLER' }, admin))).toBe('SELF_CHANGE_NOT_ALLOWED');
  });

  test("a customer login's role is fixed, but it can be suspended", () => {
    const customerUser = { id: 'u-cust', role: 'CUSTOMER' };
    expect(code(() => assertUserChangeAllowed(customerUser, { role: 'TELLER' }, admin))).toBe('ROLE_CHANGE_NOT_ALLOWED');
    expect(code(() => assertUserChangeAllowed(customerUser, { status: 'SUSPENDED' }, admin))).toBeNull();
  });

  test('an administrator can change another employee', () => {
    const teller = { id: 'u-teller', role: 'TELLER' };
    expect(code(() => assertUserChangeAllowed(teller, { role: 'ADMIN' }, admin))).toBeNull();
    expect(code(() => assertUserChangeAllowed(teller, { status: 'SUSPENDED' }, admin))).toBeNull();
  });
});
