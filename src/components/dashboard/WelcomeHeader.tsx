'use client';

import { Activity, Shield, Usb } from 'lucide-react';
import type { SystemStatusResponse } from '@/types/smartprint';

export function WelcomeHeader({ status }: { status: SystemStatusResponse | null }) {
  const printerReady = Boolean(status?.printer?.connected);
  const printerText = status
    ? printerReady
      ? 'Printer Connected (USB)'
      : `Printer ${status.printer.status} (USB)`
    : 'Checking USB Printer...';

  return (
    <section className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">
          Welcome to SmartPrint Pro!
        </h1>
        <p className="mt-1 text-sm text-muted sm:text-base">
          Your all-in-one printing solution
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            printerReady
              ? 'border-success/30 bg-success/10 text-success'
              : 'border-border bg-card text-muted'
          }`}
          title={status?.printer?.detail}
        >
          <Usb className="h-3.5 w-3.5" />
          {printerText}
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-text">
          <Shield className="h-3.5 w-3.5 text-primary" />
          Access: {status ? `${status.access.level} (${status.access.roles.join(' & ')})` : 'Both (User & Admin)'}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
            status?.ok
              ? 'border-success/30 bg-card text-success'
              : 'border-border bg-card text-muted'
          }`}
        >
          <Activity className="h-3.5 w-3.5" />
          {status?.ok ? 'System Online' : 'Connecting...'}
        </span>
      </div>
    </section>
  );
}
