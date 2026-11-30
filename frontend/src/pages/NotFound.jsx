import { Link } from 'react-router-dom';
import { SearchX } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { HOME_PATH } from '@/config/navigation';

export default function NotFound() {
  return (
    <EmptyState
      icon={SearchX}
      title="Page not found"
      description="The page you are looking for does not exist or was moved."
      action={
        <Button asChild>
          <Link to={HOME_PATH}>Back to dashboard</Link>
        </Button>
      }
    />
  );
}
