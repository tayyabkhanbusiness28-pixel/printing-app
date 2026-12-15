import { NextResponse } from 'next/server';
import { requireAdminOrService } from '@/lib/auth/session';
import { getWhatsAppMessageById } from '@/services/whatsapp-repository';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  const { id } = await context.params;
  const message = await getWhatsAppMessageById(id);
  if (!message) {
    return NextResponse.json({ ok: false, error: 'Message not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, message }, { headers: { 'Cache-Control': 'no-store' } });
}
