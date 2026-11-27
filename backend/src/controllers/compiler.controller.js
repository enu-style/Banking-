'use strict';

const service = require('../services/compiler.service');
const { getExamples } = require('../compiler/examples');
const { sendSuccess } = require('../utils/response');

async function examples(req, res) {
  sendSuccess(res, { data: { examples: getExamples() } });
}

async function compile(req, res) {
  sendSuccess(res, { data: await service.compileSource(req.body.source, req.user) });
}

async function execute(req, res) {
  sendSuccess(res, { data: await service.executeProgram(req.body, req.user) });
}

async function history(req, res) {
  sendSuccess(res, { data: await service.listHistory(req.query, req.user) });
}

async function historyDetail(req, res) {
  sendSuccess(res, { data: { run: await service.getHistory(req.params.id, req.user) } });
}

module.exports = { examples, compile, execute, history, historyDetail };
