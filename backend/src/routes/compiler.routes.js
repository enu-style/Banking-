'use strict';

const express = require('express');
const controller = require('../controllers/compiler.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { idParams } = require('../validators/common.validators');
const { compileSchema, executeSchema, historyQuery } = require('../validators/compiler.validators');

const router = express.Router();
const { ADMIN, TELLER } = ROLES;

router.use(authenticate);

router.get('/examples', authorize(ADMIN, TELLER), asyncHandler(controller.examples));

// Compiling changes no bank data, so administrators may use it too.
router.post('/compile', authorize(ADMIN, TELLER), validate({ body: compileSchema }), asyncHandler(controller.compile));

// Executing moves money, so (like deposits and withdrawals) it is a teller operation.
router.post('/execute', authorize(TELLER), validate({ body: executeSchema }), asyncHandler(controller.execute));

router.get('/history', authorize(ADMIN, TELLER), validate({ query: historyQuery }), asyncHandler(controller.history));
router.get('/history/:id', authorize(ADMIN, TELLER), validate({ params: idParams }), asyncHandler(controller.historyDetail));

module.exports = router;
