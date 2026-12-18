// Fixture-only (?screen=import): the real ImportMembersDialog opened on its upload step, inside the real AdminLayout.
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../src/contexts/AuthContext';
import { AdminLayout } from '../src/components/layout/AdminLayout';
import { ImportMembersDialog } from '../src/components/admin/ImportMembersDialog';

const qc = new QueryClient();
export function ImportScreen() {
  return (
    <QueryClientProvider client={qc}><BrowserRouter><AuthProvider>
      <AdminLayout>
        <div />
        <ImportMembersDialog open onOpenChange={() => {}} />
      </AdminLayout>
    </AuthProvider></BrowserRouter></QueryClientProvider>
  );
}
