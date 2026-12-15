'use client';

import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Phone,
  Power,
  QrCode,
  RefreshCw,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useWorkspace } from '@/lib/store/workspace-store';

export interface WhatsAppStatusData {
  serviceOnline: boolean;
  serviceError?: string | null;
  connectionType: string;
  connectionStatus:
    | 'Connected'
    | 'Disconnected'
    | 'Connecting'
    | 'Waiting for QR'
    | 'Reconnecting'
    | 'Connection Error';
  phoneNumber: string;
  lastConnectedAt: string | null;
  lastMessageSentAt: string | null;
  totalMessagesSent: number;
  failedMessages: number;
  queuedMessages: number;
  serviceUrl: string;
}

export function WhatsAppConnectionPanel({
  onStatusLoaded,
}: {
  onStatusLoaded?: (data: WhatsAppStatusData) => void;
}) {
  const { pushToast } = useWorkspace();
  const [statusData, setStatusData] = useState<WhatsAppStatusData | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const fetchStatusAndQr = useCallback(async () => {
    try {
      const res = await fetch('/api/whatsapp/status', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as WhatsAppStatusData;
      setStatusData(data);
      onStatusLoaded?.(data);

      if (data.serviceOnline && (data.connectionStatus === 'Waiting for QR' || data.connectionStatus === 'Connecting')) {
        const qrRes = await fetch('/api/whatsapp/qr', { cache: 'no-store' });
        if (qrRes.ok) {
          const qrJson = await qrRes.json();
          setQrDataUrl(qrJson.qrDataUrl || null);
        }
      } else {
        setQrDataUrl(null);
      }
    } catch {
      // Keep last known status
    }
  }, [onStatusLoaded]);

  useEffect(() => {
    void fetchStatusAndQr();
    const timer = setInterval(() => {
      void fetchStatusAndQr();
    }, 5000);
    return () => clearInterval(timer);
  }, [fetchStatusAndQr]);

  // Socket.IO live listener when whatsapp-service is running
  useEffect(() => {
    if (!statusData?.serviceOnline || !statusData.serviceUrl) return;
    const socket = io(statusData.serviceUrl, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 3,
    });
    socket.on('whatsapp:status', () => {
      void fetchStatusAndQr();
    });
    return () => {
      socket.disconnect();
    };
  }, [statusData?.serviceOnline, statusData?.serviceUrl, fetchStatusAndQr]);

  async function triggerConnectionAction(action: 'connect' | 'reconnect' | 'disconnect') {
    setBusyAction(action);
    try {
      const res = await fetch(`/api/whatsapp/${action}`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Failed to ${action}`);
      }
      pushToast({
        variant: action === 'disconnect' ? 'info' : 'success',
        title: `WhatsApp ${action} requested`,
        description: `Current status: ${data.connectionStatus || action}`,
      });
      await fetchStatusAndQr();
    } catch (err) {
      pushToast({
        variant: 'error',
        title: `WhatsApp ${action} failed`,
        description: err instanceof Error ? err.message : 'Service unreachable',
      });
    } finally {
      setBusyAction(null);
    }
  }

  const conn = statusData?.connectionStatus || 'Disconnected';
  const isConnected = conn === 'Connected';
  const isErrorOrDropped = conn === 'Connection Error' || conn === 'Disconnected';

  return (
    <div className="space-y-6">
      {/* Administrator Disconnect / Offline Notice */}
      {statusData && isErrorOrDropped && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-sm">
          <div className="flex items-center gap-2.5 text-warning font-semibold">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              {statusData.serviceOnline
                ? 'WhatsApp session is disconnected. Messages will stay safely queued until reconnected.'
                : statusData.serviceError
                  ? `WhatsApp service error: ${statusData.serviceError}`
                  : 'Separate WhatsApp Node.js service is offline (start whatsapp-service on port 4001 to pair via QR).'}
            </span>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={() => void triggerConnectionAction('connect')}
            className="rounded-xl bg-primary px-3.5 py-1.5 text-xs font-bold text-white hover:bg-secondary disabled:opacity-50"
          >
            Pair / Connect
          </button>
        </div>
      )}

      {/* Status Metrics Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase">Connection Status</span>
            {isConnected ? (
              <Wifi className="h-4 w-4 text-success" />
            ) : (
              <WifiOff className="h-4 w-4 text-muted" />
            )}
          </div>
          <div className="mt-2 text-lg font-bold text-text">{conn}</div>
          <div className="mt-1 text-xs text-muted">
            Type: <span className="font-semibold text-primary">{statusData?.connectionType || 'Baileys'}</span>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase">Connected Phone</span>
            <Phone className="h-4 w-4 text-primary" />
          </div>
          <div className="mt-2 text-lg font-bold text-text">
            {statusData?.phoneNumber ? `+${statusData.phoneNumber}` : 'Not Paired'}
          </div>
          <div className="mt-1 text-xs text-muted">
            Last connected:{' '}
            {statusData?.lastConnectedAt
              ? new Date(statusData.lastConnectedAt).toLocaleString('en-PK')
              : 'Never'}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase">Messages Sent</span>
            <CheckCircle2 className="h-4 w-4 text-success" />
          </div>
          <div className="mt-2 text-2xl font-bold text-text">
            {statusData?.totalMessagesSent ?? 0}
          </div>
          <div className="mt-1 text-xs text-muted">
            Last sent:{' '}
            {statusData?.lastMessageSentAt
              ? new Date(statusData.lastMessageSentAt).toLocaleString('en-PK')
              : 'None yet'}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-muted uppercase">Failed / Queued</span>
            <AlertTriangle className="h-4 w-4 text-warning" />
          </div>
          <div className="mt-2 text-2xl font-bold text-text">
            {statusData?.failedMessages ?? 0}{' '}
            <span className="text-sm font-medium text-muted">/ {statusData?.queuedMessages ?? 0} queued</span>
          </div>
          <div className="mt-1 text-xs text-muted">Auto-retries with backoff</div>
        </div>
      </div>

      {/* QR Pairing & Connection Controls */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col justify-between rounded-2xl border border-border bg-card p-6 shadow-xs lg:col-span-2">
          <div>
            <h2 className="text-lg font-bold text-text">Baileys Session Controls</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              SmartPrint Pro runs <code className="font-mono text-text">@whiskeysockets/baileys</code> inside the isolated Express service with AES-256-GCM encrypted session credential backups and automatic reconnect.
            </p>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void triggerConnectionAction('connect')}
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-secondary disabled:opacity-50"
            >
              {busyAction === 'connect' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              Connect / Generate QR
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void triggerConnectionAction('reconnect')}
              className="inline-flex items-center gap-2 rounded-xl border border-border bg-canvas px-4 py-2.5 text-xs font-bold text-text transition-colors hover:border-primary disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${busyAction === 'reconnect' ? 'animate-spin' : ''}`} />
              Reconnect
            </button>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void triggerConnectionAction('disconnect')}
              className="inline-flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/5 px-4 py-2.5 text-xs font-bold text-danger transition-colors hover:bg-danger hover:text-white disabled:opacity-50"
            >
              <Power className="h-4 w-4" />
              Disconnect
            </button>
          </div>
        </div>

        {/* QR Code Pairing Box */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-6 text-center shadow-xs">
          {qrDataUrl ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={qrDataUrl}
                alt="WhatsApp Pairing QR Code"
                className="h-48 w-48 rounded-xl border border-border bg-white p-2"
              />
              <p className="mt-3 text-xs font-semibold text-text">
                Scan with WhatsApp Linked Devices
              </p>
            </>
          ) : isConnected ? (
            <div className="space-y-2">
              <CheckCircle2 className="mx-auto h-10 w-10 text-success" />
              <p className="text-sm font-bold text-text">Device Paired</p>
              <p className="text-xs text-muted">
                Connected as +{statusData?.phoneNumber || 'WhatsApp Business'}
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <QrCode className="mx-auto h-10 w-10 text-muted/60" />
              <p className="text-sm font-semibold text-text">No Active QR Code</p>
              <p className="text-xs text-muted">
                Click &quot;Connect / Generate QR&quot; while whatsapp-service is running to display the pairing QR.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
