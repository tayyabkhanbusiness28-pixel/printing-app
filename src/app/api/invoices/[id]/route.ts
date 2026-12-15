import { NextResponse } from 'next/server';
import { getServerSession, isServiceAuthorized } from '@/lib/auth/session';
import { getInvoiceByIdOrNumber } from '@/services/whatsapp-repository';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const serviceOk = isServiceAuthorized(request);
  const session = await getServerSession();
  if (!serviceOk && !session) {
    return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
  }

  const { id } = await context.params;
  const invoice = await getInvoiceByIdOrNumber(id);
  if (!invoice) {
    return NextResponse.json({ ok: false, error: 'Invoice not found' }, { status: 404 });
  }
  if (!serviceOk && session?.role !== 'admin' && invoice.customerId !== session?.customerId) {
    return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
  }

  return NextResponse.json({ ok: true, invoice }, { headers: { 'Cache-Control': 'no-store' } });
}
