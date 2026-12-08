import { randomBytes, createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { STUDIO_CONFIG } from '@/data/config';
import { DB_KEYS, redis } from '@/lib/db';
import { escapeHtml, getEmailTransporter } from '@/lib/email';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';

const RESET_TOKEN_TTL_SECONDS = 60 * 60;
const GENERIC_RESPONSE = {
  success: true,
  message: 'If an account exists for that email, a password reset link has been sent.',
};

export async function POST(req: Request) {
  try {
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ success: false, error: 'Cross-origin password reset requests are not allowed.' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') || 0) > 16 * 1024) {
      return NextResponse.json({ success: false, error: 'Password reset request is too large.' }, { status: 413 });
    }

    const body = await req.json();
    const email = body && typeof body === 'object' && !Array.isArray(body) && typeof body.email === 'string'
      ? body.email.trim().toLowerCase()
      : '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return NextResponse.json({ success: false, error: 'Enter a valid email address.' }, { status: 400 });
    }
    if (!redis) {
      console.error('Redis is required for secure password resets.');
      return NextResponse.json({ success: false, error: 'Password reset is temporarily unavailable.' }, { status: 503 });
    }

    const address = getClientAddress(req);
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('password-reset:email', email), 3, 60 * 60),
      address
        ? checkRateLimit(createRateLimitKey('password-reset:address', address), 10, 60 * 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many reset requests. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter), 'Cache-Control': 'no-store' } },
      );
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;
    if (!emailUser || !emailPass) {
      console.error('Missing EMAIL_USER or EMAIL_PASS environment variables.');
      return NextResponse.json({ success: false, error: 'Password reset email is not configured on the server.' }, { status: 503 });
    }

    const isFounder = email === STUDIO_CONFIG.founderAuth.email.toLowerCase();
    const userData = isFounder
      ? null
      : await redis.get<Record<string, unknown>>(DB_KEYS.user(email));
    if (
      !isFounder
      && (!userData || userData.email !== email || typeof userData.password !== 'string')
    ) {
      return NextResponse.json(GENERIC_RESPONSE, { headers: { 'Cache-Control': 'no-store' } });
    }

    const token = randomBytes(32).toString('hex');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const tokenKey = DB_KEYS.passwordResetToken(tokenHash);
    const recipientName = isFounder
      ? STUDIO_CONFIG.founderAuth.name
      : String(userData?.name || 'there');
    await redis.set(tokenKey, email, { ex: RESET_TOKEN_TTL_SECONDS });

    const publicOrigin = process.env.NODE_ENV === 'production'
      ? process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXTAUTH_URL || 'https://vyrithstudio.id.vn'
      : req.url;
    const resetUrl = new URL('/reset-password', publicOrigin);
    resetUrl.searchParams.set('token', token);
    const safeName = escapeHtml(recipientName);
    const safeUrl = escapeHtml(resetUrl.toString());
    try {
      await getEmailTransporter(emailUser, emailPass).sendMail({
        from: `"Vyrith Studio" <${emailUser}>`,
        to: email,
        subject: 'Reset your Vyrith Studio password',
        html: `
          <!DOCTYPE html>
          <html lang="en">
          <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
          <body style="margin:0;padding:32px 12px;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#172033">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3e9f2;border-radius:20px;overflow:hidden">
              <tr><td style="height:5px;background:#2563eb"></td></tr>
              <tr><td style="padding:32px;text-align:center">
                <p style="margin:0;color:#2563eb;font-size:12px;font-weight:bold;letter-spacing:2px">VYRITH STUDIO</p>
                <h1 style="margin:24px 0 12px;color:#111827;font-size:24px">Reset your password</h1>
                <p style="margin:0;color:#536176;font-size:14px;line-height:1.7">Hello <strong>${safeName}</strong>, use the button below to choose a new password.</p>
                <p style="margin:28px 0"><a href="${safeUrl}" style="display:inline-block;padding:14px 24px;border-radius:10px;background:#2563eb;color:#fff;font-size:14px;font-weight:bold;text-decoration:none">Set new password</a></p>
                <p style="margin:0;color:#738097;font-size:12px;line-height:1.7">This link expires in 1 hour and can only be used once. If you did not request this, you can safely ignore this email.</p>
              </td></tr>
            </table>
          </body>
          </html>
        `,
        text: `Hello ${recipientName}, use this link to set a new Vyrith Studio password: ${resetUrl.toString()}. This link expires in 1 hour and can only be used once.`,
      });
    } catch (error) {
      await redis.del(tokenKey);
      throw error;
    }

    return NextResponse.json(GENERIC_RESPONSE, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Password reset email failed:', error);
    return NextResponse.json({ success: false, error: 'Failed to send the password reset email. Please try again later.' }, { status: 500 });
  }
}
