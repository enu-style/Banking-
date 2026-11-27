'use strict';

const express = require('express');
const controller = require('../controllers/account.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { idParams } = require('../validators/common.validators');
const { accountTransactionsQuery } = require('../validators/transaction.validators');
const {
  createAccountSchema,
  listAccountsQuery,
  accountNumberParams,
  updateStatusSchema,
} = require('../validators/account.validators');

const router = express.Router();
const { ADMIN, TELLER, CUSTOMER } = ROLES;

router.use(authenticate);

router.post('/', authorize(TELLER), validate({ body: createAccountSchema }), asyncHandler(controller.create));

// Everyone may list/view accounts; the service limits a customer to their own.
router.get('/', authorize(ADMIN, TELLER, CUSTOMER), validate({ query: listAccountsQuery }), asyncHandler(controller.list));

// Must come before '/:id'
router.get('/number/:accountNumber', authorize(ADMIN, TELLER, CUSTOMER), validate({ params: accountNumberParams }), asyncHandler(controller.getByNumber));
router.get('/:id', authorize(ADMIN, TELLER, CUSTOMER), validate({ params: idParams }), asyncHandler(controller.getOne));
router.get('/:id/transactions', authorize(ADMIN, TELLER, CUSTOMER), validate({ params: idParams, query: accountTransactionsQuery }), asyncHandler(controller.transactions));

// Only an administrator can suspend or re-activate an account.
router.put('/:id/status', authorize(ADMIN), validate({ params: idParams, body: updateStatusSchema }), asyncHandler(controller.updateStatus));

module.exports = router;
