'use strict';

const express = require('express');
const controller = require('../controllers/customer.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { idParams } = require('../validators/common.validators');
const { createCustomerSchema, updateCustomerSchema, listCustomersQuery } = require('../validators/customer.validators');

const router = express.Router();
const { ADMIN, TELLER, CUSTOMER } = ROLES;

router.use(authenticate);

router.post('/', authorize(TELLER), validate({ body: createCustomerSchema }), asyncHandler(controller.create));
router.get('/', authorize(ADMIN, TELLER), validate({ query: listCustomersQuery }), asyncHandler(controller.list));

// Must come before '/:id'
router.get('/me', authorize(CUSTOMER), asyncHandler(controller.getMine));

// Staff can view any customer; a customer only their own (checked in the service).
router.get('/:id', authorize(ADMIN, TELLER, CUSTOMER), validate({ params: idParams }), asyncHandler(controller.getOne));
router.put('/:id', authorize(ADMIN, TELLER), validate({ params: idParams, body: updateCustomerSchema }), asyncHandler(controller.update));

module.exports = router;
