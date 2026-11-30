// Turns an Axios error into something safe and useful to show.

/** A readable message for any failed request. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  const serverMessage = error?.response?.data?.message;
  if (serverMessage) return serverMessage;
  if (error?.code === 'ECONNABORTED') return 'The request took too long. Please try again.';
  if (error?.request && !error?.response) {
    return 'Cannot reach the server. Check your connection and that the API is running.';
  }
  return fallback;
}

/** Field-level errors from the API's validation response: { email: "Enter a valid email" }. */
export function getFieldErrors(error) {
  const details = error?.response?.data?.details;
  if (!Array.isArray(details)) return {};
  const fields = {};
  for (const item of details) {
    if (item?.field && !fields[item.field]) fields[item.field] = item.message;
  }
  return fields;
}

/**
 * Copies the API's field errors onto a react-hook-form form.
 * Returns true if at least one error was applied to a known field.
 */
export function applyServerErrors(error, setError, knownFields) {
  const fields = getFieldErrors(error);
  let applied = false;
  for (const [field, message] of Object.entries(fields)) {
    if (knownFields.includes(field)) {
      setError(field, { type: 'server', message });
      applied = true;
    }
  }
  return applied;
}
