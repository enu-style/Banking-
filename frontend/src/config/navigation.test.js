import { NAV_ITEMS, getNavFor, groupBySection, canAccess, titleForPath } from './navigation';

const paths = (role) => getNavFor(role).map((i) => i.to);

describe('role-based navigation (mirrors the backend access rules)', () => {
  test('administrator', () => {
    expect(paths('ADMIN')).toEqual(['/dashboard', '/customers', '/accounts', '/transactions', '/compiler', '/users', '/audit-logs']);
  });

  test('teller', () => {
    expect(paths('TELLER')).toEqual(['/dashboard', '/customers', '/accounts', '/deposit', '/withdraw', '/transactions', '/compiler']);
  });

  test('customer sees only their own pages', () => {
    expect(paths('CUSTOMER')).toEqual(['/dashboard', '/accounts', '/transactions']);
  });

  test('only a teller can deposit or withdraw; only an administrator sees users and audit logs', () => {
    expect(canAccess('TELLER', '/deposit')).toBe(true);
    expect(canAccess('ADMIN', '/deposit')).toBe(false);
    expect(canAccess('CUSTOMER', '/withdraw')).toBe(false);
    expect(canAccess('ADMIN', '/audit-logs')).toBe(true);
    expect(canAccess('TELLER', '/audit-logs')).toBe(false);
    expect(canAccess('CUSTOMER', '/compiler')).toBe(false);
    expect(canAccess('CUSTOMER', '/customers')).toBe(false);
  });

  test('unknown paths and unknown roles get no access', () => {
    expect(canAccess('ADMIN', '/nowhere')).toBe(false);
    expect(canAccess('HACKER', '/dashboard')).toBe(false);
    expect(getNavFor('HACKER')).toEqual([]);
  });

  test('customers get their own titles', () => {
    const titles = Object.fromEntries(getNavFor('CUSTOMER').map((i) => [i.to, i.title]));
    expect(titles['/accounts']).toBe('My accounts');
    expect(titles['/transactions']).toBe('My transactions');
    const staff = Object.fromEntries(getNavFor('TELLER').map((i) => [i.to, i.title]));
    expect(staff['/accounts']).toBe('Accounts');
  });

  test('every path is unique and every item has a title, icon, section and at least one role', () => {
    expect(new Set(NAV_ITEMS.map((i) => i.to)).size).toBe(NAV_ITEMS.length);
    for (const item of NAV_ITEMS) {
      expect(item.title && item.icon && item.section && item.roles.length > 0).toBeTruthy();
    }
  });

  test('items are grouped by section in a fixed order, skipping empty sections', () => {
    expect(groupBySection(getNavFor('CUSTOMER')).map((g) => g.section)).toEqual(['Overview', 'Banking']);
    expect(groupBySection(getNavFor('ADMIN')).map((g) => g.section)).toEqual(['Overview', 'Banking', 'Tools', 'Administration']);
  });

  test('titleForPath works for sub-pages and respects the role', () => {
    expect(titleForPath('/customers', 'TELLER')).toBe('Customers');
    expect(titleForPath('/customers/123', 'TELLER')).toBe('Customers');
    expect(titleForPath('/accounts', 'CUSTOMER')).toBe('My accounts');
    expect(titleForPath('/customers', 'CUSTOMER')).toBeNull();
    expect(titleForPath('/nowhere', 'ADMIN')).toBeNull();
  });
});
