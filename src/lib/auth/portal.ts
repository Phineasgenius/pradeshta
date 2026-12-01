/**
 * Signed portal cookies for the officer and admin portals (server-only).
 * Previously the cookies held a plain user id / "true" and could be forged.
 */
import { createHmac, timingSafeEqual } from 'crypto';
import { cookies } from 'next/headers';

export const OFFICER_COOKIE = 'pradeshta_officer_access';
export const ADMIN_COOKIE = 'pradeshta_admin_access';
const MAX_AGE_S = 60 * 60 * 24 * 7;

function secret(): string {
  const s = process.env.PORTAL_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!s) throw new Error('PORTAL_SECRET or SUPABASE_SERVICE_ROLE_KEY must be set');
  return s;
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

/** value = "<subject>.<expiresAt>.<signature>" */
export function makeToken(subject: string, maxAgeS = MAX_AGE_S): string {
  const exp = Math.floor(Date.now() / 1000) + maxAgeS;
  const payload = `${subject}.${exp}`;
  return `${payload}.${sign(payload)}`;
}

export function readToken(value: string | undefined | null): string | null {
  if (!value) return null;
  const parts = value.split('.');
  if (parts.length !== 3) return null;
  const [subject, exp, sig] = parts;
  const expected = Buffer.from(sign(`${subject}.${exp}`));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  return subject;
}

export const portalCookieOptions = {
  path: '/',
  maxAge: MAX_AGE_S,
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
};

/** Reads both portal cookies and returns the verified identities. */
export async function getPortalAccess(): Promise<{ officerId: string | null; isAdmin: boolean }> {
  const store = await cookies();
  const officerId = readToken(store.get(OFFICER_COOKIE)?.value);
  const isAdmin = readToken(store.get(ADMIN_COOKIE)?.value) === 'admin';
  return { officerId, isAdmin };
}
