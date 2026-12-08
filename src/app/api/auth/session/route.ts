import { NextResponse } from 'next/server';
import { getSessionUser, refreshSessionCookie } from '@/lib/authSession';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ success: false, error: 'Session expired.' }, {
        status: 401,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    const response = NextResponse.json({ success: true, user }, {
      headers: { 'Cache-Control': 'no-store' },
    });
    refreshSessionCookie(request, response);
    return response;
  } catch (error) {
    console.error('Failed to restore login session:', error);
    return NextResponse.json({ success: false, error: 'Session service is unavailable.' }, { status: 503 });
  }
}

export async function POST(request: Request) {
  return GET(request);
}
