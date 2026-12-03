import { Code2 } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { phaseLabel } from '@/utils/compiler';
import { cn } from '@/lib/utils';

export function PanelEmpty({ title, description, icon = Code2 }) {
  return <EmptyState icon={icon} title={title} description={description} className="border-0 py-10" />;
}

// "Nothing here yet" or "compilation stopped before this phase"
export function Unavailable({ run, what }) {
  if (!run) return <PanelEmpty title="Nothing compiled yet" description={`Compile a program to see the ${what}.`} />;
  return (
    <PanelEmpty
      title={`No ${what}`}
      description={`Compilation stopped in the ${phaseLabel(run.failedPhase).toLowerCase()} phase, so this step was not reached. Fix the errors and compile again.`}
    />
  );
}

// Source or generated code, with line numbers, scrolling sideways if a line is long.
export function CodeBlock({ text, numbered = true, label, className }) {
  const lines = String(text ?? '').split('\n');
  return (
    <div role="region" aria-label={label} tabIndex={0} className={cn('overflow-x-auto rounded-lg border bg-muted/40 py-3 font-mono text-[13px] leading-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}>
      <ol className="min-w-max">
        {lines.map((line, index) => (
          <li key={index} className="flex gap-4 px-4 hover:bg-muted/70">
            {numbered && (
              <span aria-hidden="true" className="w-6 shrink-0 select-none text-right tabular-nums text-muted-foreground">
                {index + 1}
              </span>
            )}
            <span className="whitespace-pre">{line || ' '}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
