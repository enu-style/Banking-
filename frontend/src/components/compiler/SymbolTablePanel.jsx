import { DataTable } from '@/components/common/DataTable';
import { AccountStatusBadge } from '@/components/common/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { PanelEmpty, Unavailable } from '@/components/compiler/shared';
import { formatMoney } from '@/utils/format';

// Phase 3: the accounts the program uses, and what the compiler works out about each one.
export function SymbolTablePanel({ run }) {
  if (!run) return <Unavailable run={null} what="symbol table" />;
  if (run.symbolTable.length === 0) {
    return run.success ? (
      <PanelEmpty title="No accounts used" description="The program does not use any account." />
    ) : (
      <Unavailable run={run} what="symbol table" />
    );
  }

  const columns = [
    { key: 'name', header: 'Account', cell: (s) => <span className="font-mono text-sm font-medium">{s.name}</span> },
    { key: 'origin', header: 'Declared', cell: (s) => (s.origin === 'database' ? <Badge variant="muted">In the bank</Badge> : <Badge variant="secondary">Line {s.declaredLine}</Badge>) },
    { key: 'status', header: 'Status', cell: (s) => <AccountStatusBadge status={s.status} /> },
    { key: 'initial', header: 'Balance before', headerClassName: 'text-right', className: 'whitespace-nowrap text-right tabular-nums', cell: (s) => formatMoney(s.initialBalance, null) },
    { key: 'final', header: 'Balance after', headerClassName: 'text-right', className: 'whitespace-nowrap text-right font-medium tabular-nums', cell: (s) => formatMoney(s.finalBalance, null) },
    { key: 'ops', header: 'Deposits / withdrawals / checks', className: 'tabular-nums text-muted-foreground', cell: (s) => `${s.deposits} / ${s.withdrawals} / ${s.inquiries}` },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        The semantic analyzer simulated the program on these accounts. "Balance after" is what it predicts; it also checks that every account exists, is active, and never goes below zero.
      </p>
      <div className="rounded-lg border">
        <DataTable columns={columns} rows={run.symbolTable} loading={false} getRowKey={(s) => s.name} caption="Symbol table" />
      </div>
    </div>
  );
}
