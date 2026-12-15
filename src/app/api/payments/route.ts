import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getServerSession } from '@/lib/auth/session';
import { VerifyPaymentSchema } from '@/lib/validations/print';
import { generateAndStoreInvoice } from '@/services/invoice.service';
import { listPayments, recordVerifiedPaymentAndReleaseJob } from '@/services/print-repository';
import { getCustomerById } from '@/services/whatsapp-repository';
import { dispatchInvoiceWhatsApp } from '@/services/whatsapp.service';

export async function GET() {
  const payments = await listPayments();
  return NextResponse.json({ ok: true, payments }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = VerifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid payment payload' },
        { status: 400 },
      );
    }

    const { orderId, provider, gatewayToken } = parsed.data;
    const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || '';

    // Security invariant: never trust a bare client "paid" boolean.
    // Verified ONLY when server HMAC-SHA256 matches PAYMENT_WEBHOOK_SECRET.
    let signatureVerified = false;
    if (webhookSecret) {
      const expected = crypto.createHmac('sha256', webhookSecret).update(orderId).digest('hex');
      signatureVerified = gatewayToken === expected;
    }

    const result = await recordVerifiedPaymentAndReleaseJob({
      orderId,
      provider,
      reference: `REF-${orderId}`,
      signatureVerified,
    });

    if (!result.job || !result.transaction) {
      return NextResponse.json({ ok: false, error: 'Order not found' }, { status: 404 });
    }

    // Section 11: Automatic Payment-to-WhatsApp workflow ONLY after verified payment!
    let invoice = null;
    let whatsappDispatch = null;
    if (signatureVerified) {
      const session = await getServerSession();
      const customerId =
        typeof body.customerId === 'string' && body.customerId.length > 0
          ? body.customerId
          : session?.customerId || 'CUST-WALKIN';
      const customer = await getCustomerById(customerId);
      const customerName =
        customer?.name ||
        (typeof body.customerName === 'string' && body.customerName.trim()) ||
        session?.name ||
        'Valued Customer';
      const customerPhone =
        customer?.phoneNumber ||
        (typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '');

      invoice = await generateAndStoreInvoice({
        orderId: result.job.orderId,
        paymentId: result.transaction.id,
        paymentTransactionId: result.transaction.reference,
        paymentMethod: provider,
        paymentStatus: 'Paid',
        customerId,
        customerName,
        customerPhone,
        documentName: result.job.documentName,
        totalPages: result.job.pages,
        copies: result.job.copies,
        paperSize: result.job.paperSize,
        colorMode: result.job.printType === 'Color' ? 'color' : 'bw',
        duplex: 'single',
      });

      // Never reverse a successful payment if WhatsApp fails or is disconnected
      whatsappDispatch = await dispatchInvoiceWhatsApp({
        invoice,
        messageType: 'auto-invoice',
        phoneOverride: customerPhone,
      });
    }

    return NextResponse.json(
      {
        ok: true,
        signatureVerified,
        message: signatureVerified
          ? 'Server verified payment, generated PDF invoice, and processed WhatsApp receipt queue.'
          : 'Order recorded as Pending; awaiting server-side payment verification before invoice & printer release.',
        job: result.job,
        transaction: result.transaction,
        invoice,
        whatsappDispatch,
      },
      { status: 200 },
    );
  } catch {
    return NextResponse.json({ ok: false, error: 'Payment verification failed' }, { status: 500 });
  }
}
