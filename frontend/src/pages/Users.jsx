import { useState } from 'react';
import { PauseCircle, PlayCircle, UserCog, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DataTable } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { RoleBadge } from '@/components/common/RoleBadge';
import { SearchInput } from '@/components/common/SearchInput';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { ROLE_LABELS } from '@/config/roles';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { updateUser, listUsers } from '@/services/admin';
import { cleanParams, hasActiveFilters } from '@/utils/filters';
import { formatDate } from '@/utils/format';
import { EmployeeFormDialog } from './admin/EmployeeFormDialog';

const DEFAULTS = { search: '', role: '', status: '', page: 1, limit: 15 };

export default function Users() {
  const { user: me } = useAuth();
  const [filters, setFilters, resetFilters] = useUrlFilters(DEFAULTS);
  const [formOpen, setFormOpen] = useState(false);
  const [statusChange, setStatusChange] = useState(null); // { user }
  const [roleChange, setRoleChange] = useState(null); // { user, role }

  const { data, loading, error, reload } = useFetch((signal) => listUsers(cleanParams(filters), signal), [JSON.stringify(filters)]);
  const filtered = hasActiveFilters(filters, DEFAULTS);

  const columns = [
    {
      key: 'name',
      header: 'User',
      cell: (u) => (
        <div>
          <span className="font-medium">{u.fullName}</span>
          {u.id === me.id && (
            <Badge variant="outline" className="ml-2">
              You
            </Badge>
          )}
          <span className="block text-xs text-muted-foreground">{u.email}</span>
        </div>
      ),
    },
    { key: 'role', header: 'Role', cell: (u) => <RoleBadge role={u.role} /> },
    { key: 'status', header: 'Status', cell: (u) => (u.status === 'ACTIVE' ? <Badge variant="success">Active</Badge> : <Badge variant="warning">Suspended</Badge>) },
    { key: 'customer', header: 'Customer no.', className: 'text-muted-foreground', cell: (u) => u.customerNumber || '—' },
    { key: 'created', header: 'Created', className: 'whitespace-nowrap text-muted-foreground', cell: (u) => formatDate(u.createdAt) },
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      cell: (u) =>
        u.id === me.id ? (
          <span className="text-xs text-muted-foreground">Your own account</span>
        ) : (
          <div className="flex items-center justify-end gap-2">
            {u.role !== 'CUSTOMER' && (
              <Select aria-label={`Role of ${u.fullName}`} value={u.role} onChange={(e) => setRoleChange({ user: u, role: e.target.value })} className="h-9 w-36">
                <option value="TELLER">Bank teller</option>
                <option value="ADMIN">Administrator</option>
              </Select>
            )}
            <Button size="sm" variant="outline" onClick={() => setStatusChange({ user: u })}>
              {u.status === 'ACTIVE' ? <PauseCircle className="h-4 w-4" aria-hidden="true" /> : <PlayCircle className="h-4 w-4" aria-hidden="true" />}
              {u.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
            </Button>
          </div>
        ),
    },
  ];

  const suspending = statusChange?.user.status === 'ACTIVE';

  return (
    <>
      <PageHeader
        title="Users"
        description="Employees and customer logins: roles and access."
        actions={
          <Button onClick={() => setFormOpen(true)}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            Register employee
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b p-4 md:flex-row md:items-center">
          <SearchInput value={filters.search} onChange={(search) => setFilters({ search })} placeholder="Search by name or email…" className="md:w-80" />
          <div className="grid grid-cols-2 gap-3 md:flex">
            <Select aria-label="Filter by role" value={filters.role} onChange={(e) => setFilters({ role: e.target.value })} className="md:w-44">
              <option value="">All roles</option>
              <option value="ADMIN">Administrators</option>
              <option value="TELLER">Bank tellers</option>
              <option value="CUSTOMER">Customers</option>
            </Select>
            <Select aria-label="Filter by status" value={filters.status} onChange={(e) => setFilters({ status: e.target.value })} className="md:w-40">
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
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
              getRowKey={(u) => u.id}
              caption="Users"
              empty={<EmptyState icon={UserCog} title="No users match these filters" description="Try clearing a filter." className="m-6 border-0" />}
            />
            <Pagination pagination={data?.pagination} loading={loading} onPageChange={(page) => setFilters({ page })} />
          </>
        )}
      </Card>

      <EmployeeFormDialog open={formOpen} onOpenChange={setFormOpen} onCreated={reload} />

      <ConfirmDialog
        open={Boolean(statusChange)}
        onOpenChange={(open) => !open && setStatusChange(null)}
        title={statusChange ? `${suspending ? 'Suspend' : 'Activate'} ${statusChange.user.fullName}?` : ''}
        description={suspending ? 'They are signed out immediately and cannot sign in until you activate them again.' : 'They will be able to sign in again.'}
        confirmLabel={suspending ? 'Suspend user' : 'Activate user'}
        destructive={suspending}
        onConfirm={async () => {
          await updateUser(statusChange.user.id, { status: suspending ? 'SUSPENDED' : 'ACTIVE' });
          toast.success(`${statusChange.user.fullName} is now ${suspending ? 'suspended' : 'active'}`);
          reload();
        }}
      />

      <ConfirmDialog
        open={Boolean(roleChange)}
        onOpenChange={(open) => !open && setRoleChange(null)}
        title={roleChange ? `Change the role of ${roleChange.user.fullName}?` : ''}
        description={roleChange ? `${ROLE_LABELS[roleChange.user.role]} → ${ROLE_LABELS[roleChange.role]}. The change applies at once.` : ''}
        confirmLabel="Change role"
        onConfirm={async () => {
          await updateUser(roleChange.user.id, { role: roleChange.role });
          toast.success(`${roleChange.user.fullName} is now ${ROLE_LABELS[roleChange.role].toLowerCase()}`);
          reload();
        }}
      />
    </>
  );
}
