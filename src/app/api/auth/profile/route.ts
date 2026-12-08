import { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';
import { verifyAndConsumeEmailOtp } from '@/lib/emailOtp';
import { getSessionUser, isFounderSession, updateSessionUser, type SessionUser } from '@/lib/authSession';
import { checkRateLimit, createRateLimitKey, isSameOriginRequest } from '@/lib/rateLimit';
import { hashPassword, verifyPassword } from '@/lib/password';
import { DEFAULT_ABOUT_US_CONTENT } from '@/data/config';

export async function POST(req: Request) {
  try {
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ success: false, error: 'Cross-origin profile requests are not allowed.' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') || 0) > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: 'Profile request is too large.' }, { status: 413 });
    }
    const sessionUser = await getSessionUser(req);
    if (!sessionUser) {
      return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
    }

    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid profile request.' }, { status: 400 });
    }
    const { action, oldPassword, newPassword, otp, profileData } = body;
    const normalizedEmail = sessionUser.email.trim().toLowerCase();

    if (action === 'change_password') {
      if (sessionUser.role === 'ADMIN') {
        return NextResponse.json(
          { success: false, error: 'The virtual administrator password is managed by the ADMIN_PASSWORD deployment secret.' },
          { status: 403 },
        );
      }
      if (
        typeof otp !== 'string' || !/^\d{6}$/.test(otp)
        || typeof oldPassword !== 'string' || oldPassword.length > 256
        || typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128
      ) {
        return NextResponse.json({ success: false, error: 'Invalid password or verification code.' }, { status: 400 });
      }
      if (!redis) {
        console.error('Redis is required for secure password changes.');
        return NextResponse.json({ success: false, error: 'Password changes are temporarily unavailable.' }, { status: 503 });
      }

      const verificationLimit = await checkRateLimit(
        createRateLimitKey('verify-email-otp:change_password', normalizedEmail),
        5,
        5 * 60,
      );
      if (!verificationLimit.allowed) {
        return NextResponse.json(
          { success: false, error: `Too many verification attempts. Try again in ${verificationLimit.retryAfter} seconds.` },
          { status: 429, headers: { 'Retry-After': String(verificationLimit.retryAfter) } },
        );
      }

      if (isFounderSession(sessionUser)) {
        const currentPassword = await redis.get<string>(DB_KEYS.founderPassword) || process.env.FOUNDER_PASSWORD;
        if (!currentPassword || typeof oldPassword !== 'string' || !await verifyPassword(oldPassword, currentPassword)) {
          return NextResponse.json({ success: false, error: 'Current password is not correct.' }, { status: 400 });
        }
        if (!await verifyAndConsumeEmailOtp(normalizedEmail, 'change_password', otp)) {
          return NextResponse.json({ success: false, error: 'Verification code is invalid or expired.' }, { status: 400 });
        }
        await redis.set(DB_KEYS.founderPassword, await hashPassword(newPassword));
        return NextResponse.json({ success: true, message: 'Password updated globally across all devices.' });
      }

      const userData = await redis.get<Record<string, unknown>>(DB_KEYS.user(normalizedEmail));
      if (
        !userData || typeof userData.password !== 'string'
        || typeof oldPassword !== 'string' || !await verifyPassword(oldPassword, userData.password)
      ) {
        return NextResponse.json({ success: false, error: 'Current password is not correct.' }, { status: 400 });
      }
      if (!await verifyAndConsumeEmailOtp(normalizedEmail, 'change_password', otp)) {
        return NextResponse.json({ success: false, error: 'Verification code is invalid or expired.' }, { status: 400 });
      }

      await redis.set(DB_KEYS.user(normalizedEmail), { ...userData, password: await hashPassword(newPassword) });
      return NextResponse.json({ success: true, message: 'Password updated globally across all devices.' });
    }

    if (action === 'update_profile') {
      if (!profileData || typeof profileData !== 'object' || Array.isArray(profileData)) {
        return NextResponse.json({ success: false, error: 'Invalid profile data.' }, { status: 400 });
      }
      const submittedProfile = profileData as Record<string, unknown>;
      const safeProfile: Record<string, string> = {};
      if (Object.keys(submittedProfile).some((field) => !['name', 'phone', 'avatar', 'bio', 'background'].includes(field))) {
        return NextResponse.json({ success: false, error: 'Profile contains unsupported fields.' }, { status: 400 });
      }
      if (Object.keys(submittedProfile).length === 0) {
        return NextResponse.json({ success: false, error: 'Profile data is empty.' }, { status: 400 });
      }
      for (const field of ['name', 'phone', 'avatar'] as const) {
        if (!Object.prototype.hasOwnProperty.call(submittedProfile, field)) continue;
        const value = submittedProfile[field];
        if (typeof value !== 'string') {
          return NextResponse.json({ success: false, error: `Invalid profile ${field}.` }, { status: 400 });
        }
        const normalizedValue = value.trim();
        const maxLength = field === 'avatar' ? 4 * 1024 * 1024 : field === 'name' ? 100 : 32;
        if (normalizedValue.length > maxLength || (field === 'name' && !normalizedValue)) {
          return NextResponse.json({ success: false, error: `Invalid profile ${field}.` }, { status: 400 });
        }
        if (field === 'phone' && normalizedValue && !/^[+()\d .-]{5,32}$/.test(normalizedValue)) {
          return NextResponse.json({ success: false, error: 'Enter a valid phone number.' }, { status: 400 });
        }
        if (field === 'avatar' && normalizedValue && !(
          (normalizedValue.startsWith('/') && !normalizedValue.startsWith('//'))
          || /^https:\/\//i.test(normalizedValue)
          || /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(normalizedValue)
        )) {
          return NextResponse.json({ success: false, error: 'Avatar must be an HTTPS image URL or an uploaded image.' }, { status: 400 });
        }
        safeProfile[field] = normalizedValue;
      }
      for (const field of ['bio', 'background'] as const) {
        if (!Object.prototype.hasOwnProperty.call(submittedProfile, field)) continue;
        const value = submittedProfile[field];
        if (typeof value !== 'string') {
          return NextResponse.json({ success: false, error: `Invalid profile ${field}.` }, { status: 400 });
        }
        const normalizedValue = value.trim();
        const maxLength = field === 'bio' ? 500 : 4 * 1024 * 1024;
        if (normalizedValue.length > maxLength) {
          return NextResponse.json({ success: false, error: `Invalid profile ${field}.` }, { status: 400 });
        }
        if (field === 'background' && normalizedValue && !(
          (normalizedValue.startsWith('/') && !normalizedValue.startsWith('//'))
          || /^https:\/\//i.test(normalizedValue)
          || /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(normalizedValue)
        )) {
          return NextResponse.json({ success: false, error: 'Profile background must be an HTTPS image URL or an uploaded image.' }, { status: 400 });
        }
        safeProfile[field] = normalizedValue;
      }

      if (sessionUser.role === 'FOUNDER') {
        if (!redis) return NextResponse.json({ success: false, error: 'Profile updates are temporarily unavailable.' }, { status: 503 });
        const updatedUser: SessionUser = { ...sessionUser, ...safeProfile };
        const aboutUs = await redis.get<Record<string, unknown>>(DB_KEYS.aboutUs);
        await Promise.all([
          redis.set(DB_KEYS.founderAvatar, updatedUser.avatar),
          redis.set(DB_KEYS.founderProfile, {
            name: updatedUser.name,
            phone: updatedUser.phone,
            avatar: updatedUser.avatar,
            bio: updatedUser.bio || '',
            background: updatedUser.background || '',
          }),
          redis.set(DB_KEYS.aboutUs, {
            ...DEFAULT_ABOUT_US_CONTENT,
            ...(aboutUs || {}),
            founderName: updatedUser.name.replace(/\s*\(Founder\)\s*$/i, ''),
            founderPhone: updatedUser.phone,
            founderAvatar: updatedUser.avatar,
            founderBio: updatedUser.bio || '',
            founderBackground: updatedUser.background || '',
          }),
        ]);
        await updateSessionUser(req, updatedUser);
        return NextResponse.json({ success: true, user: updatedUser }, {
          headers: { 'Cache-Control': 'no-store' },
        });
      }

      if (!redis) {
        return NextResponse.json({ success: false, error: 'Profile updates are temporarily unavailable.' }, { status: 503 });
      }
      if (sessionUser.role === 'ADMIN') {
        const updatedUser: SessionUser = Object.assign({}, sessionUser, safeProfile);
        await redis.set(DB_KEYS.adminProfile, {
          name: updatedUser.name,
          phone: updatedUser.phone,
          avatar: updatedUser.avatar,
          bio: updatedUser.bio || '',
          background: updatedUser.background || '',
        });
        await updateSessionUser(req, updatedUser);
        return NextResponse.json({ success: true, user: updatedUser }, {
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      const userData = await redis.get<Record<string, unknown>>(DB_KEYS.user(normalizedEmail));
      if (!userData) return NextResponse.json({ success: false, error: 'Account not found.' }, { status: 404 });

      const updatedUser: SessionUser = Object.assign({}, sessionUser, safeProfile);
      const updatedRecord = Object.assign({}, userData, safeProfile);
      await redis.set(DB_KEYS.user(normalizedEmail), updatedRecord);
      await updateSessionUser(req, updatedUser);
      return NextResponse.json({ success: true, user: updatedUser }, {
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    return NextResponse.json({ success: false, error: 'Unknown profile action.' }, { status: 400 });
  } catch (error) {
    console.error('Profile operation failed:', error);
    return NextResponse.json({ success: false, error: 'Profile service is temporarily unavailable.' }, { status: 500 });
  }
}
