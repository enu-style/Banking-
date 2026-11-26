'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');
const customerRoutes = require('./customer.routes');
const accountRoutes = require('./account.routes');
const transactionRoutes = require('./transaction.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/customers', customerRoutes);
router.use('/accounts', accountRoutes);
router.use('/transactions', transactionRoutes);
// Later phases add: dashboard, compiler.

module.exports = router;
