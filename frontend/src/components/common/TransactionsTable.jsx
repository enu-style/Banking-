import { FileText } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { TransactionTypeBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { formatDateTime, formatMoney } from '@/utils/format';

// A transaction list. `showCustomer` adds the customer and who processed it (staff views).
export function TransactionsTable({ rows, loading, onReceipt, showCustomer = false, empty, caption = 'Transactions' }) {
  const columns = [
    { key: 'date', header: 'Date', className: 'whitespace-nowrap text-muted-foreground', cell: (t) => formatDateTime(t.createdAt) },
    { key: 'reference', header: 'Reference', cell: (t) => <span className="font-mono text-xs">{t.referenceNumber}</span> },
    { key: 'type', header: 'Type', cell: (t) => <TransactionTypeBadge type={t.transactionType} /> },
    {
      key: 'account',
      header: 'Account',
      cell: (t) => (
        <div>
          <span className="font-mono text-xs">{t.account.accountNumber}</span>
          {showCustomer && t.customer && <p className="text-xs text-muted-foreground">{t.customer.fullName}</p>}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      headerClassName: 'text-right',
      className: 'whitespace-nowrap text-right font-medium tabular-nums',
      cell: (t) => (
        <span className={cn(t.transactionType === 'DEPOSIT' ? 'text-success' : 'text-foreground')}>
          {t.transactionType === 'DEPOSIT' ? '+' : '−'}
          {formatMoney(t.amount, null)}
        </span>
      ),
    },
    {
      key: 'balance',
      header: 'Balance after',
      headerClassName: 'text-right',
      className: 'whitespace-nowrap text-right tabular-nums text-muted-foreground',
      cell: (t) => formatMoney(t.newBalance, null),
    },
    {
      key: 'description',
      header: 'Description',
      className: 'max-w-[14rem]',
      cell: (t) => <span className="block truncate text-muted-foreground" title={t.description || ''}>{t.description || '—'}</span>,
    },
    ...(showCustomer
      ? [{ key: 'by', header: 'Processed by', className: 'whitespace-nowrap text-muted-foreground', cell: (t) => t.performedBy?.fullName || '—' }]
      : []),
    {
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      cell: (t) => (
        <Button size="sm" variant="ghost" onClick={() => onReceipt(t)} aria-label={`View receipt ${t.referenceNumber}`}>
          <FileText className="h-4 w-4" aria-hidden="true" />
          Receipt
        </Button>
      ),
    },
  ];

  return <DataTable columns={columns} rows={rows} loading={loading} getRowKey={(t) => t.id} caption={caption} empty={empty} />;
}
