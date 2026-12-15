import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrService } from '@/lib/auth/session';
import { readInvoicePdfBuffer } from '@/services/invoice.service';
import {
  getWhatsAppMessageById,
  updateInvoiceWhatsappStatus,
  updateWhatsAppMessageStatus,
} from '@/services/whatsapp-repository';
import { callWhatsAppService } from '@/services/whatsapp.service';

const RetrySchema = z.object({
  messageId: z.string().min(3),
});

export async function POST(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = RetrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ ok: false, error: 'Invalid messageId' }, { status: 400 });
    }

    const msg = await getWhatsAppMessageById(parsed.data.messageId);
    if (!msg) {
      return NextResponse.json({ ok: false, error: 'Message not found' }, { status: 404 });
    }

    if (process.env.WHATSAPP_MOCK_MODE === 'true') {
      const updated = await updateWhatsAppMessageStatus(msg.messageId, {
        status: 'Submitted',
        providerMessageId: `mock-retry-${Date.now()}`,
        errorMessage: '',
        attempts: msg.attempts + 1,
        sentAt: new Date().toISOString(),
      });
      if (msg.invoiceNumber && msg.invoiceNumber !== 'DIRECT') {
        await updateInvoiceWhatsappStatus(msg.invoiceNumber, 'Submitted');
      }
      return NextResponse.json({ ok: true, message: updated });
    }

    let svc;
    if (msg.attachmentPath) {
      const pdfBuf = await readInvoicePdfBuffer(msg.attachmentPath);
      svc = await callWhatsAppService('/api/whatsapp/send-invoice', {
        method: 'POST',
        body: {
          messageId: msg.messageId,
          idempotencyKey: `${msg.idempotencyKey}-retry-${msg.attempts + 1}`,
          phoneNumber: msg.phoneNumber,
          messageText: msg.messageText,
          attachmentName: msg.attachmentName,
          pdfBase64: pdfBuf.toString('base64'),
        },
      });
    } else {
      svc = await callWhatsAppService('/api/whatsapp/send-text', {
        method: 'POST',
        body: {
          messageId: msg.messageId,
          phoneNumber: msg.phoneNumber,
          messageText: msg.messageText,
        },
      });
    }

    const status = svc.ok && svc.data.ok ? 'Submitted' : svc.status === 503 || svc.data.queued ? 'Queued' : 'Failed';
    const updated = await updateWhatsAppMessageStatus(msg.messageId, {
      status,
      providerMessageId: String(svc.data.providerMessageId || msg.providerMessageId || ''),
      errorMessage: svc.ok ? '' : String(svc.data.error || 'Retry failed'),
      attempts: msg.attempts + 1,
      sentAt: status === 'Submitted' ? new Date().toISOString() : msg.sentAt,
    });
    if (msg.invoiceNumber && msg.invoiceNumber !== 'DIRECT') {
      await updateInvoiceWhatsappStatus(msg.invoiceNumber, status);
    }

    return NextResponse.json({ ok: status === 'Submitted' || status === 'Queued', message: updated });
  } catch {
    return NextResponse.json({ ok: false, error: 'Retry failed' }, { status: 500 });
  }
}
