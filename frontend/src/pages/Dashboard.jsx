import { useAuth } from '@/hooks/useAuth';
import AdminDashboard from '@/pages/dashboard/AdminDashboard';
import CustomerDashboard from '@/pages/dashboard/CustomerDashboard';
import TellerDashboard from '@/pages/dashboard/TellerDashboard';

// Each role gets its own dashboard. The data is limited by the server as well.
export default function Dashboard() {
  const { user } = useAuth();
  if (user.role === 'ADMIN') return <AdminDashboard />;
  if (user.role === 'TELLER') return <TellerDashboard />;
  return <CustomerDashboard />;
}
