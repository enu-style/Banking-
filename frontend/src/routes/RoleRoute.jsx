import Forbidden from '@/pages/Forbidden';
import { useAuth } from '@/hooks/useAuth';

// Only the listed roles see the page. Everyone else gets the "no access" page.
export default function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  return roles.includes(user.role) ? children : <Forbidden />;
}
