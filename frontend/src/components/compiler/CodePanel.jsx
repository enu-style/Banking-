import { Alert } from '@/components/ui/alert';
import { CodeBlock, PanelEmpty, Unavailable } from '@/components/compiler/shared';

// Phase 4 (three-address code) and phase 6 (target code): numbered generated code with a short explanation.
export function CodePanel({ run, text, what, label, intro, note }) {
  if (!run || (!run.success && !text)) return <Unavailable run={run} what={what} />;
  if (!text) return <PanelEmpty title={`No ${what}`} description="Nothing was generated for this program." />;

  return (
    <div className="space-y-4">
      {intro && <p className="text-sm text-muted-foreground">{intro}</p>}
      <CodeBlock text={text} label={label} />
      {note && <Alert variant="info">{note}</Alert>}
    </div>
  );
}
