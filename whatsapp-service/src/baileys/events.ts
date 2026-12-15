import type { Boom } from '@hapi/boom';
import { DisconnectReason, WAMessageStatus, type WASocket } from '@whiskeysockets/baileys';
import { clearAuthFolder, encryptCredentialsSnapshot } from './auth.ts';
import { notifyNextWebhook, updateRuntimeStatus } from './status.ts';

const providerIdToMessageId = new Map<string, string>();

export function trackProviderMessage(providerMessageId: string, internalMessageId: string): void {
  providerIdToMessageId.set(providerMessageId, internalMessageId);
  if (providerIdToMessageId.size > 1000) {
    const oldest = providerIdToMessageId.keys().next().value;
    if (oldest) providerIdToMessageId.delete(oldest);
  }
}

export function bindBaileysEvents(
  sock: WASocket,
  saveCreds: () => Promise<void>,
  onScheduleReconnect: () => void,
  isManualDisconnect: () => boolean,
): void {
  sock.ev.on('creds.update', async () => {
    await saveCreds();
    await encryptCredentialsSnapshot();
  });

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      updateRuntimeStatus({
        connectionStatus: 'Waiting for QR',
        qr,
        lastError: null,
      });
    }

    if (connection === 'connecting') {
      updateRuntimeStatus({ connectionStatus: 'Connecting', lastError: null });
    }

    if (connection === 'open') {
      const rawId = sock.user?.id || '';
      const phone = rawId.split(':')[0]?.split('@')[0] || '';
      updateRuntimeStatus({
        connectionStatus: 'Connected',
        phoneNumber: phone,
        qr: null,
        lastConnectedAt: new Date().toISOString(),
        lastError: null,
      });
    }

    if (connection === 'close') {
      const boomErr = lastDisconnect?.error as Boom | undefined;
      const statusCode = boomErr?.output?.statusCode;
      const loggedOut =
        statusCode === DisconnectReason.loggedOut ||
        statusCode === DisconnectReason.connectionReplaced;

      if (loggedOut) {
        await clearAuthFolder().catch(() => {});
        updateRuntimeStatus({
          connectionStatus: 'Disconnected',
          phoneNumber: '',
          qr: null,
          lastError: 'Session expired or logged out. Click Connect / Generate QR to pair.',
        });
        return;
      }

      if (isManualDisconnect()) {
        updateRuntimeStatus({
          connectionStatus: 'Disconnected',
          qr: null,
          lastError: null,
        });
        return;
      }

      updateRuntimeStatus({
        connectionStatus: 'Reconnecting',
        lastError: boomErr?.message || 'Connection dropped; scheduling reconnect',
      });
      onScheduleReconnect();
    }
  });

  sock.ev.on('messages.update', (updates) => {
    for (const item of updates) {
      const providerId = item.key?.id;
      if (!providerId) continue;
      const internalId = providerIdToMessageId.get(providerId);
      if (!internalId) continue;

      const st = item.update?.status;
      let mapped: 'Submitted' | 'Delivered' | 'Read' | null = null;
      if (st === WAMessageStatus.READ || st === WAMessageStatus.PLAYED) mapped = 'Read';
      else if (st === WAMessageStatus.DELIVERY_ACK) mapped = 'Delivered';
      else if (st === WAMessageStatus.SERVER_ACK) mapped = 'Submitted';

      if (mapped) {
        void notifyNextWebhook({
          event: 'message.status',
          messageId: internalId,
          status: mapped,
          providerMessageId: providerId,
        });
      }
    }
  });
}
