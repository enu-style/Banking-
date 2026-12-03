import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { PanelEmpty } from '@/components/compiler/shared';
import { phaseLabel } from '@/utils/compiler';

// Lexical, syntax and semantic errors (and warnings). Clicking one jumps to its place in the editor.
export function ErrorsPanel({ run, onJump }) {
  if (!run) return <PanelEmpty title="Nothing compiled yet" description="Errors and warnings appear here after you compile." />;

  const items = [
    ...run.errors.map((item) => ({ ...item, kind: 'error' })),
    ...run.warnings.map((item) => ({ ...item, kind: 'warning' })),
  ];

  if (items.length === 0) {
    return (
      <Alert variant="success" title="No errors">
        The program passed lexical, syntax and semantic analysis.
      </Alert>
    );
  }

  return (
    <div className="space-y-3">
      {run.errors.length > 0 && (
        <p className="text-sm text-muted-foreground">
          Compilation stopped in the <strong className="text-foreground">{phaseLabel(run.failedPhase).toLowerCase()}</strong> phase. Click an item to jump to it in the editor.
        </p>
      )}
      <ul className="space-y-2">
        {items.map((item, index) => (
          <li key={index}>
            <button
              type="button"
              onClick={() => onJump(item.line, item.column)}
              className="flex w-full items-start gap-3 rounded-lg border bg-card p-3 text-left transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Badge variant={item.kind === 'error' ? 'destructive' : 'warning'} className="mt-0.5 shrink-0">
                {item.kind === 'error' ? phaseLabel(item.phase) : 'Warning'}
              </Badge>
              <span className="min-w-0 flex-1">
                <span className="block text-sm text-foreground">{item.message}</span>
                <span className="block text-xs text-muted-foreground">
                  Line {item.line}, column {item.column}
                  {item.code ? ` · ${item.code}` : ''}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
