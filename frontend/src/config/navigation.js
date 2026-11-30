import { ROLES } from './roles';

// One list drives the sidebar, the routes, the breadcrumbs and the dashboard shortcuts.
// The roles here mirror the backend's access rules. They only decide what the UI shows:
// the backend still checks the role on every request.
//
//   icon   name of an icon (see components/layout/icons.js)
//   phase  only for pages that are not built yet (they show a "coming soon" page)
const { ADMIN, TELLER, CUSTOMER } = ROLES;

export const SECTIONS = ['Overview', 'Banking', 'Tools', 'Administration'];

export const NAV_ITEMS = [
  {
    to: '/dashboard',
    title: 'Dashboard',
    icon: 'dashboard',
    section: 'Overview',
    roles: [ADMIN, TELLER, CUSTOMER],
    description: 'Your summary and recent activity.',
  },
  {
    to: '/customers',
    title: 'Customers',
    icon: 'customers',
    section: 'Banking',
    roles: [ADMIN, TELLER],
    description: 'Register, search and manage customers.',
  },
  {
    to: '/accounts',
    title: 'Accounts',
    titleFor: { CUSTOMER: 'My accounts' },
    icon: 'accounts',
    section: 'Banking',
    roles: [ADMIN, TELLER, CUSTOMER],
    description: 'Open accounts, check balances and account status.',
    descriptionFor: { CUSTOMER: 'Your accounts, balances and status.' },
  },
  {
    to: '/deposit',
    title: 'Deposit',
    icon: 'deposit',
    section: 'Banking',
    roles: [TELLER],
    description: 'Deposit money into a customer account.',
  },
  {
    to: '/withdraw',
    title: 'Withdraw',
    icon: 'withdraw',
    section: 'Banking',
    roles: [TELLER],
    description: 'Withdraw money from a customer account.',
  },
  {
    to: '/transactions',
    title: 'Transactions',
    titleFor: { CUSTOMER: 'My transactions' },
    icon: 'transactions',
    section: 'Banking',
    roles: [ADMIN, TELLER, CUSTOMER],
    description: 'Search, filter and export transactions and receipts.',
    descriptionFor: { CUSTOMER: 'Your transaction history and statements.' },
  },
  {
    to: '/compiler',
    title: 'BankLang Compiler',
    icon: 'compiler',
    section: 'Tools',
    roles: [ADMIN, TELLER],
    phase: 9,
    description: 'Write BankLang programs, inspect every compiler phase and run them.',
  },
  {
    to: '/users',
    title: 'Users',
    icon: 'users',
    section: 'Administration',
    roles: [ADMIN],
    description: 'Employees and logins: roles and status.',
  },
  {
    to: '/audit-logs',
    title: 'Audit logs',
    icon: 'audit',
    section: 'Administration',
    roles: [ADMIN],
    description: 'Who did what, and when.',
  },
];

// The items a role may see, with role-specific titles and descriptions applied.
export function getNavFor(role) {
  return NAV_ITEMS.filter((item) => item.roles.includes(role)).map((item) => ({
    ...item,
    title: item.titleFor?.[role] ?? item.title,
    description: item.descriptionFor?.[role] ?? item.description,
  }));
}

// Groups items by section, keeping the section order and skipping empty sections.
export function groupBySection(items) {
  return SECTIONS.map((section) => ({
    section,
    items: items.filter((item) => item.section === section),
  })).filter((group) => group.items.length > 0);
}

export function canAccess(role, path) {
  const item = NAV_ITEMS.find((i) => i.to === path);
  return Boolean(item && item.roles.includes(role));
}

// Title of the page that owns a URL, e.g. "/customers/123" -> "Customers".
export function titleForPath(pathname, role) {
  const item = getNavFor(role).find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
  return item ? item.title : null;
}

export const HOME_PATH = '/dashboard';
