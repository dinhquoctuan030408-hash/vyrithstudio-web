import { NextResponse } from 'next/server';
import { randomInt } from 'node:crypto';
import { DB_KEYS, redis } from '@/lib/db';
import { clearEmailOtp, storeEmailOtp } from '@/lib/emailOtp';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';
import { getSessionUser } from '@/lib/authSession';
import { STUDIO_CONFIG } from '@/data/config';
import { escapeHtml, getEmailTransporter } from '@/lib/email';

export async function POST(req: Request) {
  try {
    if (!isSameOriginRequest(req)) {
      return NextResponse.json({ success: false, error: 'Cross-origin verification requests are not allowed.' }, { status: 403 });
    }
    if (Number(req.headers.get('content-length') || 0) > 16 * 1024) {
      return NextResponse.json({ success: false, error: 'Verification request is too large.' }, { status: 413 });
    }
    const body = await req.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid email or OTP purpose.' }, { status: 400 });
    }
    const { email, name, purpose } = body;
    const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const normalizedName = typeof name === 'string' ? name.trim().slice(0, 100) : '';

    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)
      || (purpose !== 'signup' && purpose !== 'change_password')
    ) {
      return NextResponse.json({ success: false, error: 'Invalid email or OTP purpose.' }, { status: 400 });
    }

    let recipientName = normalizedName;
    if (purpose === 'change_password') {
      const sessionUser = await getSessionUser(req);
      if (!sessionUser || sessionUser.email.toLowerCase() !== normalizedEmail) {
        return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
      }
      recipientName = sessionUser.name;
    }

    if (!redis) {
      console.error('Redis is required for secure email verification.');
      return NextResponse.json({ success: false, error: 'Email verification is temporarily unavailable.' }, { status: 503 });
    }

    if (purpose === 'signup') {
      if (normalizedEmail === STUDIO_CONFIG.founderAuth.email.toLowerCase()) {
        return NextResponse.json({ success: false, error: 'This email is reserved for Studio Leadership.' }, { status: 400 });
      }
      if (await redis.get(DB_KEYS.user(normalizedEmail))) {
        return NextResponse.json({ success: false, error: 'This email is already registered.' }, { status: 400 });
      }
    }

    const address = getClientAddress(req);
    const [emailLimit, addressLimit] = await Promise.all([
      checkRateLimit(
        createRateLimitKey(`send-otp:${purpose}`, normalizedEmail),
        1,
        60,
      ),
      address ? checkRateLimit(createRateLimitKey('send-otp:address', address), 10, 60 * 60) : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = [emailLimit, addressLimit].find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many OTP requests. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } },
      );
    }

    const emailUser = process.env.EMAIL_USER;
    const emailPass = process.env.EMAIL_PASS;

    if (!emailUser || !emailPass) {
      console.error('Missing EMAIL_USER or EMAIL_PASS environment variables.');
      return NextResponse.json({ 
        success: false, 
        error: 'Chưa cấu hình EMAIL_USER và EMAIL_PASS trên máy chủ (.env.local hoặc Vercel).' 
      }, { status: 500 });
    }

    const transporter = getEmailTransporter(emailUser, emailPass);
    const otp = String(randomInt(100000, 1000000));
    await storeEmailOtp(normalizedEmail, purpose, otp);

    const htmlContent = `
      <!DOCTYPE html>
      <html lang="en">
      <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
      <body style="margin:0;padding:32px 12px;background:#eef2f7;font-family:Arial,Helvetica,sans-serif;color:#172033">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e3e9f2;border-radius:20px;overflow:hidden">
          <tr><td style="height:5px;background:#2563eb"></td></tr>
          <tr><td style="padding:32px 32px 12px;text-align:center">
            <img src="https://vyrithstudio.id.vn/icons/logo.png" width="48" height="48" alt="Vyrith Studio" style="display:block;margin:0 auto 14px;border-radius:12px">
            <p style="margin:0;color:#2563eb;font-size:12px;font-weight:bold;letter-spacing:2px">VYRITH STUDIO</p>
            <p style="margin:7px 0 0;color:#738097;font-size:11px;letter-spacing:1.3px;text-transform:uppercase">Secure account verification</p>
          </td></tr>
          <tr><td style="padding:20px 32px 32px">
            <h1 style="margin:0 0 12px;color:#111827;font-size:24px;line-height:1.3">Your verification code</h1>
            <p style="margin:0;color:#536176;font-size:14px;line-height:1.7">Hello <strong style="color:#172033">${escapeHtml(recipientName || 'there')}</strong>, use this one-time code to ${purpose === 'signup' ? 'verify your email and finish creating your account' : 'confirm your password change'}.</p>
            <div style="margin:24px 0;padding:20px 12px;border:1px solid #dbe7fb;border-radius:14px;background:#f5f8ff;text-align:center">
              <p style="margin:0 0 8px;color:#738097;font-size:10px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase">One-time passcode</p>
              <p style="margin:0;color:#1d4ed8;font-family:Consolas,monospace;font-size:32px;font-weight:bold;letter-spacing:9px">${escapeHtml(otp)}</p>
            </div>
            <p style="margin:0;color:#536176;font-size:13px;line-height:1.7">This code expires in <strong style="color:#172033">5 minutes</strong> and can only be used once. If you did not request it, you can safely ignore this message.</p>
            <div style="margin-top:24px;padding-top:18px;border-top:1px solid #e9edf3;color:#8994a5;font-size:11px;line-height:1.7">For your security, never share this code with anyone, including Vyrith Studio staff.</div>
          </td></tr>
          <tr><td style="padding:16px 24px;background:#f7f9fc;text-align:center;color:#8994a5;font-size:10px">&copy; 2026 Vyrith Studio · <a href="https://vyrithstudio.id.vn" style="color:#2563eb;text-decoration:none">vyrithstudio.id.vn</a></td></tr>
        </table>
      </body>
      </html>
    `;

    try {
      await transporter.sendMail({
        from: `"Vyrith Studio" <${emailUser}>`,
        to: normalizedEmail,
        subject: 'Your Vyrith Studio verification code',
        html: htmlContent,
        text: `Hello ${recipientName || 'there'}, your Vyrith Studio verification code is ${otp}. It expires in 5 minutes. Never share this code.`,
      });
    } catch (error) {
      await clearEmailOtp(normalizedEmail, purpose, otp);
      throw error;
    }
    return NextResponse.json({ success: true, message: 'OTP sent successfully via Gmail' }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Gmail SMTP Error:', error);
    return NextResponse.json({ success: false, error: 'Failed to send the verification email. Please try again later.' }, { status: 500 });
  }
}