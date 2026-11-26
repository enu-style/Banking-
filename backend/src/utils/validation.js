'use strict';

// Turns Zod issues into [{ field, message }] for the frontend forms.
function formatZodIssues(error) {
  return error.issues.map((issue) => ({
    field: issue.path.join('.'),
    message: issue.message,
  }));
}

module.exports = { formatZodIssues };
