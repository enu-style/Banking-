import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Pencil, Plus, WalletCards } from 'lucide-react';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { DataTable } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { PageLoader } from '@/components/common/PageLoader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { getCustomer } from '@/services/customers';
import { formatDate, formatDateOnly, formatMoney } from '@/utils/format';
import { AccountFormDialog } from '@/pages/accounts/AccountFormDialog';
import { CustomerEditDialog } from './CustomerEditDialog';

export default function CustomerDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: customer, loading, error, reload } = useFetch((signal) => getCustomer(id, signal), [id]);
  const [editOpen, setEditOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);

  if (loading && !customer) return <PageLoader label="Loading customer…" />;
  if (error && !customer) {
    return error.response?.status === 404 ? (
      <EmptyState icon={WalletCards} title="Customer not found" description="This customer does not exist." action={<Button asChild><Link to="/customers">Back to customers</Link></Button>} />
    ) : (
      <ErrorState error={error} onRetry={reload} />
    );
  }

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
    { key: 'type', header: 'Type', cell: (a) => (a.accountType === 'SAVINGS' ? 'Savings' : 'Current') },
    { key: 'balance', header: 'Balance', headerClassName: 'text-right', className: 'text-right font-medium tabular-nums', cell: (a) => formatMoney(a.balance, a.currency) },
    { key: 'status', header: 'Status', cell: (a) => <AccountStatusBadge status={a.status} /> },
  ];

  const details = [
    ['Phone', customer.phone],
    ['Email', customer.email || '—'],
    ['Address', customer.address || '—'],
    ['Date of birth', formatDateOnly(customer.dateOfBirth)],
    ['Registered', formatDate(customer.createdAt)],
  ];

  return (
    <>
      <PageHeader
        title={customer.fullName}
        description={`Customer ${customer.customerNumber}`}
        actions={
          <>
            <Button variant="outline" onClick={() => setEditOpen(true)}>
              <Pencil className="h-4 w-4" aria-hidden="true" />
              Edit
            </Button>
            {user.role === 'TELLER' && (
              <Button onClick={() => setAccountOpen(true)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Open account
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[22rem_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="space-y-3 text-sm">
              {details.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium">{value}</dd>
                </div>
              ))}
              <div className="flex justify-between gap-4">
                <dt className="text-muted-foreground">Online banking</dt>
                <dd>{customer.hasLogin ? <Badge variant="success">Enabled</Badge> : <Badge variant="muted">No login</Badge>}</dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Accounts</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <DataTable
              columns={columns}
              rows={customer.accounts}
              loading={false}
              getRowKey={(a) => a.id}
              caption={`Accounts of ${customer.fullName}`}
              empty={<EmptyState icon={WalletCards} title="No accounts yet" description="Open an account to let this customer deposit money." className="m-6 border-0" />}
            />
          </CardContent>
        </Card>
      </div>

      <CustomerEditDialog customer={customer} open={editOpen} onOpenChange={setEditOpen} onSaved={reload} />
      <AccountFormDialog open={accountOpen} onOpenChange={setAccountOpen} customer={customer} onCreated={reload} />
    </>
  );
}
