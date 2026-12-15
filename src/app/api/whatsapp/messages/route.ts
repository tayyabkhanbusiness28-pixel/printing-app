import { NextResponse } from 'next/server';
import { requireAdminOrService } from '@/lib/auth/session';
import { listWhatsAppMessages } from '@/services/whatsapp-repository';

export async function GET(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const messages = await listWhatsAppMessages();
  return NextResponse.json({ ok: true, messages }, { headers: { 'Cache-Control': 'no-store' } });
}
