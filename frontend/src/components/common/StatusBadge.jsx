import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function AccountStatusBadge({ status }) {
  return status === 'ACTIVE' ? <Badge variant="success">Active</Badge> : <Badge variant="warning">Suspended</Badge>;
}

export function TransactionTypeBadge({ type }) {
  return type === 'DEPOSIT' ? (
    <Badge variant="success">
      <ArrowDownLeft className="h-3 w-3" aria-hidden="true" />
      Deposit
    </Badge>
  ) : (
    <Badge variant="muted">
      <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
      Withdrawal
    </Badge>
  );
}

export function TransactionStatusBadge({ status }) {
  return status === 'COMPLETED' ? <Badge variant="success">Completed</Badge> : <Badge variant="warning">Reversed</Badge>;
}
