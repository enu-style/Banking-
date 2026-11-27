'use strict';

const express = require('express');
const controller = require('../controllers/transaction.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { idParams } = require('../validators/common.validators');
const {
  moneyOperationSchema,
  listTransactionsQuery,
  exportTransactionsQuery,
} = require('../validators/transaction.validators');

const router = express.Router();
const { ADMIN, TELLER, CUSTOMER } = ROLES;

router.use(authenticate);

// Only tellers move money. Admins only view; customers only view their own.
router.post('/deposit', authorize(TELLER), validate({ body: moneyOperationSchema }), asyncHandler(controller.deposit));
router.post('/withdraw', authorize(TELLER), validate({ body: moneyOperationSchema }), asyncHandler(controller.withdraw));

// Read access (a customer is limited to their own accounts inside the service).
router.get('/', authorize(ADMIN, TELLER, CUSTOMER), validate({ query: listTransactionsQuery }), asyncHandler(controller.list));
router.get('/export', authorize(ADMIN, TELLER, CUSTOMER), validate({ query: exportTransactionsQuery }), asyncHandler(controller.exportCsv)); // before '/:id'
router.get('/:id', authorize(ADMIN, TELLER, CUSTOMER), validate({ params: idParams }), asyncHandler(controller.getOne));

// There is deliberately NO update or delete route: transactions are immutable.

module.exports = router;
