import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerPicker } from '@/components/common/CustomerPicker';
import { FormField } from '@/components/common/FormField';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { createAccount } from '@/services/accounts';
import { applyServerErrors, getErrorMessage } from '@/utils/errors';
import { fieldProps } from '@/utils/forms';
import { accountCreateSchema, toAccountPayload } from '@/utils/schemas';

const FIELDS = ['customerId', 'accountType', 'initialDeposit'];

// Open an account. Pass `customer` to open it for a specific customer (from their page);
// otherwise the teller picks the customer.
export function AccountFormDialog({ open, onOpenChange, onCreated, customer: presetCustomer = null }) {
  const [customer, setCustomer] = useState(presetCustomer);
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState: { errors, isSubmitting, isSubmitted },
  } = useForm({
    resolver: zodResolver(accountCreateSchema),
    defaultValues: { customerId: presetCustomer?.id ?? '', accountType: 'SAVINGS', initialDeposit: '' },
  });

  useEffect(() => {
    if (open) {
      reset({ customerId: presetCustomer?.id ?? '', accountType: 'SAVINGS', initialDeposit: '' });
      setCustomer(presetCustomer);
      setServerError(null);
    }
  }, [open, presetCustomer, reset]);

  function pickCustomer(chosen) {
    setCustomer(chosen);
    setValue('customerId', chosen?.id ?? '', { shouldValidate: isSubmitted });
  }

  async function onSubmit(values) {
    setServerError(null);
    try {
      const account = await createAccount(toAccountPayload(values));
      toast.success(`Account ${account.accountNumber} opened`);
      onOpenChange(false);
      onCreated(account);
    } catch (error) {
      if (!applyServerErrors(error, setError, FIELDS)) setServerError(getErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !isSubmitting && onOpenChange(next)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Open an account</DialogTitle>
          <DialogDescription>The account number is created automatically.</DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          {serverError && <Alert variant="destructive">{serverError}</Alert>}

          <FormField id="af-customer" label="Customer" required error={errors.customerId?.message}>
            {presetCustomer ? (
              <div className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3 py-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground">
                  <UserRound className="h-4 w-4" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-medium">{presetCustomer.fullName}</p>
                  <p className="text-xs text-muted-foreground">{presetCustomer.customerNumber}</p>
                </div>
              </div>
            ) : (
              <CustomerPicker inputId="af-customer" value={customer} onChange={pickCustomer} error={errors.customerId} />
            )}
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="af-type" label="Account type" required error={errors.accountType?.message}>
              <Select {...fieldProps('af-type', errors.accountType)} {...register('accountType')}>
                <option value="SAVINGS">Savings</option>
                <option value="CURRENT">Current</option>
              </Select>
            </FormField>
            <FormField id="af-deposit" label="Opening deposit (optional)" error={errors.initialDeposit?.message} hint="Recorded as a deposit">
              <Input {...fieldProps('af-deposit', errors.initialDeposit)} inputMode="decimal" placeholder="0.00" autoComplete="off" {...register('initialDeposit')} />
            </FormField>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" disabled={isSubmitting} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={isSubmitting}>
              Open account
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
