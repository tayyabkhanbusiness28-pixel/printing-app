'use client';

import dynamic from 'next/dynamic';
import { MessageSquare } from 'lucide-react';
import { Suspense, useState } from 'react';
import { AdminAuthGate } from '@/components/ui/AdminAuthGate';
import { WhatsAppConnectionPanel } from '@/components/whatsapp/WhatsAppConnectionPanel';

const WhatsAppMessageTable = dynamic(
  () => import('@/components/whatsapp/WhatsAppMessageTable').then((m) => m.WhatsAppMessageTable),
  {
    loading: () => (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
        Loading WhatsApp message history...
      </div>
    ),
  },
);

const WhatsAppSettingsForm = dynamic(
  () => import('@/components/whatsapp/WhatsAppSettingsForm').then((m) => m.WhatsAppSettingsForm),
  {
    loading: () => (
      <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted">
        Loading WhatsApp settings...
      </div>
    ),
  },
);

export default function WhatsAppPage() {
  const [tab, setTab] = useState<'connection' | 'messages' | 'settings'>('connection');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">
            WhatsApp Billing &amp; Baileys Hub
          </h1>
          <p className="mt-1 text-sm text-muted">
            Pair WhatsApp via QR, monitor live Baileys status, configure automation, and inspect invoice message logs.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-primary">
          <MessageSquare className="h-3.5 w-3.5" />
          @whiskeysockets/baileys
        </span>
      </div>

      <AdminAuthGate title="WhatsApp Billing Control">
        {() => (
          <div className="space-y-6">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'connection', label: 'Connection & QR Pairing' },
                { id: 'messages', label: 'Message History' },
                { id: 'settings', label: 'Admin Settings' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id as typeof tab)}
                  className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                    tab === t.id
                      ? 'border-primary bg-primary text-white'
                      : 'border-border bg-card text-muted hover:text-text'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {tab === 'connection' && <WhatsAppConnectionPanel />}
            {tab === 'messages' && (
              <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
                <WhatsAppMessageTable />
              </Suspense>
            )}
            {tab === 'settings' && (
              <Suspense fallback={<div className="text-sm text-muted">Loading...</div>}>
                <WhatsAppSettingsForm />
              </Suspense>
            )}
          </div>
        )}
      </AdminAuthGate>
    </div>
  );
}
