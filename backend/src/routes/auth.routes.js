'use strict';

const express = require('express');
const controller = require('../controllers/auth.controller');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');
const { loginLimiter } = require('../middleware/rateLimiters');
const asyncHandler = require('../utils/asyncHandler');
const { loginSchema, registerSchema } = require('../validators/auth.validators');
const { ROLES } = require('../config/roles');

const router = express.Router();

router.post('/login', loginLimiter, validate({ body: loginSchema }), asyncHandler(controller.login));

// Only an administrator can create employee accounts.
router.post(
  '/register',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ body: registerSchema }),
  asyncHandler(controller.register)
);

router.post('/logout', authenticate, asyncHandler(controller.logout));
router.get('/me', authenticate, asyncHandler(controller.me));

module.exports = router;
