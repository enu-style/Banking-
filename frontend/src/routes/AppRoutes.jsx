import { Suspense, lazy } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { HOME_PATH, NAV_ITEMS } from '@/config/navigation';
import { ErrorBoundary } from '@/components/common/ErrorBoundary';
import { PageLoader } from '@/components/common/PageLoader';
import AppLayout from '@/layouts/AppLayout';
import ComingSoon from '@/pages/ComingSoon';
import Login from '@/pages/Login';
import NotFound from '@/pages/NotFound';
import ProtectedRoute from '@/routes/ProtectedRoute';
import PublicOnlyRoute from '@/routes/PublicOnlyRoute';
import RoleRoute from '@/routes/RoleRoute';

// The page for each path. Each page is downloaded only when it is opened, so the sign-in page
// and the dashboards load fast, and the code editor (large) is only fetched on the compiler page.
const PAGES = {
  '/dashboard': lazy(() => import('@/pages/Dashboard')),
  '/customers': lazy(() => import('@/pages/customers/CustomersPage')),
  '/accounts': lazy(() => import('@/pages/accounts/AccountsPage')),
  '/deposit': lazy(() => import('@/pages/Deposit')),
  '/withdraw': lazy(() => import('@/pages/Withdraw')),
  '/transactions': lazy(() => import('@/pages/Transactions')),
  '/compiler': lazy(() => import('@/pages/Compiler')),
  '/users': lazy(() => import('@/pages/Users')),
  '/audit-logs': lazy(() => import('@/pages/AuditLogs')),
};

export default function AppRoutes() {
  const { pathname } = useLocation();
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
                  <ErrorBoundary resetKey={pathname}>
                    <Suspense fallback={<PageLoader />}>
                      <Page />
                    </Suspense>
                  </ErrorBoundary>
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
