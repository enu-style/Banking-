import { useState } from 'react';
import { FolderOpen, History } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { Pagination } from '@/components/common/Pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { useFetch } from '@/hooks/useFetch';
import { listRuns } from '@/services/compiler';
import { cleanParams } from '@/utils/filters';
import { formatDateTime } from '@/utils/format';

const EXECUTION_BADGES = {
  EXECUTED: <Badge variant="success">Executed</Badge>,
  ROLLED_BACK: <Badge variant="warning">Rolled back</Badge>,
  NOT_EXECUTED: <Badge variant="muted">Not executed</Badge>,
};

// Past compile and run attempts. Administrators see everyone's; tellers see their own.
export function HistoryCard({ refreshKey, showUser, onOpen }) {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [openingId, setOpeningId] = useState(null);

  const { data, loading, error, reload } = useFetch((signal) => listRuns(cleanParams({ status, page, limit: 8 }), signal), [status, page, refreshKey]);

  async function open(id) {
    setOpeningId(id);
    try {
      await onOpen(id);
    } finally {
      setOpeningId(null);
    }
  }

  const columns = [
    { key: 'time', header: 'Time', className: 'whitespace-nowrap text-muted-foreground', cell: (r) => formatDateTime(r.createdAt) },
    {
      key: 'result',
      header: 'Result',
      cell: (r) => (
        <div className="flex flex-wrap gap-1.5">
          {r.compilationStatus === 'SUCCESS' ? <Badge variant="success">Compiled</Badge> : <Badge variant="destructive">Errors</Badge>}
          {r.executionStatus && EXECUTION_BADGES[r.executionStatus]}
        </div>
      ),
    },
    {
      key: 'program',
      header: 'Program',
      className: 'max-w-[18rem]',
      cell: (r) => (
        <span className="block truncate font-mono text-xs" title={r.sourcePreview}>
          {r.sourcePreview.replace(/\s+/g, ' ')}
        </span>
      ),
    },
    ...(showUser ? [{ key: 'user', header: 'By', className: 'whitespace-nowrap', cell: (r) => r.user?.fullName || '—' }] : []),
    {
      key: 'open',
      header: <span className="sr-only">Open</span>,
      className: 'text-right',
      cell: (r) => (
        <Button size="sm" variant="ghost" loading={openingId === r.id} disabled={openingId !== null} onClick={() => open(r.id)} aria-label={`Open the program from ${formatDateTime(r.createdAt)}`}>
          <FolderOpen className="h-4 w-4" aria-hidden="true" />
          Open
        </Button>
      ),
    },
  ];

  return (
    <Card>
      <CardHeader className="flex-col gap-3 space-y-0 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle>Run history</CardTitle>
          <CardDescription>{showUser ? 'Every compile and run by every user.' : 'Your recent compiles and runs.'}</CardDescription>
        </div>
        <Select
          aria-label="Filter history by compile result"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="sm:w-48"
        >
          <option value="">All runs</option>
          <option value="SUCCESS">Compiled successfully</option>
          <option value="FAILED">With errors</option>
        </Select>
      </CardHeader>

      {error && !data ? (
        <div className="p-6 pt-0">
          <ErrorState error={error} onRetry={reload} />
        </div>
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={data?.items ?? []}
            loading={loading}
            getRowKey={(r) => r.id}
            caption="Run history"
            empty={<EmptyState icon={History} title="No runs yet" description="Compile a program and it will appear here." className="m-6 border-0" />}
          />
          <Pagination pagination={data?.pagination} loading={loading} onPageChange={setPage} />
        </>
      )}
    </Card>
  );
}
