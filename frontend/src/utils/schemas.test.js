import {
  moneyOperationSchema, toMoneyPayload, customerCreateSchema, toCustomerPayload,
  customerEditSchema, toCustomerUpdate, accountCreateSchema, toAccountPayload, employeeSchema, toEmployeePayload,
} from './schemas';

const messages = (result) => (result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));

describe('deposit / withdraw form', () => {
  const valid = { accountNumber: ' acc101 ', amount: '1500.5', description: '  Salary  ' };

  test('accepts valid input and builds the API payload', () => {
    expect(moneyOperationSchema.safeParse(valid).success).toBe(true);
    expect(toMoneyPayload(valid)).toEqual({ accountNumber: 'ACC101', amount: '1500.50', description: 'Salary' });
    expect(toMoneyPayload({ ...valid, description: '' })).toEqual({ accountNumber: 'ACC101', amount: '1500.50' });
  });

  test('rejects bad amounts with a specific message', () => {
    const msg = (amount) => messages(moneyOperationSchema.safeParse({ ...valid, amount }))[0];
    expect(msg('')).toBe('amount: Amount is required');
    expect(msg('abc')).toMatch(/like 1500/);
    expect(msg('1.234')).toMatch(/like 1500/);
    expect(msg('-5')).toMatch(/like 1500/);
    expect(msg('0')).toBe('amount: Amount must be greater than zero');
    expect(msg('0.00')).toBe('amount: Amount must be greater than zero');
    expect(msg('99999999999999999')).toBe('amount: Amount is too large');
  });

  test('rejects bad account numbers', () => {
    for (const bad of ['', 'AB', '1ACC', 'ACC-1', 'TOOLONGACCOUNT']) {
      expect(moneyOperationSchema.safeParse({ ...valid, accountNumber: bad }).success).toBe(false);
    }
  });
});

describe('customer registration form', () => {
  const base = { fullName: 'Mulu Tesfaye', phone: '+251911000003', email: '', address: '', dateOfBirth: '', createLogin: false, password: '' };

  test('a customer without a login only needs a name and phone', () => {
    expect(customerCreateSchema.safeParse(base).success).toBe(true);
    expect(toCustomerPayload(base)).toEqual({ fullName: 'Mulu Tesfaye', phone: '+251911000003' });
  });

  test('a login needs an email and a strong password', () => {
    const noEmail = messages(customerCreateSchema.safeParse({ ...base, createLogin: true, password: 'Customer@12345' }));
    expect(noEmail).toEqual(['email: Email is required to create a login']);
    const weak = messages(customerCreateSchema.safeParse({ ...base, createLogin: true, email: 'm@example.com', password: 'weak' }));
    expect(weak[0]).toMatch(/^password:/);
    const ok = { ...base, createLogin: true, email: 'M@Example.com', password: 'Customer@12345' };
    expect(customerCreateSchema.safeParse(ok).success).toBe(true);
    expect(toCustomerPayload(ok)).toEqual({ fullName: 'Mulu Tesfaye', phone: '+251911000003', email: 'm@example.com', password: 'Customer@12345' });
  });

  test('the password is not sent when no login is requested', () => {
    expect(toCustomerPayload({ ...base, password: 'Secret@1234' }).password).toBeUndefined();
  });

  test('validates phone, email and date of birth', () => {
    expect(customerCreateSchema.safeParse({ ...base, phone: 'abc' }).success).toBe(false);
    expect(customerCreateSchema.safeParse({ ...base, email: 'not-an-email' }).success).toBe(false);
    expect(customerCreateSchema.safeParse({ ...base, dateOfBirth: '2020-02-31' }).success).toBe(false);
    expect(customerCreateSchema.safeParse({ ...base, dateOfBirth: '2999-01-01' }).success).toBe(false);
    expect(customerCreateSchema.safeParse({ ...base, dateOfBirth: '1990-01-20' }).success).toBe(true);
    const payload = toCustomerPayload({ ...base, dateOfBirth: '1990-01-20', address: ' Injibara ' });
    expect(payload.dateOfBirth).toBe('1990-01-20');
    expect(payload.address).toBe('Injibara');
  });

  test('the edit form turns blank fields into null so they can be cleared', () => {
    const values = { fullName: ' Abebe Kebede ', phone: '0911000001', address: '', dateOfBirth: '' };
    expect(customerEditSchema.safeParse(values).success).toBe(true);
    expect(toCustomerUpdate(values)).toEqual({ fullName: 'Abebe Kebede', phone: '0911000001', address: null, dateOfBirth: null });
  });
});

describe('account and employee forms', () => {
  const customerId = '6f0c2f0e-2f7a-4b0e-9d0a-3a8f5f0f0a11';

  test('opening an account: customer and type are required, the deposit is optional', () => {
    expect(accountCreateSchema.safeParse({ customerId, accountType: 'SAVINGS', initialDeposit: '' }).success).toBe(true);
    expect(toAccountPayload({ customerId, accountType: 'CURRENT', initialDeposit: '1000.5' })).toEqual({ customerId, accountType: 'CURRENT', initialDeposit: '1000.50' });
    expect(toAccountPayload({ customerId, accountType: 'CURRENT', initialDeposit: '' })).toEqual({ customerId, accountType: 'CURRENT' });
    expect(accountCreateSchema.safeParse({ customerId: '', accountType: 'SAVINGS', initialDeposit: '' }).success).toBe(false);
    expect(accountCreateSchema.safeParse({ customerId, accountType: 'GOLD', initialDeposit: '' }).success).toBe(false);
    expect(accountCreateSchema.safeParse({ customerId, accountType: 'SAVINGS', initialDeposit: '0' }).success).toBe(false);
  });

  test('registering an employee', () => {
    const values = { fullName: ' New Teller ', email: ' New@Bank.Local ', password: 'Teller@12345', role: 'TELLER' };
    expect(employeeSchema.safeParse(values).success).toBe(true);
    expect(toEmployeePayload(values)).toEqual({ fullName: 'New Teller', email: 'new@bank.local', password: 'Teller@12345', role: 'TELLER' });
    expect(employeeSchema.safeParse({ ...values, role: 'CUSTOMER' }).success).toBe(false);
    expect(employeeSchema.safeParse({ ...values, password: 'short' }).success).toBe(false);
  });
});
