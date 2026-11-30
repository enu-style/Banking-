import { ScrollText } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { Pagination } from '@/components/common/Pagination';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { useFetch } from '@/hooks/useFetch';
import { useUrlFilters } from '@/hooks/useUrlFilters';
import { listAuditLogs } from '@/services/admin';
import { cleanParams, hasActiveFilters } from '@/utils/filters';
import { formatDateTime, getTzOffset, humanizeAction } from '@/utils/format';

const DEFAULTS = { action: '', entityType: '', from: '', to: '', page: 1, limit: 25 };

const ACTIONS = [
  'LOGIN_SUCCESS', 'LOGIN_FAILED', 'LOGIN_BLOCKED', 'LOGOUT', 'USER_CREATED', 'USER_UPDATED',
  'CUSTOMER_CREATED', 'CUSTOMER_UPDATED', 'ACCOUNT_CREATED', 'ACCOUNT_STATUS_CHANGED',
  'DEPOSIT', 'WITHDRAWAL', 'STATEMENT_EXPORTED', 'BANKLANG_EXECUTED',
];
const ENTITY_TYPES = ['User', 'Customer', 'Account', 'Transaction', 'CompilerExecution'];

// Failed and blocked sign-ins stand out.
const actionVariant = (action) => (action.includes('FAILED') || action.includes('BLOCKED') ? 'destructive' : 'outline');

export default function AuditLogs() {
  const tzOffset = getTzOffset();
  const [filters, setFilters, resetFilters] = useUrlFilters(DEFAULTS);
  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
  const filtered = hasActiveFilters(filters, DEFAULTS);

  const { data, loading, error, reload } = useFetch((signal) => listAuditLogs(cleanParams({ ...filters, tzOffset }), signal), [JSON.stringify(filters)], { enabled: !rangeInvalid });

  const columns = [
    { key: 'time', header: 'Time', className: 'whitespace-nowrap text-muted-foreground', cell: (l) => formatDateTime(l.createdAt) },
    { key: 'action', header: 'Action', cell: (l) => <Badge variant={actionVariant(l.action)}>{humanizeAction(l.action)}</Badge> },
    { key: 'entity', header: 'Entity', className: 'whitespace-nowrap text-muted-foreground', cell: (l) => l.entityType },
    { key: 'description', header: 'Details', className: 'max-w-md', cell: (l) => <span className="block break-words">{l.description || '—'}</span> },
    {
      key: 'user',
      header: 'User',
      className: 'whitespace-nowrap',
      cell: (l) => (l.user ? <span>{l.user.fullName}<span className="block text-xs text-muted-foreground">{l.user.role.toLowerCase()}</span></span> : <span className="text-muted-foreground">Not signed in</span>),
    },
  ];

  return (
    <>
      <PageHeader title="Audit logs" description="A permanent record of sign-ins, money movements and administrative changes." />

      <Card>
        <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="space-y-1.5">
            <Label htmlFor="al-action">Action</Label>
            <Select id="al-action" value={filters.action} onChange={(e) => setFilters({ action: e.target.value })}>
              <option value="">All actions</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {humanizeAction(a)}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="al-entity">Entity</Label>
            <Select id="al-entity" value={filters.entityType} onChange={(e) => setFilters({ entityType: e.target.value })}>
              <option value="">All entities</option>
              {ENTITY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="al-from">From</Label>
            <Input id="al-from" type="date" value={filters.from} onChange={(e) => setFilters({ from: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="al-to">To</Label>
            <Input id="al-to" type="date" value={filters.to} onChange={(e) => setFilters({ to: e.target.value })} />
          </div>
          {filtered && (
            <div className="flex items-end">
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                Clear filters
              </Button>
            </div>
          )}
        </div>

        {rangeInvalid && (
          <div className="border-b p-4">
            <Alert variant="warning">The "From" date must not be after the "To" date.</Alert>
          </div>
        )}

        {error && !data ? (
          <div className="p-4">
            <ErrorState error={error} onRetry={reload} />
          </div>
        ) : (
          !rangeInvalid && (
            <>
              <DataTable
                columns={columns}
                rows={data?.items ?? []}
                loading={loading}
                getRowKey={(l) => l.id}
                caption="Audit log"
                empty={<EmptyState icon={ScrollText} title={filtered ? 'No entries match these filters' : 'No entries yet'} description={filtered ? 'Try a different filter or date range.' : 'Activity will be recorded here.'} className="m-6 border-0" />}
              />
              <Pagination pagination={data?.pagination} loading={loading} onPageChange={(page) => setFilters({ page })} />
            </>
          )
        )}
      </Card>
    </>
  );
}
