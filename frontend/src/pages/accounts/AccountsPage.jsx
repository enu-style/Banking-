import { Route, Routes } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import NotFound from '@/pages/NotFound';
import AccountDetail from './AccountDetail';
import AccountList from './AccountList';
import MyAccounts from './MyAccounts';

// Staff see every account; a customer sees only their own (the server enforces it too).
export default function AccountsPage() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route index element={user.role === 'CUSTOMER' ? <MyAccounts /> : <AccountList />} />
      <Route path=":id" element={<AccountDetail />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
