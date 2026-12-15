import { config } from '../config/env.ts';
import { getActiveSocket } from '../baileys/connection.ts';
import { trackProviderMessage } from '../baileys/events.ts';
import { getRuntimeStatus } from '../baileys/status.ts';
import { formatJid } from './sendText.ts';

export async function sendWhatsAppInvoicePdf(params: {
  messageId: string;
  phoneNumber: string;
  messageText: string;
  attachmentName: string;
  pdfBase64: string;
}): Promise<{ providerMessageId: string }> {
  if (config.mockMode) {
    return { providerMessageId: `mock-pdf-${params.messageId}` };
  }

  const sock = getActiveSocket();
  const status = getRuntimeStatus();
  if (!sock || status.connectionStatus !== 'Connected') {
    throw new Error('WhatsApp socket is not connected');
  }

  const jid = formatJid(params.phoneNumber);
  const pdfBuffer = Buffer.from(params.pdfBase64, 'base64');

  const sent = await sock.sendMessage(jid, {
    document: pdfBuffer,
    mimetype: 'application/pdf',
    fileName: params.attachmentName,
    caption: params.messageText,
  });

  const providerMessageId = sent?.key?.id || `wa-doc-${Date.now()}`;
  trackProviderMessage(providerMessageId, params.messageId);
  return { providerMessageId };
}
