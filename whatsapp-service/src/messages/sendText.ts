import { config } from '../config/env.ts';
import { getActiveSocket } from '../baileys/connection.ts';
import { trackProviderMessage } from '../baileys/events.ts';
import { getRuntimeStatus } from '../baileys/status.ts';

export function formatJid(phoneNumber: string): string {
  const digits = phoneNumber.replace(/[^0-9]/g, '');
  return `${digits}@s.whatsapp.net`;
}

export async function sendWhatsAppText(params: {
  messageId: string;
  phoneNumber: string;
  messageText: string;
}): Promise<{ providerMessageId: string }> {
  if (config.mockMode) {
    return { providerMessageId: `mock-text-${params.messageId}` };
  }

  const sock = getActiveSocket();
  const status = getRuntimeStatus();
  if (!sock || status.connectionStatus !== 'Connected') {
    throw new Error('WhatsApp socket is not connected');
  }

  const jid = formatJid(params.phoneNumber);
  const sent = await sock.sendMessage(jid, { text: params.messageText });
  const providerMessageId = sent?.key?.id || `wa-${Date.now()}`;
  trackProviderMessage(providerMessageId, params.messageId);
  return { providerMessageId };
}
