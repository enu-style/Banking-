import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight, Bell, ScrollText } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import api from '@/services/api';
import { formatDateTime, formatMoney, humanizeAction } from '@/utils/format';
import { getErrorMessage } from '@/utils/errors';

// "Recent activity" from the real API:
//   administrators -> the latest audit log entries
//   tellers/customers -> the latest transactions they are allowed to see
function describe(item, isAdmin) {
  if (isAdmin) {
    return {
      icon: ScrollText,
      title: humanizeAction(item.action),
      detail: item.user ? `${item.user.fullName} · ${formatDateTime(item.createdAt)}` : formatDateTime(item.createdAt),
    };
  }
  const deposit = item.transactionType === 'DEPOSIT';
  return {
    icon: deposit ? ArrowDownLeft : ArrowUpRight,
    title: `${deposit ? 'Deposit' : 'Withdrawal'} · ${item.account.accountNumber}`,
    detail: `${deposit ? '+' : '−'}${formatMoney(item.amount)} · ${formatDateTime(item.createdAt)}`,
    tone: deposit ? 'text-success' : 'text-foreground',
  };
}

export function NotificationsMenu() {
  const { user } = useAuth();
  const isAdmin = user.role === 'ADMIN';
  const [state, setState] = useState({ status: 'idle', items: [], error: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: 'loading', error: null }));
    try {
      const { data } = await api.get(isAdmin ? '/audit-logs' : '/transactions', { params: { limit: 6 } });
      setState({ status: 'ready', items: data.data.items, error: null });
    } catch (error) {
      setState({ status: 'error', items: [], error: getErrorMessage(error, 'Could not load recent activity.') });
    }
  }, [isAdmin]);

  const viewAllPath = isAdmin ? '/audit-logs' : '/transactions';

  return (
    <DropdownMenu onOpenChange={(open) => open && load()}>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Recent activity">
          <Bell className="h-5 w-5" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] max-w-[calc(100vw-1.5rem)] p-0">
        <div className="border-b px-4 py-3">
          <p className="text-sm font-semibold">Recent activity</p>
          <p className="text-xs text-muted-foreground">{isAdmin ? 'Latest system events' : 'Your latest transactions'}</p>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {(state.status === 'loading' || state.status === 'idle') && (
            <div className="space-y-3 p-4">
              {[0, 1, 2].map((n) => (
                <div key={n} className="flex items-center gap-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <Skeleton className="h-3.5 w-2/3" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                </div>
              ))}
            </div>
          )}

          {state.status === 'error' && (
            <div className="space-y-3 p-4 text-center">
              <p className="text-sm text-muted-foreground">{state.error}</p>
              <Button size="sm" variant="outline" onClick={load}>
                Try again
              </Button>
            </div>
          )}

          {state.status === 'ready' && state.items.length === 0 && (
            <p className="p-6 text-center text-sm text-muted-foreground">No recent activity yet.</p>
          )}

          {state.status === 'ready' && state.items.length > 0 && (
            <ul className="divide-y">
              {state.items.map((item) => {
                const { icon: Icon, title, detail, tone } = describe(item, isAdmin);
                return (
                  <li key={item.id} className="flex items-start gap-3 px-4 py-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{title}</p>
                      <p className={`truncate text-xs ${tone || 'text-muted-foreground'}`}>{detail}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="border-t p-1.5">
          <DropdownMenuItem asChild>
            <Link to={viewAllPath} className="justify-center font-medium text-secondary">
              View all
            </Link>
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
