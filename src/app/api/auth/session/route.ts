import { NextResponse } from 'next/server';
import { getServerSession, SESSION_COOKIE_NAME } from '@/lib/auth/session';

export async function GET() {
  const session = await getServerSession();
  return NextResponse.json({ ok: true, session }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
  return res;
}
