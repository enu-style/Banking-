import { CheckCircle2, Undo2, XCircle } from 'lucide-react';
import { DataTable } from '@/components/common/DataTable';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { PanelEmpty } from '@/components/compiler/shared';
import { formatMoney } from '@/utils/format';

const STATEMENT_ICONS = {
  OK: { Icon: CheckCircle2, className: 'text-success', label: 'Succeeded' },
  FAILED: { Icon: XCircle, className: 'text-destructive', label: 'Failed' },
  ROLLED_BACK: { Icon: Undo2, className: 'text-warning', label: 'Undone' },
};

// The result of running the program: what each statement did, printed output and final balances.
export function ResultPanel({ run }) {
  if (!run) return <PanelEmpty title="Nothing run yet" description="Run a program to see its result here." />;
  const execution = run.execution;
  if (!execution) {
    return <PanelEmpty title="This program has not been run" description="Compiling only checks the program and changes nothing. Use Run to execute it." />;
  }

  const balanceColumns = [
    { key: 'account', header: 'Account', cell: (b) => <span className="font-mono text-sm font-medium">{b.accountNumber}</span> },
    { key: 'balance', header: 'Balance in the bank', headerClassName: 'text-right', className: 'text-right font-medium tabular-nums', cell: (b) => formatMoney(b.balance) },
  ];

  return (
    <div className="space-y-5">
      {execution.status === 'EXECUTED' && (
        <Alert variant="success" title="Program executed">
          {execution.statements.length} statement{execution.statements.length === 1 ? '' : 's'} completed. All changes were saved together.
        </Alert>
      )}
      {execution.status === 'ROLLED_BACK' && (
        <Alert variant="destructive" title="Program rolled back">
          {execution.error?.message}
          {execution.error?.line ? ` (line ${execution.error.line})` : ''} Nothing was changed: every statement was undone.
        </Alert>
      )}
      {execution.status === 'NOT_EXECUTED' && (
        <Alert variant="warning" title="Not executed">
          {execution.error?.message}
        </Alert>
      )}

      {execution.statements.length > 0 && (
        <section aria-labelledby="res-statements">
          <h3 id="res-statements" className="mb-2 text-sm font-semibold">
            Statements
          </h3>
          <ol className="divide-y rounded-lg border">
            {execution.statements.map((statement, index) => {
              const { Icon, className, label } = STATEMENT_ICONS[statement.status] || STATEMENT_ICONS.OK;
              return (
                <li key={index} className="flex items-start gap-3 p-3">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${className}`} aria-label={label} />
                  <div className="min-w-0 flex-1">
                    <p className="font-mono text-sm">
                      <span className="mr-2 text-muted-foreground">{statement.line}</span>
                      {statement.statement}
                    </p>
                    {statement.message && <p className="text-xs text-muted-foreground">{statement.message}</p>}
                    {statement.referenceNumber && <p className="font-mono text-xs text-muted-foreground">{statement.referenceNumber}</p>}
                  </div>
                  {statement.status !== 'OK' && <Badge variant={statement.status === 'FAILED' ? 'destructive' : 'warning'}>{label}</Badge>}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {execution.output.length > 0 && (
        <section aria-labelledby="res-output">
          <h3 id="res-output" className="mb-2 text-sm font-semibold">
            Program output
          </h3>
          <pre className="overflow-x-auto rounded-lg bg-primary p-4 font-mono text-[13px] leading-6 text-white" aria-label="Program output">
            {execution.output.map((line) => `> ${line}`).join('\n')}
          </pre>
        </section>
      )}

      {execution.finalBalances.length > 0 && (
        <section aria-labelledby="res-balances" className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="res-balances" className="text-sm font-semibold">
              Balances after the program
            </h3>
            {execution.matchesPrediction === true && <Badge variant="success">Matches the compiler's prediction</Badge>}
            {execution.matchesPrediction === false && <Badge variant="warning">Differs from the prediction</Badge>}
          </div>
          <div className="rounded-lg border">
            <DataTable columns={balanceColumns} rows={execution.finalBalances} loading={false} getRowKey={(b) => b.accountNumber} caption="Balances after the program" />
          </div>
          {execution.matchesPrediction === false && (
            <p className="text-xs text-muted-foreground">Another transaction changed one of these accounts while the program was being prepared, so the real balances differ from the compile-time prediction.</p>
          )}
        </section>
      )}
    </div>
  );
}
