import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrService } from '@/lib/auth/session';
import { updateCustomerWhatsAppConsent } from '@/services/whatsapp-repository';

const ConsentSchema = z.object({
  phoneNumber: z.string().trim().min(10).max(24),
  whatsappConsent: z.boolean(),
  consentSource: z.string().trim().min(2).max(60).default('admin-update'),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const { id } = await context.params;
    const body = await request.json();
    const parsed = ConsentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid consent payload' },
        { status: 400 },
      );
    }

    const updated = await updateCustomerWhatsAppConsent({
      customerId: id,
      phoneNumber: parsed.data.phoneNumber,
      whatsappConsent: parsed.data.whatsappConsent,
      consentSource: parsed.data.consentSource,
    });
    if (!updated) {
      return NextResponse.json({ ok: false, error: 'Customer not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, customer: updated });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to update consent' }, { status: 500 });
  }
}
