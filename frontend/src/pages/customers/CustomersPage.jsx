import { Route, Routes } from 'react-router-dom';
import NotFound from '@/pages/NotFound';
import CustomerDetail from './CustomerDetail';
import CustomerList from './CustomerList';

export default function CustomersPage() {
  return (
    <Routes>
      <Route index element={<CustomerList />} />
      <Route path=":id" element={<CustomerDetail />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}
