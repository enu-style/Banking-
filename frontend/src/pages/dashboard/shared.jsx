import { Link } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { ActivityChart } from '@/components/charts/ActivityChart';
import { CountChart } from '@/components/charts/CountChart';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { TransactionsTable } from '@/components/common/TransactionsTable';
import { Skeleton } from '@/components/ui/skeleton';
import { Receipt } from 'lucide-react';

export const RANGE_OPTIONS = [
  { value: 7, label: '7 days' },
  { value: 30, label: '30 days' },
  { value: 90, label: '90 days' },
];

export function RangeControl({ value, onChange }) {
  return <SegmentedControl label="Time range" value={value} onChange={onChange} options={RANGE_OPTIONS} />;
}

// The two charts (money per day, transactions per day) with their loading and error states.
export function ChartsSection({ stats, days }) {
  const series = stats.data?.series;
  const body = (render) => {
    if (stats.error && !series) return <ErrorState error={stats.error} onRetry={stats.reload} />;
    if (!series) return <Skeleton className="h-72 w-full" />;
    return render(series);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Deposits and withdrawals</CardTitle>
          <CardDescription>Amount per day, last {days} days</CardDescription>
        </CardHeader>
        <CardContent>{body((s) => <ActivityChart series={s} />)}</CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Transaction activity</CardTitle>
          <CardDescription>Number of transactions per day, last {days} days</CardDescription>
        </CardHeader>
        <CardContent>{body((s) => <CountChart series={s} />)}</CardContent>
      </Card>
    </div>
  );
}

// The latest transactions, with a link to the full list.
export function RecentTransactionsCard({ summary, onReceipt, showCustomer, title = 'Recent transactions' }) {
  const rows = summary.data?.recentTransactions ?? [];
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between gap-4 space-y-0">
        <CardTitle>{title}</CardTitle>
        <Link to="/transactions" className="text-sm font-medium text-secondary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          View all
        </Link>
      </CardHeader>
      <CardContent className="p-0">
        {summary.error && !summary.data ? (
          <div className="p-6 pt-0">
            <ErrorState error={summary.error} onRetry={summary.reload} />
          </div>
        ) : (
          <TransactionsTable
            rows={rows}
            loading={summary.loading}
            showCustomer={showCustomer}
            onReceipt={onReceipt}
            caption={title}
            empty={<EmptyState icon={Receipt} title="No transactions yet" description="Deposits and withdrawals will appear here." className="m-6 border-0" />}
          />
        )}
      </CardContent>
    </Card>
  );
}
