import { useEffect, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import { FormField } from '@/components/common/FormField';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { createCustomer } from '@/services/customers';
import { applyServerErrors, getErrorMessage } from '@/utils/errors';
import { fieldProps } from '@/utils/forms';
import { customerCreateSchema, toCustomerPayload } from '@/utils/schemas';

const DEFAULTS = { fullName: '', phone: '', email: '', address: '', dateOfBirth: '', createLogin: false, password: '' };
const FIELDS = ['fullName', 'phone', 'email', 'address', 'dateOfBirth', 'password'];

// Register a new customer, optionally with an online-banking login.
export function CustomerFormDialog({ open, onOpenChange, onCreated }) {
  const [serverError, setServerError] = useState(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(customerCreateSchema), defaultValues: DEFAULTS });
  const createLogin = watch('createLogin');

  useEffect(() => {
    if (open) {
      reset(DEFAULTS);
      setServerError(null);
    }
  }, [open, reset]);

  async function onSubmit(values) {
    setServerError(null);
    try {
      const customer = await createCustomer(toCustomerPayload(values));
      toast.success(`Customer ${customer.customerNumber} registered`);
      onOpenChange(false);
      onCreated(customer);
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) setServerError(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Register a customer</DialogTitle>
          <DialogDescription>A customer number is created automatically.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <Alert variant="destructive">{serverError}</Alert>}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FormField id="cf-fullName" label="Full name" required error={errors.fullName?.message}>
                <Input {...fieldProps('cf-fullName', errors.fullName)} autoComplete="off" {...register('fullName')} />
              </FormField>
            </div>
            <FormField id="cf-phone" label="Phone" required error={errors.phone?.message} hint="For example +251911000000">
              <Input {...fieldProps('cf-phone', errors.phone)} type="tel" autoComplete="off" {...register('phone')} />
            </FormField>
            <FormField id="cf-dob" label="Date of birth" error={errors.dateOfBirth?.message}>
              <Input {...fieldProps('cf-dob', errors.dateOfBirth)} type="date" {...register('dateOfBirth')} />
            </FormField>
            <div className="sm:col-span-2">
              <FormField id="cf-address" label="Address" error={errors.address?.message}>
                <Input {...fieldProps('cf-address', errors.address)} autoComplete="off" {...register('address')} />
              </FormField>
            </div>
          </div>

          <div className="space-y-4 rounded-xl border bg-muted/30 p-4">
            <div className="flex items-start gap-3">
              <Controller
                name="createLogin"
                control={control}
                render={({ field }) => (
                  <Checkbox id="cf-login" className="mt-0.5" checked={field.value} onCheckedChange={(checked) => field.onChange(checked === true)} />
                )}
              />
              <div>
                <Label htmlFor="cf-login" className="cursor-pointer">
                  Give this customer online banking
                </Label>
                <p className="mt-0.5 text-xs text-muted-foreground">The customer can then sign in to see their own accounts and transactions.</p>
              </div>
            </div>

            {createLogin && (
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField id="cf-email" label="Email (used to sign in)" required error={errors.email?.message}>
                  <Input {...fieldProps('cf-email', errors.email)} type="email" autoComplete="off" {...register('email')} />
                </FormField>
                <FormField id="cf-password" label="Starting password" required error={errors.password?.message} hint="8+ characters with upper-case, lower-case and a number">
                  <Input {...fieldProps('cf-password', errors.password)} type="text" autoComplete="new-password" {...register('password')} />
                </FormField>
              </div>
            )}

            {!createLogin && (
              <FormField id="cf-email-opt" label="Email (optional)" error={errors.email?.message}>
                <Input {...fieldProps('cf-email-opt', errors.email)} type="email" autoComplete="off" {...register('email')} />
              </FormField>
            )}
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Register customer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
