import { NextResponse } from 'next/server';
import { requireAdminOrService } from '@/lib/auth/session';
import { updateWhatsAppSettings } from '@/services/whatsapp-repository';
import { ensureLocalWhatsAppServiceRunning } from '@/services/whatsapp-launcher';
import { callWhatsAppService } from '@/services/whatsapp.service';

export async function POST(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  await ensureLocalWhatsAppServiceRunning();

  const serviceRes = await callWhatsAppService('/api/whatsapp/connect', { method: 'POST' });
  if (!serviceRes.ok) {
    await updateWhatsAppSettings({ connectionStatus: 'Connection Error' });
    return NextResponse.json(
      { ok: false, error: String(serviceRes.data.error || 'WhatsApp service unreachable') },
      { status: serviceRes.status || 503 },
    );
  }

  const nextStatus =
    (serviceRes.data.connectionStatus as 'Connecting' | 'Waiting for QR' | 'Connected') || 'Connecting';
  await updateWhatsAppSettings({ connectionStatus: nextStatus });

  return NextResponse.json({ ok: true, ...serviceRes.data });
}
