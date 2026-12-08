import { NextResponse } from 'next/server';
import { clearSessionCookie, destroySession } from '@/lib/authSession';

export async function POST(request: Request) {
  try {
    await destroySession(request);
    const response = NextResponse.json({ success: true });
    clearSessionCookie(response);
    return response;
  } catch (error) {
    console.error('Failed to revoke login session:', error);
    return NextResponse.json({ success: false, error: 'Could not end the login session.' }, { status: 503 });
  }
}
