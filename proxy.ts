import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit, createRateLimitKey } from '@/lib/rateLimit';

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (/\.(?:avif|css|gif|ico|jpe?g|js|map|png|svg|webp|woff2?)$/i.test(pathname)) {
    return NextResponse.next();
  }

  const ip = request.headers.get('x-real-ip')?.trim();
  if (!ip) {
    if (process.env.NODE_ENV === 'development') return NextResponse.next();

    console.error('Rate limiting requires a trusted x-real-ip header.');
    return NextResponse.json(
      { success: false, error: 'Unable to verify client address.' },
      { status: 503 },
    );
  }

  let rateLimit: { allowed: boolean; retryAfter: number };
  try {
    rateLimit = await checkRateLimit(
      createRateLimitKey(`web:${request.method}:${pathname}`, ip),
    );
  } catch (error) {
    console.error('Unable to check the request rate limit:', error);
    return NextResponse.json(
      { success: false, error: 'Request protection is temporarily unavailable.' },
      { status: 503 },
    );
  }

  const { allowed, retryAfter } = rateLimit;

  if (!allowed) {
    return NextResponse.json(
      { success: false, error: `Too many requests. Try again in ${retryAfter} seconds.` },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } },
    );
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
