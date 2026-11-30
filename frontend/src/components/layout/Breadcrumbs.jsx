import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { HOME_PATH, titleForPath } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';

export function Breadcrumbs() {
  const { pathname } = useLocation();
  const { user } = useAuth();

  if (pathname === HOME_PATH) return null;
  const title = titleForPath(pathname, user.role);
  if (!title) return null;

  const section = `/${pathname.split('/')[1]}`;
  const isDetail = pathname !== section;

  return (
    <nav aria-label="Breadcrumb" className="mb-4">
      <ol className="flex items-center gap-1.5 text-sm text-muted-foreground">
        <li>
          <Link to={HOME_PATH} className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Dashboard
          </Link>
        </li>
        <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        <li>
          {isDetail ? (
            <Link to={section} className="rounded hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              {title}
            </Link>
          ) : (
            <span aria-current="page" className="font-medium text-foreground">
              {title}
            </span>
          )}
        </li>
        {isDetail && (
          <>
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            <li>
              <span aria-current="page" className="font-medium text-foreground">
                Details
              </span>
            </li>
          </>
        )}
      </ol>
    </nav>
  );
}
