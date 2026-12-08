import 'server-only';
import { randomBytes } from 'node:crypto';
import type { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';

export const SESSION_COOKIE = 'vyrith_session';
export const SESSION_IDLE_TTL_SECONDS = 15 * 60;

export interface SessionUser {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone: string;
  avatar: string;
  role: string;
  bio?: string;
  background?: string;
}

function getSessionToken(request: Request): string | null {
  const cookieHeader = request.headers.get('cookie') || '';
  const token = cookieHeader.split(';').map((item) => item.trim())
    .find((item) => item.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  return token && /^[a-f0-9]{64}$/i.test(token) ? token : null;
}

function setSessionCookie(response: NextResponse, token: string): void {
  response.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_IDLE_TTL_SECONDS,
  });
}

export async function createSessionCookie(
  response: NextResponse,
  user: SessionUser,
): Promise<void> {
  if (!redis) throw new Error('Redis is required for login sessions.');
  const token = randomBytes(32).toString('hex');
  await redis.set(DB_KEYS.session(token), user, { ex: SESSION_IDLE_TTL_SECONDS });
  setSessionCookie(response, token);
}

export async function getSessionUser(request: Request, refresh = true): Promise<SessionUser | null> {
  if (!redis) return null;
  const token = getSessionToken(request);
  if (!token) return null;

  const key = DB_KEYS.session(token);
  let user = await redis.get<SessionUser>(key);
  if (!user || typeof user.id !== 'string' || typeof user.email !== 'string' || typeof user.role !== 'string') {
    return null;
  }
  if (user.role === 'FOUNDER' && user.avatar?.endsWith('/icons/avatar-founder.svg')) {
    user = { ...user, avatar: '/icons/avatar-founder.jpg' };
    const ttl = await redis.ttl(key);
    if (ttl > 0) await redis.set(key, user, { ex: ttl });
  }
  if (refresh) await redis.expire(key, SESSION_IDLE_TTL_SECONDS);
  return user;
}

export async function updateSessionUser(request: Request, user: SessionUser): Promise<void> {
  if (!redis) throw new Error('Redis is required for login sessions.');
  const token = getSessionToken(request);
  if (!token) throw new Error('Login session is missing.');
  const key = DB_KEYS.session(token);
  const ttl = await redis.ttl(key);
  if (ttl <= 0) throw new Error('Login session has expired.');
  await redis.set(key, user, { ex: ttl });
}

export async function destroySession(request: Request): Promise<void> {
  if (!redis) return;
  const token = getSessionToken(request);
  if (token) await redis.del(DB_KEYS.session(token));
}

export function refreshSessionCookie(request: Request, response: NextResponse): void {
  const token = getSessionToken(request);
  if (token) setSessionCookie(response, token);
}

export function clearSessionCookie(response: NextResponse): void {
  response.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export function isFounderSession(user: SessionUser | null): user is SessionUser {
  return user?.role === 'FOUNDER';
}

export function isStudioAdminSession(user: SessionUser | null): user is SessionUser {
  return user?.role === 'FOUNDER' || user?.role === 'ADMIN';
}
