import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

const TONES = {
  default: 'bg-accent text-teal-text',
  deposit: 'bg-success/10 text-success',
  withdrawal: 'bg-primary/10 text-primary',
  warning: 'bg-warning/10 text-warning',
  info: 'bg-secondary/10 text-secondary',
};

export function StatCard({ label, value, hint, icon: Icon, loading, tone = 'default' }) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-8 w-32" />
          ) : (
            <p className="mt-1 break-words text-2xl font-semibold tabular-nums text-foreground" title={String(value)}>
              {value}
            </p>
          )}
          {hint && !loading && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {Icon && (
          <span className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', TONES[tone])}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        )}
      </div>
    </Card>
  );
}
