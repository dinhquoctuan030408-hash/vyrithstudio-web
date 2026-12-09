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

    const verificationPurpose = purpose === 'signup'
      ? 'verify your email and finish creating your account'
      : 'confirm your password change';
    const htmlContent = `
      <!doctype html>
      <html lang="en">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <meta name="color-scheme" content="light">
        <title>Vyrith Studio verification code</title>
      </head>
      <body style="margin:0;padding:32px 12px;background:#f1f4f9;font-family:Arial,Helvetica,sans-serif;color:#142033">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
          <tr><td align="center">
            <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;border:1px solid #dce3ee;border-radius:22px;background:#ffffff;overflow:hidden;border-collapse:separate">
              <tr>
                <td style="padding:26px 30px;background:#142b5d;background-image:linear-gradient(125deg,#10234c 0%,#1d4ed8 58%,#1687bd 100%)">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse">
                    <tr>
                      <td width="58" valign="middle">
                        <img src="https://vyrithstudio.id.vn/icons/logo.png" width="46" height="46" alt="Vyrith Studio" style="display:block;width:46px;height:46px;padding:5px;border:1px solid rgba(255,255,255,.35);border-radius:14px;background:#ffffff;object-fit:contain">
                      </td>
                      <td valign="middle" style="padding-left:12px">
                        <p style="margin:0;color:#ffffff;font-size:13px;font-weight:700;letter-spacing:2px">VYRITH STUDIO</p>
                        <p style="margin:5px 0 0;color:#dbeafe;font-size:11px;letter-spacing:1.1px;text-transform:uppercase">Independent software &amp; game studio</p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:32px 30px 12px">
                  <p style="margin:0 0 10px;color:#2563eb;font-size:10px;font-weight:700;letter-spacing:1.7px;text-transform:uppercase">Secure account verification</p>
                  <h1 style="margin:0;color:#111827;font-size:25px;line-height:1.3">Your verification code</h1>
                  <p style="margin:14px 0 0;color:#536176;font-size:14px;line-height:1.75">Hello <strong style="color:#142033">${escapeHtml(recipientName || 'there')}</strong>, use this one-time code to ${verificationPurpose}.</p>
                </td>
              </tr>
              <tr>
                <td style="padding:22px 30px 8px">
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #d8e4fb;border-radius:16px;background:#f4f7ff;border-collapse:separate">
                    <tr><td align="center" style="padding:20px 12px 22px">
                      <p style="margin:0 0 10px;color:#65748b;font-size:10px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase">One-time passcode</p>
                      <p style="margin:0;color:#173d8d;font-family:Consolas,'Courier New',monospace;font-size:34px;font-weight:700;letter-spacing:9px">${escapeHtml(otp)}</p>
                    </td></tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 30px 30px">
                  <p style="margin:0;color:#536176;font-size:13px;line-height:1.75">This code expires in <strong style="color:#142033">5 minutes</strong> and can only be used once. If you did not request it, you can safely ignore this email.</p>
                  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:22px;border-top:1px solid #e6ebf2;border-collapse:collapse">
                    <tr><td style="padding-top:16px;color:#7a8799;font-size:11px;line-height:1.7">For your security, never share this code with anyone, including Vyrith Studio staff.</td></tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding:17px 24px;background:#f7f9fc;color:#8792a3;font-size:10px;line-height:1.6">
                  &copy; 2026 Vyrith Studio · <a href="https://vyrithstudio.id.vn" style="color:#2563eb;text-decoration:none">vyrithstudio.id.vn</a>
                </td>
              </tr>
            </table>
          </td></tr>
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
        text: `Hello ${recipientName || 'there'}, your Vyrith Studio verification code is ${otp}. Use it to ${verificationPurpose}. It expires in 5 minutes and can only be used once. Never share this code.`,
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