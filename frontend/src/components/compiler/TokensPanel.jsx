import { DataTable } from '@/components/common/DataTable';
import { Badge } from '@/components/ui/badge';
import { PanelEmpty } from '@/components/compiler/shared';
import { countTokensByType } from '@/utils/compiler';

const VARIANTS = { KEYWORD: 'secondary', IDENTIFIER: 'success', NUMBER: 'warning', OPERATOR: 'muted', COMMA: 'muted', SEMICOLON: 'muted' };
const MAX_ROWS = 500;

// Phase 1: the lexer's output, one row per token.
export function TokensPanel({ run }) {
  if (!run) return <PanelEmpty title="Nothing compiled yet" description="Compile a program to see its tokens." />;
  if (run.tokens.length === 0) return <PanelEmpty title="No tokens" description="The program has no tokens (it is empty, or only contains comments)." />;

  const counts = countTokensByType(run.tokens);
  const rows = run.tokens.slice(0, MAX_ROWS).map((token, index) => ({ ...token, index: index + 1 }));

  const columns = [
    { key: 'n', header: '#', className: 'tabular-nums text-muted-foreground', cell: (t) => t.index },
    { key: 'type', header: 'Type', cell: (t) => <Badge variant={VARIANTS[t.type] || 'muted'}>{t.type}</Badge> },
    { key: 'value', header: 'Lexeme', cell: (t) => <span className="font-mono text-sm">{t.value}</span> },
    { key: 'line', header: 'Line', className: 'tabular-nums', cell: (t) => t.line },
    { key: 'column', header: 'Column', className: 'tabular-nums', cell: (t) => t.column },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        The lexer read the source character by character and produced {run.tokens.length} token{run.tokens.length === 1 ? '' : 's'}. Whitespace and comments are skipped.
      </p>
      <ul className="flex flex-wrap gap-2" aria-label="Tokens by type">
        {Object.entries(counts).map(([type, count]) => (
          <li key={type}>
            <Badge variant={VARIANTS[type] || 'muted'}>
              {type} · {count}
            </Badge>
          </li>
        ))}
      </ul>
      <div className="rounded-lg border">
        <DataTable columns={columns} rows={rows} loading={false} getRowKey={(t) => t.index} caption="Tokens" />
      </div>
      {run.tokens.length > MAX_ROWS && <p className="text-xs text-muted-foreground">Showing the first {MAX_ROWS} of {run.tokens.length} tokens.</p>}
    </div>
  );
}
