// Resolve dependencies from backend/node_modules, since this file lives in /database.
const path = require('path');
const crypto = require('crypto');
const { createRequire } = require('module');

const backendRequire = createRequire(
  path.join(__dirname, '..', 'backend', 'package.json')
);
const { PrismaClient, Prisma } = backendRequire('@prisma/client');
const bcrypt = backendRequire('bcrypt');

const prisma = new PrismaClient();
const ROUNDS = 12;
const D = (v) => new Prisma.Decimal(v);

function makeReference(date) {
  const d = date.toISOString().slice(0, 10).replace(/-/g, '');
  return `TXN-${d}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function daysAgo(n) {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(10, 0, 0, 0);
  return d;
}

async function main() {
  const existing = await prisma.user.findUnique({
    where: { email: 'admin@bank.local' },
  });
  if (existing) {
    console.log('Database already seeded. Run "npm run db:reset" to start over.');
    return;
  }

  const hash = (plain) => bcrypt.hash(plain, ROUNDS);

  const admin = await prisma.user.create({
    data: {
      fullName: 'System Administrator',
      email: 'admin@bank.local',
      passwordHash: await hash('Admin@12345'),
      role: 'ADMIN',
    },
  });

  const teller = await prisma.user.create({
    data: {
      fullName: 'Selam Teller',
      email: 'teller@bank.local',
      passwordHash: await hash('Teller@12345'),
      role: 'TELLER',
    },
  });

  const abebeUser = await prisma.user.create({
    data: {
      fullName: 'Abebe Kebede',
      email: 'abebe@example.com',
      passwordHash: await hash('Customer@12345'),
      role: 'CUSTOMER',
    },
  });

  const tigistUser = await prisma.user.create({
    data: {
      fullName: 'Tigist Alemu',
      email: 'tigist@example.com',
      passwordHash: await hash('Customer@12345'),
      role: 'CUSTOMER',
    },
  });

  const abebe = await prisma.customer.create({
    data: {
      userId: abebeUser.id,
      customerNumber: 'CUS-0001',
      fullName: 'Abebe Kebede',
      email: 'abebe@example.com',
      phone: '+251911000001',
      address: 'Injibara, Awi Zone',
      dateOfBirth: new Date('1995-04-12'),
    },
  });

  const tigist = await prisma.customer.create({
    data: {
      userId: tigistUser.id,
      customerNumber: 'CUS-0002',
      fullName: 'Tigist Alemu',
      email: 'tigist@example.com',
      phone: '+251911000002',
      address: 'Bahir Dar',
      dateOfBirth: new Date('1998-09-30'),
    },
  });

  const mulu = await prisma.customer.create({
    data: {
      customerNumber: 'CUS-0003', // no login access
      fullName: 'Mulu Tesfaye',
      phone: '+251911000003',
      address: 'Finote Selam',
      dateOfBirth: new Date('1990-01-20'),
    },
  });

  const accountDefs = [
    { accountNumber: 'ACC101', customerId: abebe.id, accountType: 'SAVINGS' },
    { accountNumber: 'ACC102', customerId: abebe.id, accountType: 'CURRENT' },
    { accountNumber: 'ACC103', customerId: tigist.id, accountType: 'SAVINGS' },
    { accountNumber: 'ACC104', customerId: mulu.id, accountType: 'SAVINGS' },
    { accountNumber: 'ACC105', customerId: mulu.id, accountType: 'CURRENT' },
  ];

  const accounts = {};
  for (const def of accountDefs) {
    accounts[def.accountNumber] = await prisma.account.create({ data: def });
  }

  // [account, type, amount, daysAgo, description]
  const ops = [
    ['ACC101', 'DEPOSIT', 10000, 30, 'Opening deposit'],
    ['ACC102', 'DEPOSIT', 25000, 28, 'Opening deposit'],
    ['ACC103', 'DEPOSIT', 5000, 25, 'Opening deposit'],
    ['ACC105', 'DEPOSIT', 1000, 22, 'Opening deposit'],
    ['ACC101', 'DEPOSIT', 2500, 20, 'Salary'],
    ['ACC104', 'DEPOSIT', 3000, 18, 'Opening deposit'],
    ['ACC102', 'WITHDRAWAL', 5000, 15, 'Supplier payment'],
    ['ACC101', 'WITHDRAWAL', 1200, 12, 'Cash withdrawal'],
    ['ACC103', 'DEPOSIT', 1500, 10, 'Cash deposit'],
    ['ACC102', 'WITHDRAWAL', 3000, 8, 'Rent'],
    ['ACC101', 'DEPOSIT', 800, 5, 'Cash deposit'],
    ['ACC103', 'WITHDRAWAL', 700, 3, 'Cash withdrawal'],
  ];

  const running = {};
  for (const num of Object.keys(accounts)) running[num] = D(0);

  for (const [num, type, amountRaw, ago, description] of ops) {
    const amount = D(amountRaw);
    const previous = running[num];
    const next = type === 'DEPOSIT' ? previous.plus(amount) : previous.minus(amount);
    if (next.lt(0)) throw new Error(`Seed would overdraw ${num}`);

    const when = daysAgo(ago);
    await prisma.transaction.create({
      data: {
        referenceNumber: makeReference(when),
        accountId: accounts[num].id,
        performedById: teller.id,
        transactionType: type,
        amount,
        previousBalance: previous,
        newBalance: next,
        description,
        createdAt: when,
      },
    });
    running[num] = next;
  }

  for (const [num, balance] of Object.entries(running)) {
    await prisma.account.update({
      where: { id: accounts[num].id },
      data: { balance },
    });
  }

  await prisma.account.update({
    where: { id: accounts['ACC105'].id },
    data: { status: 'SUSPENDED' },
  });

  await prisma.auditLog.createMany({
    data: [
      { userId: admin.id, action: 'SEED', entityType: 'System', description: 'Database seeded with demo data' },
      { userId: teller.id, action: 'ACCOUNT_SUSPENDED', entityType: 'Account', entityId: accounts['ACC105'].id, description: 'Suspended ACC105 (demo)' },
    ],
  });

  console.log('Seed complete.');
  console.log('Demo logins (development only):');
  console.log('  admin@bank.local    / Admin@12345');
  console.log('  teller@bank.local   / Teller@12345');
  console.log('  abebe@example.com   / Customer@12345');
  console.log('  tigist@example.com  / Customer@12345');
  console.log('Final balances:', Object.fromEntries(
    Object.entries(running).map(([k, v]) => [k, v.toString()])
  ));
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
