import { useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Banknote, CheckCircle2, Coins, PauseCircle, RefreshCw, Users, WalletCards } from 'lucide-react';
import { ApiStatus } from '@/components/common/ApiStatus';
import { PageHeader } from '@/components/common/PageHeader';
import { ReceiptDialog } from '@/components/common/ReceiptDialog';
import { StatCard } from '@/components/common/StatCard';
import { ErrorState } from '@/components/common/ErrorState';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useFetch } from '@/hooks/useFetch';
import { getStatistics, getSummary } from '@/services/dashboard';
import { formatDateTime, formatMoney, getTzOffset, humanizeAction } from '@/utils/format';
import { ChartsSection, RangeControl, RecentTransactionsCard } from './shared';

export default function AdminDashboard() {
  const tzOffset = getTzOffset();
  const [days, setDays] = useState(30);
  const [receipt, setReceipt] = useState(null);

  const summary = useFetch((signal) => getSummary({ tzOffset }, signal), [tzOffset]);
  const stats = useFetch((signal) => getStatistics({ days, tzOffset }, signal), [days, tzOffset]);

  const t = summary.data?.totals;
  const today = summary.data?.today;
  const loading = summary.loading && !summary.data;
  const refresh = () => {
    summary.reload();
    stats.reload();
  };

  return (
    <>
      <PageHeader
        title="Administrator dashboard"
        description="System-wide figures, taken live from the database."
        actions={
          <>
            <ApiStatus />
            <Button variant="outline" size="sm" onClick={refresh}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Refresh
            </Button>
          </>
        }
      />

      {summary.error && !summary.data && <ErrorState error={summary.error} onRetry={summary.reload} />}

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total customers" value={t?.customers} icon={Users} loading={loading} hint={t ? `${t.employees} active employees` : undefined} />
        <StatCard label="Total accounts" value={t?.accounts} icon={WalletCards} loading={loading} hint={t ? `Balance ${formatMoney(t.totalBalance)}` : undefined} />
        <StatCard label="Active accounts" value={t?.activeAccounts} icon={CheckCircle2} tone="deposit" loading={loading} />
        <StatCard label="Suspended accounts" value={t?.suspendedAccounts} icon={PauseCircle} tone="warning" loading={loading} />
        <StatCard
          label="Total deposits"
          value={t && formatMoney(t.depositTotal)}
          icon={ArrowDownLeft}
          tone="deposit"
          loading={loading}
          hint={t ? `${t.depositCount} transactions · today ${formatMoney(today.depositTotal, null)}` : undefined}
        />
        <StatCard
          label="Total withdrawals"
          value={t && formatMoney(t.withdrawalTotal)}
          icon={ArrowUpRight}
          tone="withdrawal"
          loading={loading}
          hint={t ? `${t.withdrawalCount} transactions · today ${formatMoney(today.withdrawalTotal, null)}` : undefined}
        />
        <StatCard label="Transaction volume" value={t && formatMoney(t.volume)} icon={Coins} tone="info" loading={loading} hint={t ? `${t.count} transactions in total` : undefined} />
        <StatCard label="Money held in accounts" value={t && formatMoney(t.totalBalance)} icon={Banknote} loading={loading} hint="Deposits minus withdrawals" />
      </section>

      <section aria-label="Charts" className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Activity</h2>
          <RangeControl value={days} onChange={setDays} />
        </div>
        <ChartsSection stats={stats} days={days} />
      </section>

      <div className="mt-8 grid gap-6 2xl:grid-cols-[1.6fr_1fr]">
        <RecentTransactionsCard summary={summary} onReceipt={setReceipt} showCustomer />
        <Card>
          <CardHeader>
            <CardTitle>Recent system activity</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {(summary.data?.recentActivities ?? []).map((a) => (
                <li key={a.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-medium">{humanizeAction(a.action)}</p>
                  <p className="text-xs text-muted-foreground">
                    {a.user ? `${a.user.fullName} · ` : ''}
                    {formatDateTime(a.createdAt)}
                  </p>
                  {a.description && <p className="mt-0.5 truncate text-xs text-muted-foreground" title={a.description}>{a.description}</p>}
                </li>
              ))}
              {!loading && (summary.data?.recentActivities ?? []).length === 0 && <li className="py-6 text-center text-sm text-muted-foreground">No activity yet.</li>}
            </ul>
          </CardContent>
        </Card>
      </div>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
