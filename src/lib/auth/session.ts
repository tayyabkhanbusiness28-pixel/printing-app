import crypto from 'node:crypto';
import { cookies } from 'next/headers';

export interface AuthSession {
  userId: string;
  customerId: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  exp: number;
}

export const SESSION_COOKIE_NAME = 'sp_session';

declare global {
  var __spEphemeralAuthSecret: string | undefined;
}

function getAuthSecret(): string {
  const configured = process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET;
  if (configured && configured.length >= 16) return configured;
  if (!global.__spEphemeralAuthSecret) {
    global.__spEphemeralAuthSecret = crypto.randomBytes(32).toString('hex');
  }
  return global.__spEphemeralAuthSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signSessionToken(payload: Omit<AuthSession, 'exp'>, ttlSeconds = 60 * 60 * 12): string {
  const full: AuthSession = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full)).toString('base64url');
  const sig = crypto.createHmac('sha256', getAuthSecret()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): AuthSession | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AuthSession;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getServerSession(): Promise<AuthSession | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    return verifySessionToken(token);
  } catch {
    return null;
  }
}

export function isServiceAuthorized(request: Request): boolean {
  const key = process.env.WHATSAPP_SERVICE_API_KEY;
  if (!key) return false;
  return request.headers.get('x-service-api-key') === key;
}

export async function requireAdminOrService(request: Request): Promise<
  | { ok: true; session: AuthSession | null; isService: boolean }
  | { ok: false; status: 401 | 403; error: string }
> {
  if (isServiceAuthorized(request)) {
    return { ok: true, session: null, isService: true };
  }
  const session = await getServerSession();
  if (!session) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }
  if (session.role !== 'admin') {
    return { ok: false, status: 403, error: 'Admin privileges required' };
  }
  return { ok: true, session, isService: false };
}
