import type { Server as SocketIOServer } from 'socket.io';
import { config } from '../config/env.ts';

export type ConnectionStateLabel =
  | 'Connected'
  | 'Disconnected'
  | 'Connecting'
  | 'Waiting for QR'
  | 'Reconnecting'
  | 'Connection Error';

export interface WhatsAppRuntimeStatus {
  connectionStatus: ConnectionStateLabel;
  phoneNumber: string;
  qr: string | null;
  lastConnectedAt: string | null;
  lastError: string | null;
}

const state: WhatsAppRuntimeStatus = {
  connectionStatus: 'Disconnected',
  phoneNumber: '',
  qr: null,
  lastConnectedAt: null,
  lastError: null,
};

let ioRef: SocketIOServer | null = null;

export function attachSocketServer(io: SocketIOServer): void {
  ioRef = io;
}

export function getRuntimeStatus(): WhatsAppRuntimeStatus {
  return { ...state };
}

export async function notifyNextWebhook(payload: Record<string, unknown>): Promise<void> {
  if (!config.nextAppUrl || !config.apiKey) return;
  try {
    await fetch(`${config.nextAppUrl}/api/whatsapp/webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-service-api-key': config.apiKey,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Next.js app might be restarting; non-fatal for service loop
  }
}

export function updateRuntimeStatus(patch: Partial<WhatsAppRuntimeStatus>): void {
  Object.assign(state, patch);
  if (ioRef) {
    // Emit public-safe connection state only (never broadcast raw QR or credentials over unauthenticated sockets)
    ioRef.emit('whatsapp:status', {
      connectionStatus: state.connectionStatus,
      phoneNumber: state.phoneNumber,
      lastConnectedAt: state.lastConnectedAt,
    });
  }
  void notifyNextWebhook({
    event: 'connection.update',
    connectionStatus: state.connectionStatus,
    phoneNumber: state.phoneNumber,
  });
}
