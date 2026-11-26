'use strict';

const { AppError } = require('../utils/AppError');
const { formatZodIssues } = require('../utils/validation');

/**
 * Validates req.params / req.query / req.body against Zod schemas.
 * On success the parsed (cleaned, typed) values replace the originals,
 * so controllers only ever see validated data.
 *
 *   router.post('/x', validate({ body: schema }), handler)
 */
function validate(schemas) {
  return (req, res, next) => {
    for (const key of ['params', 'query', 'body']) {
      if (!schemas[key]) continue;
      const result = schemas[key].safeParse(req[key]);
      if (!result.success) {
        return next(
          new AppError('Validation failed', 400, 'VALIDATION_ERROR', formatZodIssues(result.error))
        );
      }
      req[key] = result.data;
    }
    return next();
  };
}

module.exports = validate;
