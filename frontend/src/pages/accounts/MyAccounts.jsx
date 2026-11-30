import { Link } from 'react-router-dom';
import { WalletCards } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { Skeleton } from '@/components/ui/skeleton';
import { useFetch } from '@/hooks/useFetch';
import { listAccounts } from '@/services/accounts';
import { formatDate, formatMoney } from '@/utils/format';

// A customer's own accounts (the server only returns accounts that belong to them).
export default function MyAccounts() {
  const { data, loading, error, reload } = useFetch((signal) => listAccounts({ limit: 100 }, signal), []);
  const accounts = data?.items ?? [];

  return (
    <>
      <PageHeader title="My accounts" description="Your accounts, balances and status." />

      {error && !data && <ErrorState error={error} onRetry={reload} />}
      {loading && !data && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1].map((n) => (
            <Skeleton key={n} className="h-36 w-full" />
          ))}
        </div>
      )}
      {data && accounts.length === 0 && <EmptyState icon={WalletCards} title="You have no accounts yet" description="A bank teller can open an account for you at the branch." />}

      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {accounts.map((a) => (
          <li key={a.id}>
            <Link
              to={`/accounts/${a.id}`}
              className="block h-full rounded-xl border bg-card p-5 shadow-card transition-all hover:-translate-y-0.5 hover:border-secondary/40 hover:shadow-pop focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-medium">{a.accountNumber}</span>
                <AccountStatusBadge status={a.status} />
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                {a.accountType === 'SAVINGS' ? 'Savings account' : 'Current account'} · opened {formatDate(a.createdAt)}
              </p>
              <p className="mt-4 text-2xl font-semibold tabular-nums">{formatMoney(a.balance, a.currency)}</p>
              <p className="text-xs text-muted-foreground">Available balance</p>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
