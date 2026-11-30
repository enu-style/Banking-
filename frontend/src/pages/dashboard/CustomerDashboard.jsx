import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Banknote, Download, RefreshCw, WalletCards } from 'lucide-react';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { ReceiptDialog } from '@/components/common/ReceiptDialog';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { useStatementExport } from '@/hooks/useStatementExport';
import { getStatistics, getSummary } from '@/services/dashboard';
import { formatMoney, getTzOffset } from '@/utils/format';
import { ChartsSection, RangeControl, RecentTransactionsCard } from './shared';

export default function CustomerDashboard() {
  const { user } = useAuth();
  const tzOffset = getTzOffset();
  const [days, setDays] = useState(30);
  const [receipt, setReceipt] = useState(null);
  const { exporting, exportCsv } = useStatementExport();

  const summary = useFetch((signal) => getSummary({ tzOffset }, signal), [tzOffset]);
  const stats = useFetch((signal) => getStatistics({ days, tzOffset }, signal), [days, tzOffset]);

  const d = summary.data;
  const loading = summary.loading && !d;
  const refresh = () => {
    summary.reload();
    stats.reload();
  };

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.fullName.split(' ')[0]}`}
        description="Your accounts and recent activity."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
            <Button size="sm" loading={exporting} onClick={() => exportCsv({ tzOffset })}>
              <Download className="h-4 w-4" aria-hidden="true" />
              Download statement
            </Button>
          </>
        }
      />

      {summary.error && !d && <ErrorState error={summary.error} onRetry={summary.reload} />}

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard label="Total balance" value={d && formatMoney(d.totalBalance)} icon={Banknote} loading={loading} hint={d ? `${d.accounts.length} account${d.accounts.length === 1 ? '' : 's'}` : undefined} />
        <StatCard label="Deposited, last 30 days" value={d && formatMoney(d.last30Days.depositTotal)} icon={ArrowDownLeft} tone="deposit" loading={loading} hint={d ? `${d.last30Days.depositCount} deposits` : undefined} />
        <StatCard label="Withdrawn, last 30 days" value={d && formatMoney(d.last30Days.withdrawalTotal)} icon={ArrowUpRight} tone="withdrawal" loading={loading} hint={d ? `${d.last30Days.withdrawalCount} withdrawals` : undefined} />
      </section>

      <section aria-labelledby="my-accounts" className="mt-8">
        <h2 id="my-accounts" className="mb-4 text-lg font-semibold">
          Your accounts
        </h2>
        {loading && <Skeleton className="h-28 w-full" />}
        {d && d.accounts.length === 0 && (
          <EmptyState icon={WalletCards} title="You have no accounts yet" description="A bank teller can open an account for you at the branch." />
        )}
        {d && d.accounts.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {d.accounts.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/accounts/${a.id}`}
                  className="block h-full rounded-xl border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm font-medium">{a.accountNumber}</span>
                    <AccountStatusBadge status={a.status} />
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">{a.accountType === 'SAVINGS' ? 'Savings account' : 'Current account'}</p>
                  <p className="mt-4 text-2xl font-semibold tabular-nums">{formatMoney(a.balance, a.currency)}</p>
                  <p className="text-xs text-muted-foreground">Available balance</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Charts" className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Your activity</h2>
          <RangeControl value={days} onChange={setDays} />
        </div>
        <ChartsSection stats={stats} days={days} />
      </section>

      <div className="mt-8">
        <RecentTransactionsCard summary={summary} onReceipt={setReceipt} />
      </div>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
