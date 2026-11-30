import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { EmptyState } from '@/components/common/EmptyState';
import { Button } from '@/components/ui/button';
import { HOME_PATH } from '@/config/navigation';

// Shown when a signed-in user opens a page their role cannot use.
// (The API refuses the same requests too: this only explains it nicely.)
export default function Forbidden() {
  return (
    <EmptyState
      icon={ShieldAlert}
      title="You do not have access to this page"
      description="Your role does not allow this. If you think this is a mistake, contact the administrator."
      action={
        <Button asChild>
          <Link to={HOME_PATH}>Back to dashboard</Link>
        </Button>
      }
    />
  );
}
