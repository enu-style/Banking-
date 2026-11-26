'use strict';

const express = require('express');
const controller = require('../controllers/transaction.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { moneyOperationSchema } = require('../validators/transaction.validators');

const router = express.Router();

router.use(authenticate);

// Only tellers move money. Admins only view; customers only view their own.
router.post('/deposit', authorize(ROLES.TELLER), validate({ body: moneyOperationSchema }), asyncHandler(controller.deposit));
router.post('/withdraw', authorize(ROLES.TELLER), validate({ body: moneyOperationSchema }), asyncHandler(controller.withdraw));
// Transaction history, filters and CSV export are added in Phase 5.

module.exports = router;
