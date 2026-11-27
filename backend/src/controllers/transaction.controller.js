'use strict';

const service = require('../services/transaction.service');
const queries = require('../services/transaction-query.service');
const { sendSuccess } = require('../utils/response');

async function deposit(req, res) {
  const receipt = await service.deposit(req.body, req.user);
  sendSuccess(res, { data: { receipt }, message: 'Deposit successful', status: 201 });
}

async function withdraw(req, res) {
  const receipt = await service.withdraw(req.body, req.user);
  sendSuccess(res, { data: { receipt }, message: 'Withdrawal successful', status: 201 });
}

async function list(req, res) {
  sendSuccess(res, { data: await queries.listTransactions(req.query, req.user) });
}

async function getOne(req, res) {
  sendSuccess(res, { data: { transaction: await queries.getTransaction(req.params.id, req.user) } });
}

async function exportCsv(req, res) {
  const { filename, csv } = await queries.exportCsv(req.query, req.user);
  res.set({
    'Content-Type': 'text/csv; charset=utf-8',
    'Content-Disposition': `attachment; filename="${filename}"`,
    'Cache-Control': 'no-store', // financial data must not be cached
  });
  res.send(csv);
}

module.exports = { deposit, withdraw, list, getOne, exportCsv };
