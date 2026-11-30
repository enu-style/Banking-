import { useCallback, useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import api from '@/services/api';

// Shows whether the page can reach the backend (GET /api/health).
export function ApiStatus() {
  const [status, setStatus] = useState('checking');

  const check = useCallback(async () => {
    setStatus('checking');
    try {
      const { data } = await api.get('/health');
      setStatus(data.database === 'connected' ? 'ok' : 'down');
    } catch {
      setStatus('down');
    }
  }, []);

  useEffect(() => {
    check();
  }, [check]);

  if (status === 'checking') {
    return (
      <Badge variant="muted">
        <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
        Checking server…
      </Badge>
    );
  }
  if (status === 'ok') {
    return (
      <Badge variant="success">
        <span className="h-1.5 w-1.5 rounded-full bg-success" aria-hidden="true" />
        Server connected
      </Badge>
    );
  }
  return (
    <div className="flex items-center gap-2">
      <Badge variant="destructive">
        <span className="h-1.5 w-1.5 rounded-full bg-destructive" aria-hidden="true" />
        Server unreachable
      </Badge>
      <Button size="sm" variant="outline" onClick={check}>
        Retry
      </Button>
    </div>
  );
}
