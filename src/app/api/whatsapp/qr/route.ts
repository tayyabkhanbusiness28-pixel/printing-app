import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { requireAdminOrService } from '@/lib/auth/session';
import { callWhatsAppService } from '@/services/whatsapp.service';

export async function GET(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const serviceRes = await callWhatsAppService('/api/whatsapp/qr');
  if (!serviceRes.ok) {
    return NextResponse.json(
      {
        ok: false,
        connectionStatus: 'Disconnected',
        qrDataUrl: null,
        error: String(serviceRes.data.error || 'WhatsApp service offline'),
      },
      { status: serviceRes.status === 503 ? 503 : 200 },
    );
  }

  const rawQr = typeof serviceRes.data.qr === 'string' ? serviceRes.data.qr : '';
  let qrDataUrl: string | null = null;
  if (rawQr) {
    qrDataUrl = await QRCode.toDataURL(rawQr, { width: 260, margin: 1 });
  }

  return NextResponse.json(
    {
      ok: true,
      connectionStatus: serviceRes.data.connectionStatus || 'Disconnected',
      qrDataUrl,
      phoneNumber: serviceRes.data.phoneNumber || '',
    },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
