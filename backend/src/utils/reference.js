'use strict';

const crypto = require('crypto');

// Unique, hard-to-guess transaction reference, e.g. TXN-20261125-9F3A1C7B2E
function makeReference(now = new Date()) {
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  return `TXN-${date}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

module.exports = { makeReference };
