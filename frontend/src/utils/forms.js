// id / aria attributes for a form control, so screen readers announce its error message.
export function fieldProps(id, error) {
  return {
    id,
    'aria-invalid': error ? 'true' : 'false',
    'aria-describedby': error ? `${id}-error` : undefined,
  };
}
