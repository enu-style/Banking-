import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Download, Receipt, Sigma } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { ReceiptDialog } from '@/components/common/ReceiptDialog';
import { SearchInput } from '@/components/common/SearchInput';
import { StatCard } from '@/components/common/StatCard';
import { TransactionsTable } from '@/components/common/TransactionsTable';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { useStatementExport } from '@/hooks/useStatementExport';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { listTransactions } from '@/services/transactions';
import { cleanParams, hasActiveFilters } from '@/utils/filters';
import { formatMoney, getTzOffset } from '@/utils/format';
import { accountNumberRule } from '@/utils/schemas';

const DEFAULTS = { type: '', accountNumber: '', reference: '', from: '', to: '', page: 1, limit: 15 };

export default function Transactions() {
  const { user } = useAuth();
  const isStaff = user.role !== 'CUSTOMER';
  const tzOffset = getTzOffset();
  const [filters, setFilters, resetFilters] = useUrlFilters(DEFAULTS);
  const [receipt, setReceipt] = useState(null);
  const { exporting, exportCsv } = useStatementExport();

  // Problems the server would reject are explained here instead.
  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
  const accountInvalid = Boolean(filters.accountNumber) && !accountNumberRule.safeParse(filters.accountNumber).success;
  const canLoad = !rangeInvalid && !accountInvalid;

  const { data, loading, error, reload } = useFetch(
    (signal) => listTransactions(cleanParams({ ...filters, tzOffset }), signal),
    [JSON.stringify(filters)],
    { enabled: canLoad }
  );

  const filtered = hasActiveFilters(filters, DEFAULTS);
  const totals = data?.totals;
  const exportParams = () => cleanParams({ type: filters.type, accountNumber: filters.accountNumber, reference: filters.reference, from: filters.from, to: filters.to, tzOffset });

  return (
    <>
      <PageHeader
        title={isStaff ? 'Transactions' : 'My transactions'}
        description={isStaff ? 'Search, filter and export every deposit and withdrawal.' : 'Your deposits and withdrawals.'}
        actions={
          <Button variant="outline" loading={exporting} disabled={!canLoad} onClick={() => exportCsv(exportParams())}>
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </Button>
        }
      />

      <Card>
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-6">
          <SearchInput id="filter-reference" className="lg:col-span-2" value={filters.reference} onChange={(reference) => setFilters({ reference })} placeholder="Reference number…" label="Search by reference number" />
          <SearchInput id="filter-account" value={filters.accountNumber} onChange={(accountNumber) => setFilters({ accountNumber: accountNumber.trim().toUpperCase() })} placeholder="Account number" label="Filter by account number" />
          <div>
            <Label htmlFor="f-type" className="sr-only">
              Type
            </Label>
            <Select id="f-type" value={filters.type} onChange={(e) => setFilters({ type: e.target.value })}>
              <option value="">All types</option>
              <option value="DEPOSIT">Deposits</option>
              <option value="WITHDRAWAL">Withdrawals</option>
            </Select>
          </div>
          <div>
            <Label htmlFor="f-from" className="sr-only">
              From date
            </Label>
            <Input id="f-from" type="date" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} title="From date" />
          </div>
          <div>
            <Label htmlFor="f-to" className="sr-only">
              To date
            </Label>
            <Input id="f-to" type="date" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} title="To date" />
          </div>
        </div>

        {(filtered || rangeInvalid || accountInvalid) && (
          <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
            {rangeInvalid && <Alert variant="warning" className="flex-1">The "From" date must not be after the "To" date.</Alert>}
            {accountInvalid && <Alert variant="warning" className="flex-1">Enter a complete account number, for example ACC101.</Alert>}
            {filtered && (
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            )}
          </div>
        )}

        {canLoad && (
          <div className="grid gap-3 border-b bg-muted/30 p-4 sm:grid-cols-3">
            <StatCard label="Deposits" value={totals ? formatMoney(totals.depositTotal) : undefined} hint={totals ? `${totals.depositCount} transactions` : undefined} icon={ArrowDownLeft} tone="deposit" loading={loading && !data} />
            <StatCard label="Withdrawals" value={totals ? formatMoney(totals.withdrawalTotal) : undefined} hint={totals ? `${totals.withdrawalCount} transactions` : undefined} icon={ArrowUpRight} tone="withdrawal" loading={loading && !data} />
            <StatCard label="Matching transactions" value={data?.pagination.total} hint="Totals above cover all pages" icon={Sigma} tone="info" loading={loading && !data} />
          </div>
        )}

        {error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : (
          canLoad && (
            <>
              <TransactionsTable
                rows={data?.items ?? []}
                loading={loading}
                showCustomer={isStaff}
                onReceipt={setReceipt}
                empty={
                  <EmptyState
                    icon={Receipt}
                    title={filtered ? 'No transactions match these filters' : 'No transactions yet'}
                    description={filtered ? 'Try a different date range or clear a filter.' : 'Deposits and withdrawals will appear here.'}
                    className="m-6 border-0"
                  />
                }
              />
              <Pagination pagination={data?.pagination} loading={loading} onPageChange={(page) => setFilters({ page })} />
            </>
          )
        )}
      </Card>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
