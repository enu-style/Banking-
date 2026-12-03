import { DataTable } from '@/components/common/DataTable';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { CodeBlock, PanelEmpty, Unavailable } from '@/components/compiler/shared';

const lineCount = (text) => (text ? text.split('\n').length : 0);

// Phase 5: the original and the optimized three-address code side by side, and what was changed.
export function OptimizationPanel({ run }) {
  if (!run || !run.success) return <Unavailable run={run} what="optimized code" />;
  if (!run.optimizedTac) return <PanelEmpty title="No optimized code" description="Optimization did not run for this program." />;

  const before = lineCount(run.tac);
  const after = lineCount(run.optimizedTac);

  const columns = [
    { key: 'technique', header: 'Technique', className: 'whitespace-nowrap', cell: (l) => <Badge variant="secondary">{l.technique}</Badge> },
    { key: 'line', header: 'Line', className: 'tabular-nums', cell: (l) => l.line },
    {
      key: 'change',
      header: 'Change',
      cell: (l) => (
        <span className="font-mono text-xs">
          <span className="text-muted-foreground">{l.before}</span>
          <span className="mx-2 text-muted-foreground" aria-label="becomes">→</span>
          <span>{l.after}</span>
          {l.reason && <span className="block font-sans text-xs text-muted-foreground">{l.reason}</span>}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-muted-foreground">
          {before} instruction{before === 1 ? '' : 's'} became {after}.
        </p>
        {run.optimizationVerified === true && <Badge variant="success">Behaviour check passed</Badge>}
        {run.optimizationVerified === false && <Badge variant="destructive">Behaviour check failed</Badge>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <section aria-labelledby="opt-before">
          <h3 id="opt-before" className="mb-2 text-sm font-semibold">
            Original three-address code
          </h3>
          <CodeBlock text={run.tac} label="Original three-address code" />
        </section>
        <section aria-labelledby="opt-after">
          <h3 id="opt-after" className="mb-2 text-sm font-semibold">
            Optimized code
          </h3>
          <CodeBlock text={run.optimizedTac} label="Optimized code" />
        </section>
      </div>

      <section aria-labelledby="opt-log">
        <h3 id="opt-log" className="mb-2 text-sm font-semibold">
          What the optimizer did
        </h3>
        {run.optimizationLog.length > 0 ? (
          <div className="rounded-lg border">
            <DataTable columns={columns} rows={run.optimizationLog.map((entry, index) => ({ ...entry, id: index }))} loading={false} getRowKey={(l) => l.id} caption="Optimizations applied" />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Nothing could be optimized. Balances of accounts that already exist can change at any moment, so the optimizer never folds them.</p>
        )}
      </section>

      <Alert variant="info">
        The optimized code is for study. When you run a program, the bank executes your statements one by one, so every deposit and withdrawal is recorded as its own transaction. The compiler checks that the optimized code gives the same balances as the original.
      </Alert>
    </div>
  );
}
