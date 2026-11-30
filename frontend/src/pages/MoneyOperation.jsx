import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { FormField } from '@/components/common/FormField';
import { PageHeader } from '@/components/common/PageHeader';
import { ReceiptDialog } from '@/components/common/ReceiptDialog';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useDebounce } from '@/hooks/useDebounce';
import { useFetch } from '@/hooks/useFetch';
import { getAccountByNumber } from '@/services/accounts';
import { deposit, withdraw } from '@/services/transactions';
import { applyServerErrors, getErrorMessage } from '@/utils/errors';
import { fieldProps } from '@/utils/forms';
import { formatMoney } from '@/utils/format';
import { addMoney, compareMoney, isValidAmount, subtractMoney } from '@/utils/money';
import { accountNumberRule, moneyOperationSchema, toMoneyPayload } from '@/utils/schemas';

// One screen for both operations. The teller types an account number, the customer's name and
// balance appear, then the amount is confirmed in a dialog and a receipt is shown.
// The server re-checks everything (account, status, balance), so these checks are only for convenience.
export default function MoneyOperation({ type }) {
  const isDeposit = type === 'DEPOSIT';
  const verb = isDeposit ? 'Deposit' : 'Withdrawal';
  const [searchParams] = useSearchParams();

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(moneyOperationSchema),
    defaultValues: { accountNumber: (searchParams.get('account') || '').toUpperCase(), amount: '', description: '' },
  });

  const accountInput = watch('accountNumber') ?? '';
  const amountInput = (watch('amount') ?? '').trim();

  // Look the account up once the typed number is complete and the typing has paused.
  const candidate = useMemo(() => {
    const parsed = accountNumberRule.safeParse(accountInput);
    return parsed.success ? parsed.data : '';
  }, [accountInput]);
  const lookupNumber = useDebounce(candidate, 400);
  const lookup = useFetch((signal) => getAccountByNumber(lookupNumber, signal), [lookupNumber], { enabled: lookupNumber !== '' });

  const account = candidate && lookup.data?.accountNumber === candidate ? lookup.data : null;
  const searching = candidate !== '' && !account && !lookup.error;
  const notFound = candidate !== '' && candidate === lookupNumber && Boolean(lookup.error);

  const amountOk = isValidAmount(amountInput);
  const newBalance = account && amountOk ? (isDeposit ? addMoney(account.balance, amountInput) : subtractMoney(account.balance, amountInput)) : null;
  const overdraft = !isDeposit && newBalance !== null && newBalance.startsWith('-');

  const [pending, setPending] = useState(null); // the request waiting for confirmation
  const [receipt, setReceipt] = useState(null);

  function onSubmit(values) {
    if (!account) {
      setError('accountNumber', { type: 'manual', message: notFound ? 'This account does not exist' : 'Wait for the account to load' });
      return;
    }
    if (account.status !== 'ACTIVE') {
      setError('accountNumber', { type: 'manual', message: `This account is ${account.status.toLowerCase()} and cannot process transactions` });
      return;
    }
    const payload = toMoneyPayload(values);
    if (!isDeposit && compareMoney(payload.amount, account.balance) > 0) {
      setError('amount', { type: 'manual', message: `The amount is more than the available balance of ${formatMoney(account.balance)}` });
      return;
    }
    setPending(payload);
  }

  async function confirm() {
    try {
      const result = await (isDeposit ? deposit : withdraw)(pending);
      setReceipt(result);
      reset({ accountNumber: '', amount: '', description: '' });
      toast.success(`${verb} of ${formatMoney(result.amount)} completed`);
    } catch (error) {
      // Field-level problems from the server go back to the form; the dialog shows the rest.
      if (error.response?.data?.code === 'VALIDATION_ERROR') applyServerErrors(error, setError, ['accountNumber', 'amount', 'description']);
      throw error;
    }
  }

  return (
    <>
      <PageHeader
        title={isDeposit ? 'Deposit' : 'Withdrawal'}
        description={isDeposit ? 'Deposit money into a customer account.' : 'Withdraw money from a customer account.'}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <Card>
          <CardContent className="p-6">
            <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
              <FormField id="mo-account" label="Account number" required error={errors.accountNumber?.message}>
                <Input
                  {...fieldProps('mo-account', errors.accountNumber)}
                  placeholder="ACC101"
                  autoComplete="off"
                  autoFocus={!accountInput}
                  className="font-mono uppercase"
                  {...register('accountNumber', { setValueAs: (v) => String(v ?? '').toUpperCase() })}
                />
                <p className="min-h-5 text-xs" aria-live="polite">
                  {searching && (
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                      Looking up account…
                    </span>
                  )}
                  {account && (
                    <span className="inline-flex items-center gap-1.5 text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Account found
                    </span>
                  )}
                  {notFound && <span className="text-destructive">{getErrorMessage(lookup.error)}</span>}
                  {!candidate && !accountInput && <span className="text-muted-foreground">Type the account number, for example ACC101.</span>}
                </p>
              </FormField>

              <div className="grid gap-5 sm:grid-cols-2">
                <FormField id="mo-customer" label="Customer name">
                  <Input id="mo-customer" readOnly tabIndex={-1} value={account?.customer?.fullName ?? ''} placeholder="Shown after the account is found" className="bg-muted/50" />
                </FormField>
                <FormField id="mo-balance" label={isDeposit ? 'Current balance' : 'Available balance'}>
                  <Input id="mo-balance" readOnly tabIndex={-1} value={account ? formatMoney(account.balance, account.currency) : ''} placeholder="—" className="bg-muted/50 tabular-nums" />
                </FormField>
              </div>

              <FormField id="mo-amount" label="Amount (ETB)" required error={errors.amount?.message}>
                <Input {...fieldProps('mo-amount', errors.amount)} inputMode="decimal" placeholder="0.00" autoComplete="off" className="tabular-nums" {...register('amount')} />
              </FormField>

              <FormField id="mo-description" label="Description (optional)" error={errors.description?.message}>
                <Input {...fieldProps('mo-description', errors.description)} autoComplete="off" maxLength={255} {...register('description')} />
              </FormField>

              {account && account.status !== 'ACTIVE' && (
                <Alert variant="warning" title="This account is suspended">
                  It cannot receive deposits or pay withdrawals until an administrator activates it.
                </Alert>
              )}

              <Button type="submit" size="lg" className="w-full sm:w-auto" variant={isDeposit ? 'default' : 'secondary'} disabled={Boolean(account && account.status !== 'ACTIVE')}>
                Review {verb.toLowerCase()}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit lg:sticky lg:top-24">
          <CardHeader>
            <CardTitle>Account</CardTitle>
            <CardDescription>{account ? 'Details from the bank' : 'Waiting for an account number'}</CardDescription>
          </CardHeader>
          <CardContent>
            {account ? (
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Customer</dt>
                  <dd className="text-right font-medium">{account.customer.fullName}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Type</dt>
                  <dd className="font-medium">{account.accountType === 'SAVINGS' ? 'Savings' : 'Current'}</dd>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <AccountStatusBadge status={account.status} />
                  </dd>
                </div>
                <div className="flex justify-between gap-4 border-t pt-3">
                  <dt className="text-muted-foreground">Balance now</dt>
                  <dd className="font-semibold tabular-nums">{formatMoney(account.balance, account.currency)}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Balance after</dt>
                  <dd className={`font-semibold tabular-nums ${overdraft ? 'text-destructive' : ''}`}>{newBalance ? formatMoney(newBalance, account.currency) : '—'}</dd>
                </div>
                {overdraft && <p className="text-xs text-destructive">This withdrawal is more than the available balance.</p>}
              </dl>
            ) : (
              <p className="text-sm text-muted-foreground">Enter an account number to see the customer, the status and the balance.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={Boolean(pending)}
        onOpenChange={(open) => !open && setPending(null)}
        title={`Confirm ${verb.toLowerCase()}`}
        description="Please check the details. This will be recorded and cannot be edited or deleted."
        confirmLabel={`Confirm ${verb.toLowerCase()}`}
        onConfirm={confirm}
      >
        {pending && account && (
          <dl className="divide-y rounded-xl border px-4 text-sm">
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">Customer</dt>
              <dd className="font-medium">{account.customer.fullName}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">Account</dt>
              <dd className="font-mono font-medium">{pending.accountNumber}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">{verb} amount</dt>
              <dd className="text-lg font-semibold tabular-nums">{formatMoney(pending.amount)}</dd>
            </div>
            <div className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">Balance after</dt>
              <dd className="font-medium tabular-nums">
                {formatMoney(isDeposit ? addMoney(account.balance, pending.amount) : subtractMoney(account.balance, pending.amount))}
              </dd>
            </div>
          </dl>
        )}
      </ConfirmDialog>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
