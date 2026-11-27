'use strict';

const express = require('express');
const controller = require('../controllers/user.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const asyncHandler = require('../utils/asyncHandler');
const { ROLES } = require('../config/roles');
const { idParams } = require('../validators/common.validators');
const { listUsersQuery, updateUserSchema } = require('../validators/admin.validators');

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/', validate({ query: listUsersQuery }), asyncHandler(controller.list));
router.put('/:id', validate({ params: idParams, body: updateUserSchema }), asyncHandler(controller.update));

module.exports = router;
