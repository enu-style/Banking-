'use strict';

const express = require('express');
const authRoutes = require('./auth.routes');

const router = express.Router();

router.use('/auth', authRoutes);
// Later phases add: customers, accounts, transactions, dashboard, compiler.

module.exports = router;
