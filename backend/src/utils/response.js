'use strict';

// One response shape for every successful API call:
//   { success: true, message?, data? }
function sendSuccess(res, { data, message, status = 200 } = {}) {
  const body = { success: true };
  if (message) body.message = message;
  if (data !== undefined) body.data = data;
  return res.status(status).json(body);
}

module.exports = { sendSuccess };
