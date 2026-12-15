import makeWASocket, {
  Browsers,
  fetchLatestBaileysVersion,
  type WASocket,
} from '@whiskeysockets/baileys';
import pino from 'pino';
import { config } from '../config/env.ts';
import { clearAuthFolder, hasPersistedSession, loadBaileysAuthState } from './auth.ts';
import { bindBaileysEvents } from './events.ts';
import { updateRuntimeStatus } from './status.ts';

let activeSocket: WASocket | null = null;
let manualDisconnectFlag = false;
let reconnectTimer: NodeJS.Timeout | null = null;
let reconnectAttempt = 0;

export function getActiveSocket(): WASocket | null {
  return activeSocket;
}

export async function startWhatsAppConnection(): Promise<void> {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }
  manualDisconnectFlag = false;

  if (config.mockMode) {
    updateRuntimeStatus({
      connectionStatus: 'Connected',
      phoneNumber: '923000000000',
      qr: null,
      lastConnectedAt: new Date().toISOString(),
      lastError: null,
    });
    return;
  }

  try {
    updateRuntimeStatus({ connectionStatus: 'Connecting', lastError: null });
    const { state, saveCreds } = await loadBaileysAuthState();
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: state,
      logger: pino({ level: 'silent' }),
      browser: Browsers.windows('SmartPrint Pro'),
      printQRInTerminal: false,
      markOnlineOnConnect: false,
    });

    activeSocket = sock;
    reconnectAttempt = 0;

    bindBaileysEvents(
      sock,
      saveCreds,
      () => {
        reconnectAttempt += 1;
        const delayMs = Math.min(30_000, 1500 * Math.pow(2, reconnectAttempt - 1));
        reconnectTimer = setTimeout(() => {
          void startWhatsAppConnection();
        }, delayMs);
      },
      () => manualDisconnectFlag,
    );
  } catch (err) {
    updateRuntimeStatus({
      connectionStatus: 'Connection Error',
      lastError: err instanceof Error ? err.message : 'Failed to initialize Baileys socket',
    });
  }
}

export async function disconnectWhatsApp(logoutSession = false): Promise<void> {
  manualDisconnectFlag = true;
  if (reconnectTimer) {
    clearTimeout(reconnectTimer);
    reconnectTimer = null;
  }

  if (activeSocket) {
    try {
      if (logoutSession) {
        await activeSocket.logout();
        await clearAuthFolder();
      } else {
        activeSocket.end(undefined);
      }
    } catch {
      // Socket already closed
    }
    activeSocket = null;
  }

  updateRuntimeStatus({
    connectionStatus: 'Disconnected',
    qr: null,
    ...(logoutSession ? { phoneNumber: '' } : {}),
  });
}

export async function reconnectWhatsApp(): Promise<void> {
  await disconnectWhatsApp(false);
  await startWhatsAppConnection();
}

export async function restoreSessionOnBoot(): Promise<void> {
  if (config.mockMode || (await hasPersistedSession())) {
    await startWhatsAppConnection();
  }
}
