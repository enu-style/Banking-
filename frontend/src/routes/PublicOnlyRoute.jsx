import { Navigate, useLocation } from 'react-router-dom';
import { PageLoader } from '@/components/common/PageLoader';
import { HOME_PATH } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';

// The login page: a signed-in user is sent on to the app instead.
export default function PublicOnlyRoute({ children }) {
  const { status } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader label="Checking your session…" />;
  if (status === 'authenticated') {
    const from = location.state?.from;
    return <Navigate to={from ? `${from.pathname}${from.search || ''}` : HOME_PATH} replace />;
  }
  return children;
}
