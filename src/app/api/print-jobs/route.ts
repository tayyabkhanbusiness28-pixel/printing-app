import { NextResponse } from 'next/server';
import { calculateServerQuote } from '@/lib/pricing/calculator';
import { CreatePrintJobSchema } from '@/lib/validations/print';
import { createPrintJob, getPrintersAndAgentState, listPrintJobs } from '@/services/print-repository';

export async function GET() {
  const jobs = await listPrintJobs();
  return NextResponse.json({ ok: true, jobs }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = CreatePrintJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid print job payload' },
        { status: 400 },
      );
    }

    const d = parsed.data;
    const quote = calculateServerQuote({
      totalPages: d.pages,
      copies: d.copies,
      colorMode: d.colorMode,
      paperSize: d.paperSize,
      duplex: d.duplex,
    });

    const { devices } = await getPrintersAndAgentState();
    const matchedPrinter = devices.find((p) => p.id === d.printerId);
    const orderId = `SP-${Date.now().toString().slice(-6)}`;
    const now = new Date();

    const job = await createPrintJob({
      id: orderId,
      orderId,
      documentId: d.documentId,
      documentName: d.documentName,
      documentType: d.documentType,
      printDate: now.toLocaleDateString('en-PK', { year: 'numeric', month: 'short', day: '2-digit' }),
      printTime: now.toLocaleTimeString('en-PK', { hour: '2-digit', minute: '2-digit' }),
      pages: d.pages,
      copies: d.copies,
      printType: d.colorMode === 'color' ? 'Color' : 'Black & White',
      paperSize: d.paperSize,
      totalPricePkr: quote.totalPkr,
      paymentStatus: 'Pending',
      printStatus: 'Awaiting Payment',
      printerName: matchedPrinter?.name || d.printerId,
      physicalVerified: false,
      success: false,
    });

    return NextResponse.json({ ok: true, job, quote }, { status: 201 });
  } catch {
    return NextResponse.json({ ok: false, error: 'Unable to create print job' }, { status: 500 });
  }
}
