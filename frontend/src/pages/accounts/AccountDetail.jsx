import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowDownToLine, ArrowUpFromLine, Download, PauseCircle, PlayCircle, Receipt, WalletCards } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { PageLoader } from '@/components/common/PageLoader';
import { Pagination } from '@/components/common/Pagination';
import { ReceiptDialog } from '@/components/common/ReceiptDialog';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { TransactionsTable } from '@/components/common/TransactionsTable';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { useStatementExport } from '@/hooks/useStatementExport';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { getAccount, listAccountTransactions, updateAccountStatus } from '@/services/accounts';
import { cleanParams, hasActiveFilters } from '@/utils/filters';
import { formatDate, formatMoney, getTzOffset } from '@/utils/format';

const DEFAULTS = { type: '', from: '', to: '', page: 1, limit: 10 };

export default function AccountDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const isStaff = user.role !== 'CUSTOMER';
  const tzOffset = getTzOffset();

  const account = useFetch((signal) => getAccount(id, signal), [id]);
  const [filters, setFilters, resetFilters] = useUrlFilters(DEFAULTS);
  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
  const history = useFetch(
    (signal) => listAccountTransactions(id, cleanParams({ ...filters, tzOffset }), signal),
    [id, JSON.stringify(filters)],
    { enabled: !rangeInvalid }
  );

  const [receipt, setReceipt] = useState(null);
  const [statusOpen, setStatusOpen] = useState(false);
  const [reason, setReason] = useState('');
  const { exporting, exportCsv } = useStatementExport();

  const a = account.data;
  if (account.loading && !a) return <PageLoader label="Loading account…" />;
  if (account.error && !a) {
    return account.error.response?.status === 404 ? (
      <EmptyState icon={WalletCards} title="Account not found" description="This account does not exist, or it is not yours." action={<Button asChild><Link to="/accounts">Back to accounts</Link></Button>} />
    ) : (
      <ErrorState error={account.error} onRetry={account.reload} />
    );
  }

  const suspending = a.status === 'ACTIVE';
  const filtered = hasActiveFilters(filters, DEFAULTS);

  async function changeStatus() {
    await updateAccountStatus(a.id, { status: suspending ? 'SUSPENDED' : 'ACTIVE', reason: reason.trim() || undefined });
    setReason('');
    account.reload();
  }

  return (
    <>
      <PageHeader
        title={<span className="font-mono">{a.accountNumber}</span>}
        description={a.customer && isStaff ? `${a.accountType === 'SAVINGS' ? 'Savings' : 'Current'} account of ${a.customer.fullName}` : `${a.accountType === 'SAVINGS' ? 'Savings' : 'Current'} account`}
        actions={
          <>
            {user.role === 'TELLER' && a.status === 'ACTIVE' && (
              <>
                <Button asChild>
                  <Link to={`/deposit?account=${a.accountNumber}`}>
                    <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
                    Deposit
                  </Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link to={`/withdraw?account=${a.accountNumber}`}>
                    <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
                    Withdraw
                  </Link>
                </Button>
              </>
            )}
            {user.role === 'ADMIN' && (
              <Button variant={suspending ? 'outline' : 'default'} onClick={() => setStatusOpen(true)}>
                {suspending ? <PauseCircle className="h-4 w-4" aria-hidden="true" /> : <PlayCircle className="h-4 w-4" aria-hidden="true" />}
                {suspending ? 'Suspend account' : 'Activate account'}
              </Button>
            )}
            <Button variant="outline" loading={exporting} onClick={() => exportCsv(cleanParams({ accountNumber: a.accountNumber, type: filters.type, from: filters.from, to: filters.to, tzOffset }))}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Statement (CSV)
            </Button>
          </>
        }
      />

      {a.status !== 'ACTIVE' && (
        <Alert variant="warning" className="mb-6" title="This account is suspended">
          Deposits and withdrawals are blocked until an administrator activates it again.
        </Alert>
      )}

      <section aria-label="Account summary" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-5 sm:col-span-2">
          <p className="text-sm text-muted-foreground">Available balance</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums">{formatMoney(a.balance, a.currency)}</p>
        </Card>
        <Card className="p-5">
          <p className="text-sm text-muted-foreground">Status</p>
          <div className="mt-2">
            <AccountStatusBadge status={a.status} />
          </div>
          <p className="mt-3 text-xs text-muted-foreground">Opened {formatDate(a.createdAt)}</p>
        </Card>
        {isStaff && a.customer && (
          <Card className="p-5">
            <p className="text-sm text-muted-foreground">Customer</p>
            <Link to={`/customers/${a.customer.id}`} className="mt-1 block rounded font-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {a.customer.fullName}
            </Link>
            <p className="text-xs text-muted-foreground">{a.customer.customerNumber}</p>
          </Card>
        )}
      </section>

      <Card className="mt-8">
        <CardHeader>
          <CardTitle>Transaction history</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="flex flex-col gap-3 border-y p-4 md:flex-row md:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="h-type">Type</Label>
              <Select id="h-type" value={filters.type} onChange={(e) => setFilters({ type: e.target.value })} className="md:w-40">
                <option value="">All types</option>
                <option value="DEPOSIT">Deposits</option>
                <option value="WITHDRAWAL">Withdrawals</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-from">From</Label>
              <Input id="h-from" type="date" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="h-to">To</Label>
              <Input id="h-to" type="date" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
            </div>
            {filtered && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
          </div>

          {rangeInvalid && (
            <div className="p-4">
              <Alert variant="warning">The "From" date must not be after the "To" date.</Alert>
            </div>
          )}

          {history.error && !history.data ? (
            <div className="p-4">
              <ErrorState error={history.error} onRetry={history.reload} />
            </div>
          ) : (
            <>
              <TransactionsTable
                rows={history.data?.items ?? []}
                loading={history.loading}
                onReceipt={setReceipt}
                caption={`Transactions of ${a.accountNumber}`}
                empty={<EmptyState icon={Receipt} title={filtered ? 'No transactions match these filters' : 'No transactions yet'} description={filtered ? 'Try a different date range.' : 'Deposits and withdrawals on this account will appear here.'} className="m-6 border-0" />}
              />
              <Pagination pagination={history.data?.pagination} loading={history.loading} onPageChange={(page) => setFilters({ page })} />
            </>
          )}
        </CardContent>
      </Card>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />

      <ConfirmDialog
        open={statusOpen}
        onOpenChange={setStatusOpen}
        title={suspending ? `Suspend ${a.accountNumber}?` : `Activate ${a.accountNumber}?`}
        description={suspending ? 'No deposits or withdrawals will be possible until the account is activated again.' : 'Deposits and withdrawals will be possible again.'}
        confirmLabel={suspending ? 'Suspend account' : 'Activate account'}
        destructive={suspending}
        onConfirm={changeStatus}
      >
        <div className="space-y-1.5">
          <Label htmlFor="status-reason">Reason (optional, saved in the audit log)</Label>
          <Input id="status-reason" value={reason} maxLength={200} onChange={(e) => setReason(e.target.value)} />
        </div>
      </ConfirmDialog>
    </>
  );
}
