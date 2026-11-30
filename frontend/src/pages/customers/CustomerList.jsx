import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus, Users } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { SearchInput } from '@/components/common/SearchInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { listCustomers } from '@/services/customers';
import { cleanParams } from '@/utils/filters';
import { formatDate } from '@/utils/format';
import { CustomerFormDialog } from './CustomerFormDialog';

const DEFAULTS = { search: '', page: 1, limit: 15 };

export default function CustomerList() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [filters, setFilters] = useUrlFilters(DEFAULTS);
  const [formOpen, setFormOpen] = useState(false);

  const { data, loading, error, reload } = useFetch((signal) => listCustomers(cleanParams(filters), signal), [JSON.stringify(filters)]);
  const rows = data?.items ?? [];

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      cell: (c) => (
        <Link to={`/customers/${c.id}`} className="group block rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <span className="font-medium text-foreground group-hover:text-secondary group-hover:underline">{c.fullName}</span>
          <span className="block text-xs text-muted-foreground">{c.customerNumber}</span>
        </Link>
      ),
    },
    { key: 'phone', header: 'Phone', className: 'whitespace-nowrap', cell: (c) => c.phone },
    { key: 'email', header: 'Email', className: 'text-muted-foreground', cell: (c) => c.email || '—' },
    { key: 'accounts', header: 'Accounts', className: 'tabular-nums', cell: (c) => c.accountCount },
    {
      key: 'login',
      header: 'Online banking',
      cell: (c) => (c.hasLogin ? <Badge variant="success">Enabled</Badge> : <Badge variant="muted">No login</Badge>),
    },
    { key: 'created', header: 'Registered', className: 'whitespace-nowrap text-muted-foreground', cell: (c) => formatDate(c.createdAt) },
  ];

  return (
    <>
      <PageHeader
        title="Customers"
        description="Register, search and manage customers."
        actions={
          user.role === 'TELLER' && (
            <Button onClick={() => setFormOpen(true)}>
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Register customer
            </Button>
          )
        }
      />

      <Card>
        <div className="border-b p-4">
          <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Search by name, number, phone or email…" className="max-w-md" />
        </div>

        {error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : (
          <>
            <DataTable
              columns={columns}
              rows={rows}
              loading={loading}
              getRowKey={(c) => c.id}
              caption="Customers"
              empty={
                <EmptyState
                  icon={Users}
                  title={filters.search ? 'No customers match your search' : 'No customers yet'}
                  description={filters.search ? 'Try a different name, number or phone.' : 'Registered customers will appear here.'}
                  className="m-6 border-0"
                />
              }
            />
            <Pagination pagination={data?.pagination} loading={loading} onPageChange={(page) => setFilters({ page })} />
          </>
        )}
      </Card>

      <CustomerFormDialog open={formOpen} onOpenChange={setFormOpen} onCreated={(customer) => navigate(`/customers/${customer.id}`)} />
    </>
  );
}
