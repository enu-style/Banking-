'use strict';

const service = require('../services/customer.service');
const { sendSuccess } = require('../utils/response');

async function create(req, res) {
  const customer = await service.createCustomer(req.body, req.user);
  sendSuccess(res, { data: { customer }, message: 'Customer registered', status: 201 });
}

async function list(req, res) {
  sendSuccess(res, { data: await service.listCustomers(req.query) });
}

async function getOne(req, res) {
  sendSuccess(res, { data: { customer: await service.getCustomer(req.params.id, req.user) } });
}

async function getMine(req, res) {
  sendSuccess(res, { data: { customer: await service.getMyCustomer(req.user) } });
}

async function update(req, res) {
  const customer = await service.updateCustomer(req.params.id, req.body, req.user);
  sendSuccess(res, { data: { customer }, message: 'Customer updated' });
}

module.exports = { create, list, getOne, getMine, update };
