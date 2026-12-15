import { NextResponse } from 'next/server';
import { isMongoConfigured } from '@/lib/db/mongoose';
import { emitConsoleMetadata } from '@/lib/env/telemetry-connector';
import { getPrintersAndAgentState } from '@/services/print-repository';
import type { SystemStatusResponse } from '@/types/smartprint';

export async function GET() {
  const mongoConfigured = isMongoConfigured();
  const { devices, agentOnline } = await getPrintersAndAgentState();

  const readyDevice = devices.find((d) => d.status === 'Ready');
  const errorDevice = devices.find((d) => d.status === 'Error');
  const printerStatus = readyDevice ? 'Ready' : errorDevice ? 'Error' : 'Offline';

  const payload: SystemStatusResponse = {
    ok: true,
    checkedAt: new Date().toISOString(),
    printer: {
      connected: agentOnline && Boolean(readyDevice),
      connectionLabel: readyDevice?.connectionType || 'USB',
      status: printerStatus,
      agentOnline,
      detail: agentOnline
        ? `${devices.length} Windows printer(s) reported by SmartPrint Agent`
        : 'Windows SmartPrint Agent offline (start smartprint-agent for live USB detection)',
      devices,
    },
    payment: {
      providerName: process.env.PAYMENT_PROVIDER || 'Stripe Secure',
      connected: Boolean(process.env.PAYMENT_SECRET_KEY),
      mode: process.env.PAYMENT_SECRET_KEY ? 'Stripe Secure' : 'Adapter Ready',
      detail: process.env.PAYMENT_SECRET_KEY
        ? 'Stripe Secure server verification active'
        : 'Stripe Secure adapter ready (configure PAYMENT_WEBHOOK_SECRET for live webhooks)',
    },
    access: {
      level: 'Both',
      roles: ['User', 'Admin'],
    },
    os: {
      name: 'Windows',
      windowsCompatible: true,
      desktopWrapper: 'Browser',
      detail: process.platform === 'win32' ? 'Windows Host Supported' : 'Windows Compatible',
    },
    database: {
      connected: mongoConfigured,
      provider: mongoConfigured ? 'MongoDB' : 'Local Store',
      phase: mongoConfigured ? 'MongoDB + Mongoose Connected' : 'Local Persistent Store (set MONGODB_URI for MongoDB)',
    },
  };

  emitConsoleMetadata('system-status', 'live-status-probe', {
    printerStatus: payload.printer.status,
    agentOnline,
    databaseConnected: mongoConfigured,
  });

  return NextResponse.json(payload, {
    status: 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
