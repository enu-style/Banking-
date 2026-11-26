'use strict';

const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const audit = require('./audit.service');
const { unauthorized, forbidden, conflict } = require('../utils/AppError');

// Compared against when the email is unknown, so "no such user" and
// "wrong password" take about the same time (prevents user enumeration by timing).
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', env.BCRYPT_ROUNDS);

// Never return passwordHash to the client.
const toPublicUser = (u) => ({
  id: u.id,
  fullName: u.fullName,
  email: u.email,
  role: u.role,
  status: u.status,
});

function signToken(userId, rememberMe) {
  // Only the user id goes into the token. The role is always read from the database.
  return jwt.sign({ sub: userId }, env.JWT_SECRET, {
    algorithm: 'HS256',
    expiresIn: rememberMe ? '7d' : env.JWT_EXPIRES_IN,
  });
}

async function login({ email, password, rememberMe }, { ip }) {
  const user = await prisma.user.findUnique({ where: { email } });

  const passwordOk = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !passwordOk) {
    await audit.logSafe({
      userId: user ? user.id : null,
      action: 'LOGIN_FAILED',
      entityType: 'User',
      entityId: user ? user.id : null,
      description: `Failed login for ${email} from ${ip}`,
    });
    // Same message for unknown email and wrong password.
    throw unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  }

  if (user.status !== 'ACTIVE') {
    await audit.logSafe({
      userId: user.id,
      action: 'LOGIN_BLOCKED',
      entityType: 'User',
      entityId: user.id,
      description: `Suspended user tried to log in from ${ip}`,
    });
    throw forbidden('This account is suspended. Please contact the administrator.');
  }

  await audit.logSafe({
    userId: user.id,
    action: 'LOGIN_SUCCESS',
    entityType: 'User',
    entityId: user.id,
    description: `Logged in from ${ip}`,
  });

  return { token: signToken(user.id, rememberMe), user: toPublicUser(user) };
}

async function logout(user, { ip }) {
  await audit.logSafe({
    userId: user.id,
    action: 'LOGOUT',
    entityType: 'User',
    entityId: user.id,
    description: `Logged out from ${ip}`,
  });
}

// An administrator creates an employee account.
async function registerEmployee({ fullName, email, password, role }, actor) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) throw conflict('A user with this email already exists');

  const passwordHash = await bcrypt.hash(password, env.BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: { fullName, email, passwordHash, role },
  });

  await audit.logSafe({
    userId: actor.id,
    action: 'USER_CREATED',
    entityType: 'User',
    entityId: user.id,
    description: `Created ${role} account for ${email}`,
  });

  return toPublicUser(user);
}

module.exports = { login, logout, registerEmployee, toPublicUser };
