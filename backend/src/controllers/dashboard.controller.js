'use strict';

const service = require('../services/dashboard.service');
const { sendSuccess } = require('../utils/response');

async function summary(req, res) {
  sendSuccess(res, { data: await service.getSummary(req.user, req.query) });
}

async function statistics(req, res) {
  sendSuccess(res, { data: await service.getTransactionStatistics(req.query, req.user) });
}

module.exports = { summary, statistics };
