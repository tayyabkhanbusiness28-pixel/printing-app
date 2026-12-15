'use client';

import { AdminAuthGate } from '@/components/ui/AdminAuthGate';
import { InvoicesView } from '@/components/invoices/InvoicesView';

export default function InvoicesPage() {
  return (
    <AdminAuthGate title="Invoices & PDF Billing">
      {() => <InvoicesView />}
    </AdminAuthGate>
  );
}
