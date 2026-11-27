'use strict';

const service = require('../services/account.service');
const queries = require('../services/transaction-query.service');
const { sendSuccess } = require('../utils/response');

async function create(req, res) {
  const account = await service.createAccount(req.body, req.user);
  sendSuccess(res, { data: { account }, message: 'Account created', status: 201 });
}

async function list(req, res) {
  sendSuccess(res, { data: await service.listAccounts(req.query, req.user) });
}

async function getOne(req, res) {
  sendSuccess(res, { data: { account: await service.getAccountById(req.params.id, req.user) } });
}

async function getByNumber(req, res) {
  sendSuccess(res, { data: { account: await service.getAccountByNumber(req.params.accountNumber, req.user) } });
}

async function updateStatus(req, res) {
  const account = await service.updateStatus(req.params.id, req.body, req.user);
  sendSuccess(res, { data: { account }, message: `Account is now ${account.status}` });
}

async function transactions(req, res) {
  sendSuccess(res, { data: await queries.listForAccount(req.params.id, req.query, req.user) });
}

module.exports = { create, list, getOne, getByNumber, updateStatus, transactions };
