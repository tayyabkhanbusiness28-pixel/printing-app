import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrService } from '@/lib/auth/session';
import {
  createWhatsAppMessageRecord,
  getCustomerById,
  getWhatsAppSettings,
  updateWhatsAppMessageStatus,
} from '@/services/whatsapp-repository';
import { callWhatsAppService, normalizeWhatsAppPhone } from '@/services/whatsapp.service';

const SendTextSchema = z.object({
  customerId: z.string().min(2),
  phoneNumber: z.string().min(10).max(24).optional(),
  messageText: z.string().trim().min(1).max(2000),
  messageType: z.enum(['text', 'test']).default('text'),
});

export async function POST(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = SendTextSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid message payload' },
        { status: 400 },
      );
    }

    const settings = await getWhatsAppSettings();
    if (!settings.enabled || !settings.manualSendEnabled) {
      return NextResponse.json(
        { ok: false, error: 'Manual WhatsApp messaging is disabled in Admin Settings.' },
        { status: 403 },
      );
    }

    const customer = await getCustomerById(parsed.data.customerId);
    if (!customer) {
      return NextResponse.json({ ok: false, error: 'Customer not found' }, { status: 404 });
    }
    if (settings.requireCustomerConsent && (!customer.whatsappConsent || customer.revokedAt)) {
      return NextResponse.json(
        { ok: false, error: 'Customer has not granted WhatsApp messaging consent.' },
        { status: 403 },
      );
    }

    const phone = normalizeWhatsAppPhone(parsed.data.phoneNumber || customer.phoneNumber);
    if (!phone || phone.length < 10) {
      return NextResponse.json({ ok: false, error: 'Customer phone number invalid' }, { status: 400 });
    }

    const messageId = `WA-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const record = await createWhatsAppMessageRecord({
      id: messageId,
      messageId,
      customerId: customer.customerId,
      customerName: customer.name,
      invoiceId: '',
      invoiceNumber: 'DIRECT',
      paymentId: '',
      orderId: '',
      phoneNumber: phone,
      messageText: parsed.data.messageText,
      attachmentPath: '',
      attachmentName: '',
      messageType: parsed.data.messageType,
      status: 'Queued',
      providerMessageId: '',
      errorMessage: '',
      attempts: 0,
      idempotencyKey: messageId,
      sentAt: null,
      createdAt: new Date().toISOString(),
    });

    if (process.env.WHATSAPP_MOCK_MODE === 'true') {
      const updated = await updateWhatsAppMessageStatus(messageId, {
        status: 'Submitted',
        providerMessageId: `mock-${messageId}`,
        attempts: 1,
        sentAt: new Date().toISOString(),
      });
      return NextResponse.json({ ok: true, message: updated });
    }

    const svc = await callWhatsAppService('/api/whatsapp/send-text', {
      method: 'POST',
      body: { messageId, phoneNumber: phone, messageText: parsed.data.messageText },
    });

    const status = svc.ok && svc.data.ok ? 'Submitted' : svc.status === 503 || svc.data.queued ? 'Queued' : 'Failed';
    const updated = await updateWhatsAppMessageStatus(messageId, {
      status,
      providerMessageId: String(svc.data.providerMessageId || ''),
      errorMessage: svc.ok ? '' : String(svc.data.error || 'WhatsApp service offline'),
      attempts: status === 'Queued' ? 0 : 1,
      sentAt: status === 'Submitted' ? new Date().toISOString() : null,
    });

    return NextResponse.json({ ok: status !== 'Failed', message: updated || record });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to send WhatsApp message' }, { status: 500 });
  }
}
