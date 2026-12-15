import { NextResponse } from 'next/server';
import { calculateServerQuote } from '@/lib/pricing/calculator';
import { PricingQuoteRequestSchema } from '@/lib/validations/print';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = PricingQuoteRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message || 'Invalid pricing parameters',
          issues: parsed.error.issues,
        },
        { status: 400 },
      );
    }

    const quote = calculateServerQuote(parsed.data);
    return NextResponse.json(quote, {
      status: 200,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    return NextResponse.json(
      { ok: false, error: 'Malformed JSON body for server pricing quote' },
      { status: 400 },
    );
  }
}
