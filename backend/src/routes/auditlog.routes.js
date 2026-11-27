'use strict';

const express = require('express');
const controller = require('../controllers/auditlog.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { listAuditLogsQuery } = require('../validators/admin.validators');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate({ query: listAuditLogsQuery }), asyncHandler(controller.list));

module.exports = router;
