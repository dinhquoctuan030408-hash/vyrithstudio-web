import { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';
import { STUDIO_CONFIG } from '@/data/config';
import { createSessionCookie, type SessionUser } from '@/lib/authSession';
import { hashPassword, isPasswordHash, verifyPassword } from '@/lib/password';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';

export async function POST(req: Request) {
  try {
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ success: false, error: 'Cross-origin sign-in requests are not allowed.' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') || 0) > 16 * 1024) {
      return NextResponse.json({ success: false, error: 'Sign-in request is too large.' }, { status: 413 });
    }
    const body = await req.json();
    const { email, password } = body;
    if (
      typeof email !== 'string' || email.length > 254
      || typeof password !== 'string' || password.length > 256
      || !email.trim() || !password
    ) {
      return NextResponse.json({ success: false, error: 'Incorrect email or password.' }, { status: 400 });
    }
    const loginIdentifier = email.trim().toLowerCase();
    const normalizedEmail = loginIdentifier;
    const founderAvatar = (value: unknown) => typeof value === 'string' && value && !value.endsWith('/icons/avatar-founder.svg')
      ? value
      : STUDIO_CONFIG.founderAuth.avatar;

    if (!redis) {
      console.error('Redis is required for account authentication.');
      return NextResponse.json({ success: false, error: 'Authentication is temporarily unavailable.' }, { status: 503 });
    }

    const address = getClientAddress(req);
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('login:identifier', loginIdentifier), 10, 15 * 60),
      address ? checkRateLimit(createRateLimitKey('login:address', address), 40, 15 * 60) : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many sign-in attempts. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter), 'Cache-Control': 'no-store' } },
      );
    }

    let user: SessionUser;
    const adminUsername = (process.env.ADMIN_USERNAME || 'dinhtuan123').trim().toLowerCase();
    if (!/^[a-z0-9][a-z0-9._-]{2,63}$/.test(adminUsername)) {
      console.error('ADMIN_USERNAME must be 3-64 characters and contain only letters, numbers, dots, underscores, or hyphens.');
      return NextResponse.json({ success: false, error: 'Administrator authentication is not configured.' }, { status: 503 });
    }

    if (loginIdentifier === adminUsername) {
      const configuredAdminPassword = process.env.ADMIN_PASSWORD || null;
      if (!configuredAdminPassword || configuredAdminPassword.length < 12) {
        console.error('Set ADMIN_PASSWORD to a secret of at least 12 characters to enable virtual administrator login.');
        return NextResponse.json({ success: false, error: 'Administrator authentication is not configured.' }, { status: 503 });
      }

      let adminPassword: string | null = await redis.get<string>(DB_KEYS.adminPassword);
      const storedConfigFingerprint = await redis.get<string>(DB_KEYS.adminPasswordConfigFingerprint);
      const configuredPasswordChanged = Boolean(
        storedConfigFingerprint
        && !await verifyPassword(configuredAdminPassword, storedConfigFingerprint),
      );
      const useConfiguredPassword = !adminPassword || !storedConfigFingerprint || configuredPasswordChanged;
      if (useConfiguredPassword) adminPassword = configuredAdminPassword;

      if (!adminPassword || !await verifyPassword(password, adminPassword)) {
        return NextResponse.json({ success: false, error: 'Incorrect email or password.' }, { status: 400 });
      }

      if (useConfiguredPassword) {
        await redis.set(DB_KEYS.adminPassword, await hashPassword(configuredAdminPassword));
        await redis.set(DB_KEYS.adminPasswordConfigFingerprint, await hashPassword(configuredAdminPassword));
      } else if (!isPasswordHash(adminPassword)) {
        await redis.set(DB_KEYS.adminPassword, await hashPassword(adminPassword));
      }

      const adminProfile = await redis.get<Partial<SessionUser>>(DB_KEYS.adminProfile);
      user = {
        id: 'SYS_ADMIN_00',
        uid: 'VYR-ADMIN-0001',
        name: adminProfile?.name || 'Studio Administrator',
        email: `${adminUsername}@virtual.vyrith.local`,
        phone: adminProfile?.phone || '',
        avatar: adminProfile?.avatar || '/icons/avatar-founder.jpg',
        role: 'ADMIN',
        bio: adminProfile?.bio || '',
        background: adminProfile?.background || '',
      };
    } else if (loginIdentifier === STUDIO_CONFIG.founderAuth.email.toLowerCase()) {
      let founderPass: string | null = await redis.get<string>(DB_KEYS.founderPassword);
      const configuredFounderPass = process.env.FOUNDER_PASSWORD || null;
      const storedConfigFingerprint = await redis.get<string>(DB_KEYS.founderPasswordConfigFingerprint);
      const configuredPasswordChanged = Boolean(
        configuredFounderPass
        && storedConfigFingerprint
        && !await verifyPassword(configuredFounderPass, storedConfigFingerprint),
      );
      const useConfiguredPassword = Boolean(
        configuredFounderPass && (!founderPass || !storedConfigFingerprint || configuredPasswordChanged),
      );

      if (useConfiguredPassword) {
        founderPass = configuredFounderPass;
      }

      if (!founderPass) {
        console.error('Set FOUNDER_PASSWORD or a founder_password Redis value to enable founder login.');
        return NextResponse.json({ success: false, error: 'Founder authentication is not configured.' }, { status: 503 });
      }
      if (!await verifyPassword(password, founderPass)) {
        return NextResponse.json({ success: false, error: 'Incorrect email or password.' }, { status: 400 });
      }

      if (useConfiguredPassword && configuredFounderPass) {
        await redis.set(DB_KEYS.founderPassword, await hashPassword(configuredFounderPass));
      } else if (!isPasswordHash(founderPass)) {
        await redis.set(DB_KEYS.founderPassword, await hashPassword(founderPass));
      }
      if (configuredFounderPass && (!storedConfigFingerprint || configuredPasswordChanged)) {
        await redis.set(DB_KEYS.founderPasswordConfigFingerprint, await hashPassword(configuredFounderPass));
      }

      const [founderProfile, legacyFounderAvatar] = await Promise.all([
        redis.get<Partial<SessionUser>>(DB_KEYS.founderProfile),
        redis.get<string>(DB_KEYS.founderAvatar),
      ]);
      user = {
        id: 'SYS_FOUNDER_00',
        uid: STUDIO_CONFIG.founderAuth.uid,
        name: founderProfile?.name || STUDIO_CONFIG.founderAuth.name,
        email: STUDIO_CONFIG.founderAuth.email,
        phone: founderProfile?.phone || STUDIO_CONFIG.founderAuth.phone,
        avatar: founderAvatar(founderProfile?.avatar || legacyFounderAvatar),
        role: STUDIO_CONFIG.founderAuth.role,
        bio: founderProfile?.bio || '',
        background: founderProfile?.background || '',
      };
    } else {
      const userData = await redis.get<Record<string, unknown>>(DB_KEYS.user(normalizedEmail));
      const storedPassword = userData?.password;
      if (!userData || typeof storedPassword !== 'string' || !await verifyPassword(password, storedPassword)) {
        return NextResponse.json({ success: false, error: 'Incorrect email or password.' }, { status: 400 });
      }

      if (typeof userData.uid === 'string') {
        await Promise.all([
          redis.sadd(DB_KEYS.communityDirectory, normalizedEmail),
          redis.set(DB_KEYS.profileId(userData.uid), normalizedEmail),
        ]);
      }
      if (!isPasswordHash(storedPassword)) {
        await redis.set(DB_KEYS.user(normalizedEmail), { ...userData, password: await hashPassword(password) });
      }
      user = {
        id: String(userData.id || ''),
        uid: String(userData.uid || ''),
        name: String(userData.name || ''),
        email: normalizedEmail,
        phone: String(userData.phone || ''),
        avatar: String(userData.avatar || ''),
        role: 'MEMBER',
        bio: String(userData.bio || ''),
        background: String(userData.background || ''),
      };
    }

    const response = NextResponse.json({ success: true, user }, {
      headers: { 'Cache-Control': 'no-store' },
    });
    await createSessionCookie(response, user);
    return response;

  } catch (error) {
    console.error('Sign-in failed:', error);
    return NextResponse.json({ success: false, error: 'Authentication is temporarily unavailable.' }, { status: 500 });
  }
}
