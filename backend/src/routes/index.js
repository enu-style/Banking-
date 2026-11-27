'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');
const customerRoutes = require('./customer.routes');
const accountRoutes = require('./account.routes');
const transactionRoutes = require('./transaction.routes');
const dashboardRoutes = require('./dashboard.routes');
const userRoutes = require('./user.routes');
const auditLogRoutes = require('./auditlog.routes');
const compilerRoutes = require('./compiler.routes');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/customers', customerRoutes);
router.use('/accounts', accountRoutes);
router.use('/transactions', transactionRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/users', userRoutes);
router.use('/audit-logs', auditLogRoutes);
router.use('/compiler', compilerRoutes);

module.exports = router;
