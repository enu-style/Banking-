'use strict';

const { z } = require('zod');
const { tzOffset } = require('./common.validators');

const summaryQuery = z.object({ tzOffset });

const statisticsQuery = z.object({
  days: z.coerce.number().int().min(1).max(90).default(30),
  tzOffset,
});

module.exports = { summaryQuery, statisticsQuery };
