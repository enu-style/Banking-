import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowDownToLine, ArrowUpFromLine, ArrowUpRight, Code2, Coins, RefreshCw, Users, WalletCards } from 'lucide-react';
import { ApiStatus } from '@/components/common/ApiStatus';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { ReceiptDialog } from '@/components/common/ReceiptDialog';
import { StatCard } from '@/components/common/StatCard';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useFetch } from '@/hooks/useFetch';
import { getStatistics, getSummary } from '@/services/dashboard';
import { formatMoney, getTzOffset } from '@/utils/format';
import { ChartsSection, RangeControl, RecentTransactionsCard } from './shared';

export default function TellerDashboard() {
  const { user } = useAuth();
  const tzOffset = getTzOffset();
  const [days, setDays] = useState(30);
  const [receipt, setReceipt] = useState(null);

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
        description="Your work today and across the bank."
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

      <div className="mb-6 flex flex-wrap gap-3">
        <Button asChild>
          <Link to="/deposit">
            <ArrowDownToLine className="h-4 w-4" aria-hidden="true" />
            New deposit
          </Link>
        </Button>
        <Button asChild variant="secondary">
          <Link to="/withdraw">
            <ArrowUpFromLine className="h-4 w-4" aria-hidden="true" />
            New withdrawal
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/customers">
            <Users className="h-4 w-4" aria-hidden="true" />
            Customers
          </Link>
        </Button>
        <Button asChild variant="outline">
          <Link to="/compiler">
            <Code2 className="h-4 w-4" aria-hidden="true" />
            BankLang compiler
          </Link>
        </Button>
      </div>

      {summary.error && !d && <ErrorState error={summary.error} onRetry={summary.reload} />}

      <section aria-label="Key figures" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Deposits today" value={d && formatMoney(d.today.depositTotal)} icon={ArrowDownLeft} tone="deposit" loading={loading} hint={d ? `${d.today.depositCount} processed by you` : undefined} />
        <StatCard label="Withdrawals today" value={d && formatMoney(d.today.withdrawalTotal)} icon={ArrowUpRight} tone="withdrawal" loading={loading} hint={d ? `${d.today.withdrawalCount} processed by you` : undefined} />
        <StatCard label="Processed by you, all time" value={d && d.allTime.count} icon={Coins} tone="info" loading={loading} hint={d ? `Volume ${formatMoney(d.allTime.volume)}` : undefined} />
        <StatCard label="Customers · active accounts" value={d && `${d.totals.customers} · ${d.totals.activeAccounts}`} icon={WalletCards} loading={loading} />
      </section>

      <section aria-label="Charts" className="mt-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Your activity</h2>
          <RangeControl value={days} onChange={setDays} />
        </div>
        <ChartsSection stats={stats} days={days} />
      </section>

      <div className="mt-8">
        <RecentTransactionsCard summary={summary} onReceipt={setReceipt} showCustomer title="Your recent transactions" />
      </div>

      <ReceiptDialog receipt={receipt} onClose={() => setReceipt(null)} />
    </>
  );
}
