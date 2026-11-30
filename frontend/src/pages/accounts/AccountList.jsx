import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Plus, WalletCards } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { SearchInput } from '@/components/common/SearchInput';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { listAccounts } from '@/services/accounts';
import { cleanParams, hasActiveFilters } from '@/utils/filters';
import { formatDate, formatMoney } from '@/utils/format';
import { AccountFormDialog } from './AccountFormDialog';

const DEFAULTS = { search: '', status: '', accountType: '', page: 1, limit: 15 };

// Staff view: every account, with search and filters.
export default function AccountList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters, resetFilters] = useUrlFilters(DEFAULTS);
  const [formOpen, setFormOpen] = useState(false);

  const { data, loading, error, reload } = useFetch((signal) => listAccounts(cleanParams(filters), signal), [JSON.stringify(filters)]);
  const filtered = hasActiveFilters(filters, DEFAULTS);

  const columns = [
    {
      key: 'number',
      header: 'Account',
      cell: (a) => (
        <Link to={`/accounts/${a.id}`} className="font-mono text-sm font-medium text-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {a.accountNumber}
        </Link>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      cell: (a) => (
        <Link to={`/customers/${a.customer.id}`} className="group block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="font-medium group-hover:underline">{a.customer.fullName}</span>
          <span className="block text-xs text-muted-foreground">{a.customer.customerNumber}</span>
        </Link>
      ),
    },
    { key: 'type', header: 'Type', cell: (a) => (a.accountType === 'SAVINGS' ? 'Savings' : 'Current') },
    { key: 'balance', header: 'Balance', headerClassName: 'text-right', className: 'whitespace-nowrap text-right font-medium tabular-nums', cell: (a) => formatMoney(a.balance, a.currency) },
    { key: 'status', header: 'Status', cell: (a) => <AccountStatusBadge status={a.status} /> },
    { key: 'opened', header: 'Opened', className: 'whitespace-nowrap text-muted-foreground', cell: (a) => formatDate(a.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Search accounts and check balances and status."
        actions={
          user.role === 'TELLER' && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Open account
            </Button>
          )
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Account number, customer name or number…" className="md:w-80" />
          <div className="grid grid-cols-2 gap-3 md:flex">
            <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} className="md:w-40">
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </Select>
            <Select aria-label="Filter by type" value={filters.accountType} onChange={(e) => setFilters({ accountType: e.target.value })} className="md:w-40">
              <option value="">All types</option>
              <option value="SAVINGS">Savings</option>
              <option value="CURRENT">Current</option>
            </Select>
          </div>
          {filtered && (
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          )}
        </div>

        {error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={data?.items ?? []}
              loading={loading}
              getRowKey={(a) => a.id}
              caption="Accounts"
              empty={<EmptyState icon={WalletCards} title={filtered ? 'No accounts match these filters' : 'No accounts yet'} description={filtered ? 'Try clearing a filter.' : 'Open an account for a customer to get started.'} className="m-6 border-0" />}
            />
            <Pagination pagination={data?.pagination} loading={loading} onPageChange={(page) => setFilters({ page })} />
          </>
        )}
      </Card>

      <AccountFormDialog open={formOpen} onOpenChange={setFormOpen} onCreated={(account) => navigate(`/accounts/${account.id}`)} />
    </>
  );
}
