import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getServerSession, requireAdminOrService } from '@/lib/auth/session';
import { generateAndStoreInvoice } from '@/services/invoice.service';
import { listInvoices } from '@/services/whatsapp-repository';

const GenerateInvoiceSchema = z.object({
  orderId: z.string().min(3),
  paymentId: z.string().min(2).default('PAY-MANUAL'),
  paymentTransactionId: z.string().min(2).default('TX-MANUAL'),
  paymentMethod: z.string().min(2).default('Stripe Secure'),
  paymentStatus: z.enum(['Pending', 'Paid', 'Failed', 'Refunded']).default('Paid'),
  customerId: z.string().min(2),
  customerName: z.string().min(2),
  customerPhone: z.string().default(''),
  documentName: z.string().min(1),
  totalPages: z.number().int().min(1).max(5000),
  copies: z.number().int().min(1).max(500),
  paperSize: z.enum(['A4', 'A3', 'Letter']).default('A4'),
  colorMode: z.enum(['bw', 'color']).default('bw'),
  duplex: z.enum(['single', 'double']).default('single'),
});

export async function GET(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    const session = await getServerSession();
    if (!session) {
      return NextResponse.json({ ok: false, error: 'Authentication required' }, { status: 401 });
    }
    const all = await listInvoices();
    const own = all.filter((i) => i.customerId === session.customerId);
    return NextResponse.json({ ok: true, invoices: own }, { headers: { 'Cache-Control': 'no-store' } });
  }

  const invoices = await listInvoices();
  return NextResponse.json({ ok: true, invoices }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = GenerateInvoiceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid invoice payload' },
        { status: 400 },
      );
    }

    const invoice = await generateAndStoreInvoice(parsed.data);
    return NextResponse.json({ ok: true, invoice }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Failed to generate invoice' }, { status: 500 });
  }
}
