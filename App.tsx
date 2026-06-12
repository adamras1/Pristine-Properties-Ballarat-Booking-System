import { useState } from 'react';
import type { Page } from './types';
import Layout from './components/Layout';
import DashboardPage from './pages/DashboardPage';
import BookingsPage from './pages/BookingsPage';
import CustomersPage from './pages/CustomersPage';
import ServicesPage from './pages/ServicesPage';
import MessagesPage from './pages/MessagesPage';

export default function App() {
  const [page, setPage] = useState<Page>('dashboard');

  return (
    <Layout page={page} onNavigate={setPage}>
      {page === 'dashboard' && <DashboardPage onNavigate={setPage} />}
      {page === 'bookings' && <BookingsPage />}
      {page === 'customers' && <CustomersPage />}
      {page === 'services' && <ServicesPage />}
      {page === 'messages' && <MessagesPage />}
    </Layout>
  );
}
