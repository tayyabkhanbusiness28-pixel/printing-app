import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requireAdminOrService } from '@/lib/auth/session';
import { listCustomers, registerUser } from '@/services/whatsapp-repository';

const CreateCustomerSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  phoneNumber: z.string().trim().min(10).max(24),
  whatsappConsent: z.boolean().default(false),
  consentSource: z.string().trim().max(60).default('admin-desk'),
});

export async function GET(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }
  const customers = await listCustomers();
  return NextResponse.json({ ok: true, customers }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(request: Request) {
  const auth = await requireAdminOrService(request);
  if (!auth.ok) {
    return NextResponse.json({ ok: false, error: auth.error }, { status: auth.status });
  }

  try {
    const body = await request.json();
    const parsed = CreateCustomerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid customer input' },
        { status: 400 },
      );
    }

    const customer = await registerUser({
      name: parsed.data.name,
      email: parsed.data.email,
      password: `Cust#${Date.now().toString(36)}!`,
      phoneNumber: parsed.data.phoneNumber,
      whatsappConsent: parsed.data.whatsappConsent,
      consentSource: parsed.data.consentSource,
      role: 'customer',
    });

    return NextResponse.json({ ok: true, customer }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to create customer';
    return NextResponse.json(
      { ok: false, error: msg },
      { status: msg.includes('already') ? 409 : 500 },
    );
  }
}
