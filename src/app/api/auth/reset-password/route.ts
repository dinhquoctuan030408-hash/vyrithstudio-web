import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { STUDIO_CONFIG } from '@/data/config';
import { DB_KEYS, redis } from '@/lib/db';
import { hashPassword } from '@/lib/password';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';

const CONSUME_TOKEN_SCRIPT = `
  local stored = redis.call('GET', KEYS[1])
  if stored and stored == ARGV[1] then
    redis.call('DEL', KEYS[1])
    return 1
  end
  return 0
`;

export async function POST(req: Request) {
  try {
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ success: false, error: 'Cross-origin password reset requests are not allowed.' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') || 0) > 16 * 1024) {
      return NextResponse.json({ success: false, error: 'Password reset request is too large.' }, { status: 413 });
    }

    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid password reset request.' }, { status: 400 });
    }
    const { token, newPassword } = body;
    if (
      typeof token !== 'string' || !/^[a-f0-9]{64}$/i.test(token)
      || typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128
    ) {
      return NextResponse.json({ success: false, error: 'Reset link or password is invalid.' }, { status: 400 });
    }
    if (!redis) {
      console.error('Redis is required for secure password resets.');
      return NextResponse.json({ success: false, error: 'Password reset is temporarily unavailable.' }, { status: 503 });
    }

    const tokenHash = createHash('sha256').update(token).digest('hex');
    const address = getClientAddress(req);
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('password-reset:token', tokenHash), 5, 5 * 60),
      address
        ? checkRateLimit(createRateLimitKey('password-reset:verify-address', address), 20, 5 * 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many password reset attempts. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } },
      );
    }

    const tokenKey = DB_KEYS.passwordResetToken(tokenHash);
    const email = await redis.get<string>(tokenKey);
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    const isFounder = email === STUDIO_CONFIG.founderAuth.email.toLowerCase();
    const userKey = DB_KEYS.user(email);
    const userData = isFounder ? null : await redis.get<Record<string, unknown>>(userKey);
    if (!isFounder && (!userData || typeof userData.password !== 'string')) {
      return NextResponse.json({ success: false, error: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    const passwordHash = await hashPassword(newPassword);
    const consumed = await redis.eval<string[], number>(CONSUME_TOKEN_SCRIPT, [tokenKey], [email]);
    if (consumed !== 1) {
      return NextResponse.json({ success: false, error: 'This reset link is invalid or has expired.' }, { status: 400 });
    }

    if (isFounder) {
      await redis.set(DB_KEYS.founderPassword, passwordHash);
      const configuredFounderPassword = process.env.FOUNDER_PASSWORD;
      if (configuredFounderPassword) {
        await redis.set(DB_KEYS.founderPasswordConfigFingerprint, await hashPassword(configuredFounderPassword));
      }
    } else {
      await redis.set(userKey, { ...userData, password: passwordHash });
    }

    return NextResponse.json({ success: true, message: 'Password updated successfully.' }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Password reset failed:', error);
    return NextResponse.json({ success: false, error: 'Password reset is temporarily unavailable.' }, { status: 500 });
  }
}
