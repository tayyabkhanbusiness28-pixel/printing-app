import { NextResponse } from 'next/server';
import { z } from 'zod';
import { isServiceAuthorized } from '@/lib/auth/session';
import {
  getWhatsAppMessageById,
  updateInvoiceWhatsappStatus,
  updateWhatsAppMessageStatus,
  updateWhatsAppSettings,
} from '@/services/whatsapp-repository';

const WebhookSchema = z.discriminatedUnion('event', [
  z.object({
    event: z.literal('connection.update'),
    connectionStatus: z.enum([
      'Connected',
      'Disconnected',
      'Connecting',
      'Waiting for QR',
      'Reconnecting',
      'Connection Error',
    ]),
    phoneNumber: z.string().optional(),
  }),
  z.object({
    event: z.literal('message.status'),
    messageId: z.string().min(2),
    status: z.enum(['Pending', 'Queued', 'Sending', 'Submitted', 'Delivered', 'Read', 'Failed']),
    providerMessageId: z.string().optional(),
    errorMessage: z.string().optional(),
    attempts: z.number().int().optional(),
  }),
]);

export async function POST(request: Request) {
  if (!isServiceAuthorized(request)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized service key' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = WebhookSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid webhook payload' }, { status: 400 });
    }

    const data = parsed.data;
    if (data.event === 'connection.update') {
      await updateWhatsAppSettings({
        connectionStatus: data.connectionStatus,
        ...(data.phoneNumber !== undefined ? { phoneNumber: data.phoneNumber } : {}),
        ...(data.connectionStatus === 'Connected' ? { lastConnectedAt: new Date().toISOString() } : {}),
      });
      return NextResponse.json({ ok: true });
    }

    const existing = await getWhatsAppMessageById(data.messageId);
    if (!existing) {
      return NextResponse.json({ ok: false, error: 'Message not found' }, { status: 404 });
    }

    await updateWhatsAppMessageStatus(data.messageId, {
      status: data.status,
      ...(data.providerMessageId ? { providerMessageId: data.providerMessageId } : {}),
      ...(data.errorMessage !== undefined ? { errorMessage: data.errorMessage } : {}),
      ...(data.attempts !== undefined ? { attempts: data.attempts } : {}),
      ...(data.status === 'Submitted' || data.status === 'Delivered' || data.status === 'Read'
        ? { sentAt: existing.sentAt || new Date().toISOString() }
        : {}),
    });

    if (existing.invoiceNumber && existing.invoiceNumber !== 'DIRECT') {
      await updateInvoiceWhatsappStatus(existing.invoiceNumber, data.status);
    }
    if (data.status === 'Submitted') {
      await updateWhatsAppSettings({ lastMessageAt: new Date().toISOString() });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false, error: 'Webhook processing failed' }, { status: 500 });
  }
}
