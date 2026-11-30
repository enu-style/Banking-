import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { updateCustomer } from '@/services/customers';
import { applyServerErrors, getErrorMessage } from '@/utils/errors';
import { fieldProps } from '@/utils/forms';
import { customerEditSchema, toCustomerUpdate } from '@/utils/schemas';

const FIELDS = ['fullName', 'phone', 'address', 'dateOfBirth'];

const valuesFor = (customer) => ({
  fullName: customer.fullName,
  phone: customer.phone,
  address: customer.address || '',
  dateOfBirth: customer.dateOfBirth || '',
});

export function CustomerEditDialog({ customer, open, onOpenChange, onSaved }) {
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(customerEditSchema), defaultValues: valuesFor(customer) });

  useEffect(() => {
    if (open) {
      reset(valuesFor(customer));
      setServerError(null);
    }
  }, [open, customer, reset]);

  async function onSubmit(values) {
    setServerError(null);
    try {
      await updateCustomer(customer.id, toCustomerUpdate(values));
      toast.success('Customer details saved');
      onOpenChange(false);
      onSaved();
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) setServerError(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit {customer.customerNumber}</DialogTitle>
          <DialogDescription>The sign-in email cannot be changed here.</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <Alert variant="destructive">{serverError}</Alert>}
          <FormField id="ce-fullName" label="Full name" required error={errors.fullName?.message}>
            <Input {...fieldProps('ce-fullName', errors.fullName)} {...register('fullName')} />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ce-phone" label="Phone" required error={errors.phone?.message}>
              <Input {...fieldProps('ce-phone', errors.phone)} type="tel" {...register('phone')} />
            </FormField>
            <FormField id="ce-dob" label="Date of birth" error={errors.dateOfBirth?.message}>
              <Input {...fieldProps('ce-dob', errors.dateOfBirth)} type="date" {...register('dateOfBirth')} />
            </FormField>
          </div>
          <FormField id="ce-address" label="Address" error={errors.address?.message}>
            <Input {...fieldProps('ce-address', errors.address)} {...register('address')} />
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
