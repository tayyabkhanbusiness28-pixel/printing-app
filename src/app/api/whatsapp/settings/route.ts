import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrService } from '@/lib/auth/session';
import { getWhatsAppSettings, updateWhatsAppSettings } from '@/services/whatsapp-repository';

const UpdateSettingsSchema = z.object({
  enabled: z.boolean().optional(),
  autoSendEnabled: z.boolean().optional(),
  manualSendEnabled: z.boolean().optional(),
  requireVerifiedPayment: z.boolean().optional(),
  requireCustomerConsent: z.boolean().optional(),
  maxRetries: z.number().int().min(0).max(10).optional(),
  retryDelayMs: z.number().int().min(500).max(60000).optional(),
  defaultMessage: z.string().trim().min(10).max(3000).optional(),
});

export async function GET(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const settings = await getWhatsAppSettings();
  return NextResponse.json({ ok: true, settings }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PATCH(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = UpdateSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid settings' },
        { status: 400 },
      );
    }

    const updated = await updateWhatsAppSettings(parsed.data);
    return NextResponse.json({ ok: true, settings: updated });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to update WhatsApp settings' }, { status: 500 });
  }
}
