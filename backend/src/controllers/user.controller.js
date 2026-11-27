'use strict';

const service = require('../services/user.service');
const { sendSuccess } = require('../utils/response');

async function list(req, res) {
  sendSuccess(res, { data: await service.listUsers(req.query) });
}

async function update(req, res) {
  const user = await service.updateUser(req.params.id, req.body, req.user);
  sendSuccess(res, { data: { user }, message: 'User updated' });
}

module.exports = { list, update };
