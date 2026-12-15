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

  await updateWhatsAppSettings({ connectionStatus: 'Reconnecting' });
  const serviceRes = await callWhatsAppService('/api/whatsapp/reconnect', { method: 'POST' });
  if (!serviceRes.ok) {
    await updateWhatsAppSettings({ connectionStatus: 'Connection Error' });
    return NextResponse.json(
      { ok: false, error: String(serviceRes.data.error || 'WhatsApp service offline') },
      { status: serviceRes.status || 503 },
    );
  }

  return NextResponse.json({ ok: true, ...serviceRes.data });
}
