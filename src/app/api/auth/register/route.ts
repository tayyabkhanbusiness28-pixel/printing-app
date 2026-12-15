import { NextResponse } from 'next/server';
import { z } from 'zod';
import { SESSION_COOKIE_NAME, signSessionToken } from '@/lib/auth/session';
import { registerUser } from '@/services/whatsapp-repository';

const RegisterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.string().trim().email(),
  password: z.string().min(8).max(128),
  phoneNumber: z.string().trim().max(24).optional(),
  whatsappConsent: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { ok: false, error: parsed.error.issues[0]?.message || 'Invalid registration input' },
        { status: 400 },
      );
    }

    const user = await registerUser({
      name: parsed.data.name,
      email: parsed.data.email,
      password: parsed.data.password,
      phoneNumber: parsed.data.phoneNumber,
      whatsappConsent: parsed.data.whatsappConsent,
      consentSource: 'self-registration',
      role: 'customer',
    });

    const token = signSessionToken({
      userId: user.customerId,
      customerId: user.customerId,
      name: user.name,
      email: user.email,
      role: user.role,
    });

    const res = NextResponse.json({ ok: true, user }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Registration failed';
    return NextResponse.json(
      { ok: false, error: msg },
      { status: msg.includes('already') ? 409 : 500 },
    );
  }
}
