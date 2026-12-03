import { useState } from 'react';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { CodeBlock, PanelEmpty, Unavailable } from '@/components/compiler/shared';

const GRAMMAR = `<program>            -> <statement_list>
<statement_list>     -> <statement> <statement_list> | <statement>
<statement>          -> <account_statement> | <deposit_statement>
                      | <withdraw_statement> | <balance_statement>
<account_statement>  -> account  IDENTIFIER = NUMBER ;
<deposit_statement>  -> deposit  IDENTIFIER , NUMBER ;
<withdraw_statement> -> withdraw IDENTIFIER , NUMBER ;
<balance_statement>  -> balance  IDENTIFIER ;`;

// Phase 2: the parser's output, as a parse tree (follows the grammar) or as the AST (compact form).
export function ParseTreePanel({ run }) {
  const [view, setView] = useState('tree');

  if (!run) return <Unavailable run={null} what="parse tree" />;
  if (!run.parseTreeText) {
    return run.success || run.failedPhase === 'syntax' || !run.failedPhase ? (
      <PanelEmpty title="No parse tree" description="The parser could not build a tree. See the Errors tab." />
    ) : (
      <Unavailable run={run} what="parse tree" />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">The parser checked the tokens against the grammar below.</p>
        <SegmentedControl
          label="Tree view"
          value={view}
          onChange={setView}
          options={[
            { value: 'tree', label: 'Parse tree' },
            { value: 'ast', label: 'AST (JSON)' },
          ]}
        />
      </div>
      {view === 'tree' ? (
        <CodeBlock text={run.parseTreeText} numbered={false} label="Parse tree" />
      ) : (
        <CodeBlock text={JSON.stringify(run.ast, null, 2)} numbered={false} label="Abstract syntax tree" />
      )}
      <details className="rounded-lg border bg-card">
        <summary className="cursor-pointer px-4 py-2.5 text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Show the grammar (context-free grammar)</summary>
        <div className="border-t p-3">
          <CodeBlock text={GRAMMAR} numbered={false} label="BankLang grammar" />
        </div>
      </details>
    </div>
  );
}
