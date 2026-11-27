'use strict';

const service = require('../services/auditlog.service');
const { sendSuccess } = require('../utils/response');

async function list(req, res) {
  sendSuccess(res, { data: await service.listAuditLogs(req.query) });
}

module.exports = { list };
