'use strict';

const service = require('../services/transaction.service');
const { sendSuccess } = require('../utils/response');

async function deposit(req, res) {
  const receipt = await service.deposit(req.body, req.user);
  sendSuccess(res, { data: { receipt }, message: 'Deposit successful', status: 201 });
}

async function withdraw(req, res) {
  const receipt = await service.withdraw(req.body, req.user);
  sendSuccess(res, { data: { receipt }, message: 'Withdrawal successful', status: 201 });
}

module.exports = { deposit, withdraw };
