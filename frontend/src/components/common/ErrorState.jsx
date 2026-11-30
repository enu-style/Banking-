import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { getErrorMessage } from '@/utils/errors';

export function ErrorState({ error, onRetry, title = 'Could not load this data' }) {
  return (
    <Alert variant="destructive" title={title}>
      <div className="flex flex-wrap items-center gap-3">
        <span>{getErrorMessage(error)}</span>
        {onRetry && (
          <Button size="sm" variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    </Alert>
  );
}
