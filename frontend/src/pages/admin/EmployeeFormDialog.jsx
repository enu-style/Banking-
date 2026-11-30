import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { registerEmployee } from '@/services/admin';
import { applyServerErrors, getErrorMessage } from '@/utils/errors';
import { fieldProps } from '@/utils/forms';
import { employeeSchema, toEmployeePayload } from '@/utils/schemas';

const DEFAULTS = { fullName: '', email: '', password: '', role: 'TELLER' };
const FIELDS = ['fullName', 'email', 'password', 'role'];

// Administrators create employee accounts (tellers and other administrators).
export function EmployeeFormDialog({ open, onOpenChange, onCreated }) {
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(employeeSchema), defaultValues: DEFAULTS });

  useEffect(() => {
    if (open) {
      reset(DEFAULTS);
      setServerError(null);
    }
  }, [open, reset]);

  async function onSubmit(values) {
    setServerError(null);
    try {
      const user = await registerEmployee(toEmployeePayload(values));
      toast.success(`${user.fullName} was added`);
      onOpenChange(false);
      onCreated(user);
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) setServerError(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Register an employee</DialogTitle>
          <DialogDescription>Creates a login for a bank teller or another administrator.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <Alert variant="destructive">{serverError}</Alert>}
          <FormField id="ef-name" label="Full name" required error={errors.fullName?.message}>
            <Input {...fieldProps('ef-name', errors.fullName)} autoComplete="off" {...register('fullName')} />
          </FormField>
          <FormField id="ef-email" label="Email (used to sign in)" required error={errors.email?.message}>
            <Input {...fieldProps('ef-email', errors.email)} type="email" autoComplete="off" {...register('email')} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ef-password" label="Starting password" required error={errors.password?.message} hint="8+ characters with upper-case, lower-case and a number">
              <Input {...fieldProps('ef-password', errors.password)} type="text" autoComplete="new-password" {...register('password')} />
            </FormField>
            <FormField id="ef-role" label="Role" required error={errors.role?.message}>
              <Select {...fieldProps('ef-role', errors.role)} {...register('role')}>
                <option value="TELLER">Bank teller</option>
                <option value="ADMIN">Administrator</option>
              </Select>
            </FormField>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Register employee
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
