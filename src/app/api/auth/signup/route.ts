import { NextResponse } from 'next/server';
import { randomInt, randomUUID } from 'node:crypto';
import { DB_KEYS, redis } from '@/lib/db';
import { STUDIO_CONFIG } from '@/data/config';
import { verifyAndConsumeEmailOtp } from '@/lib/emailOtp';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';
import { createSessionCookie, type SessionUser } from '@/lib/authSession';
import { hashPassword } from '@/lib/password';

export async function POST(req: Request) {
  try {
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ success: false, error: 'Cross-origin sign-up requests are not allowed.' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') || 0) > 24 * 1024) {
      return NextResponse.json({ success: false, error: 'Registration request is too large.' }, { status: 413 });
    }
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid registration details or verification code.' }, { status: 400 });
    }
    const { name, email, phone, password, otp } = body;
    if (
      typeof name !== 'string' || !name.trim() || name.length > 100
      || typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
      || typeof phone !== 'string' || !/^[+()\d .-]{5,32}$/.test(phone.trim())
      || typeof password !== 'string' || password.length < 12 || password.length > 128
      || typeof otp !== 'string' || !/^\d{6}$/.test(otp)
    ) {
      return NextResponse.json({ success: false, error: 'Invalid registration details or verification code.' }, { status: 400 });
    }

    if (!redis) {
      console.error('Redis is required for secure account registration.');
      return NextResponse.json({ success: false, error: 'Registration is temporarily unavailable.' }, { status: 503 });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedName = name.trim();
    const normalizedPhone = phone.trim().replace(/\s+/g, '');

    const address = getClientAddress(req);
    if (address) {
      const addressLimit = await checkRateLimit(createRateLimitKey('signup:address', address), 20, 60 * 60);
      if (!addressLimit.allowed) {
        return NextResponse.json(
          { success: false, error: `Too many registration attempts. Try again in ${addressLimit.retryAfter} seconds.` },
          { status: 429, headers: { 'Retry-After': String(addressLimit.retryAfter) } },
        );
      }
    }

    if (normalizedEmail === STUDIO_CONFIG.founderAuth.email.toLowerCase()) {
      return NextResponse.json({ success: false, error: 'This email is reserved for Studio Leadership.' }, { status: 400 });
    }

    const existingUser = await redis.get(DB_KEYS.user(normalizedEmail));
    if (existingUser) {
      return NextResponse.json({ success: false, error: 'This email is already registered.' }, { status: 400 });
    }

    const verificationLimit = await checkRateLimit(
      createRateLimitKey('verify-email-otp:signup', normalizedEmail),
    );
    if (!verificationLimit.allowed) {
      return NextResponse.json(
        { success: false, error: `Too many verification attempts. Try again in ${verificationLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(verificationLimit.retryAfter) } },
      );
    }

    if (!await verifyAndConsumeEmailOtp(normalizedEmail, 'signup', otp)) {
      return NextResponse.json({ success: false, error: 'Verification code is invalid or expired.' }, { status: 400 });
    }

    let uid = '';
    for (let attempt = 0; attempt < 10 && !uid; attempt += 1) {
      const candidate = `VYR-${randomInt(1000, 10000)}-${randomInt(1000, 10000)}`;
      if (await redis.set(DB_KEYS.profileId(candidate), normalizedEmail, { nx: true })) uid = candidate;
    }
    if (!uid) {
      console.error('Could not allocate a unique community profile ID.');
      return NextResponse.json({ success: false, error: 'Registration is temporarily unavailable. Please try again.' }, { status: 503 });
    }
    const userData = {
      id: 'USR_' + randomUUID().slice(0, 8).toUpperCase(),
      uid,
      name: normalizedName,
      email: normalizedEmail,
      phone: normalizedPhone,
      password: await hashPassword(password),
      avatar: '/icons/avatar-founder.jpg',
      bio: '',
      background: '',
      role: 'MEMBER',
    };

    const created = await redis.set(DB_KEYS.user(normalizedEmail), userData, { nx: true });
    if (!created) {
      await redis.del(DB_KEYS.profileId(uid));
      return NextResponse.json({ success: false, error: 'This email is already registered.' }, { status: 400 });
    }
    await redis.sadd(DB_KEYS.communityDirectory, normalizedEmail);

    const { password: _, ...safeUser } = userData;
    const response = NextResponse.json({ success: true, user: safeUser });
    await createSessionCookie(response, safeUser as SessionUser);
    return response;

  } catch (error) {
    console.error('Registration failed:', error);
    return NextResponse.json({ success: false, error: 'Registration is temporarily unavailable.' }, { status: 500 });
  }
}