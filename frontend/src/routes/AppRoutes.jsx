import { Navigate, Route, Routes } from 'react-router-dom';
import { HOME_PATH, NAV_ITEMS } from '@/config/navigation';
import AppLayout from '@/layouts/AppLayout';
import AccountsPage from '@/pages/accounts/AccountsPage';
import AuditLogs from '@/pages/AuditLogs';
import ComingSoon from '@/pages/ComingSoon';
import CustomersPage from '@/pages/customers/CustomersPage';
import Dashboard from '@/pages/Dashboard';
import Deposit from '@/pages/Deposit';
import Login from '@/pages/Login';
import NotFound from '@/pages/NotFound';
import Transactions from '@/pages/Transactions';
import Users from '@/pages/Users';
import Withdraw from '@/pages/Withdraw';
import ProtectedRoute from '@/routes/ProtectedRoute';
import PublicOnlyRoute from '@/routes/PublicOnlyRoute';
import RoleRoute from '@/routes/RoleRoute';

// The page for each path. Paths not listed here show the "coming soon" page
// (only the BankLang compiler, which phase 9 adds).
const PAGES = {
  '/dashboard': Dashboard,
  '/customers': CustomersPage,
  '/accounts': AccountsPage,
  '/deposit': Deposit,
  '/withdraw': Withdraw,
  '/transactions': Transactions,
  '/users': Users,
  '/audit-logs': AuditLogs,
};

export default function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <PublicOnlyRoute>
            <Login />
          </PublicOnlyRoute>
        }
      />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to={HOME_PATH} replace />} />

        {/* One route per navigation item, guarded by the roles in config/navigation.js */}
        {NAV_ITEMS.map((item) => {
          const Page = PAGES[item.to] || ComingSoon;
          return (
            <Route
              key={item.to}
              path={`${item.to}/*`}
              element={
                <RoleRoute roles={item.roles}>
                  <Page />
                </RoleRoute>
              }
            />
          );
        })}

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
