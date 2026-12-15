import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrService } from '@/lib/auth/session';
import { getInvoiceByIdOrNumber } from '@/services/whatsapp-repository';
import { dispatchInvoiceWhatsApp } from '@/services/whatsapp.service';

const SendInvoiceSchema = z.object({
  invoiceId: z.string().min(3),
  customMessageText: z.string().max(2500).optional(),
  allowResend: z.boolean().default(false),
  phoneOverride: z.string().max(24).optional(),
});

export async function POST(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = SendInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid invoice send payload' },
        { status: 400 },
      );
    }

    const invoice = await getInvoiceByIdOrNumber(parsed.data.invoiceId);
    if (!invoice) {
      return NextResponse.json({ ok: false, error: 'Invoice not found' }, { status: 404 });
    }

    const result = await dispatchInvoiceWhatsApp({
      invoice,
      messageType: 'manual-invoice',
      customMessageText: parsed.data.customMessageText,
      allowResend: parsed.data.allowResend,
      phoneOverride: parsed.data.phoneOverride,
    });

    if (result.skipped) {
      return NextResponse.json(
        { ok: false, skipped: true, error: result.reason, message: result.message },
        { status: 409 },
      );
    }

    return NextResponse.json({ ok: result.ok, reason: result.reason, message: result.message });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to dispatch WhatsApp invoice' }, { status: 500 });
  }
}
