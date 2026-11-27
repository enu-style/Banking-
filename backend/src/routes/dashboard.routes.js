'use strict';

const express = require('express');
const controller = require('../controllers/dashboard.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { summaryQuery, statisticsQuery } = require('../validators/dashboard.validators');

const router = express.Router();
const { ADMIN, TELLER, CUSTOMER } = ROLES;

router.use(authenticate, authorize(ADMIN, TELLER, CUSTOMER)); // each role gets its own view of the data

router.get('/summary', validate({ query: summaryQuery }), asyncHandler(controller.summary));
router.get('/transaction-statistics', validate({ query: statisticsQuery }), asyncHandler(controller.statistics));

module.exports = router;
