'use strict';

const authService = require('../services/auth.service');
const { sendSuccess } = require('../utils/response');

// Controllers stay thin: read the request, call a service, send the response.

async function login(req, res) {
  const data = await authService.login(req.body, { ip: req.ip });
  sendSuccess(res, { data, message: 'Login successful' });
}

async function logout(req, res) {
  await authService.logout(req.user, { ip: req.ip });
  sendSuccess(res, { message: 'Logged out' });
}

async function register(req, res) {
  const user = await authService.registerEmployee(req.body, req.user);
  sendSuccess(res, { data: { user }, message: 'Employee account created', status: 201 });
}

async function me(req, res) {
  sendSuccess(res, { data: { user: req.user } });
}

module.exports = { login, logout, register, me };
