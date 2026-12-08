import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authSession';
import { getCommunityUserByUid } from '@/lib/community';
import { DB_KEYS, redis } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Social features are temporarily unavailable.' }, { status: 503 });
    const uids = await redis.smembers<string[]>(DB_KEYS.blocked(user.uid));
    const blockedUsers = (await Promise.all(uids.map(getCommunityUserByUid))).filter((entry) => entry !== null);
    return NextResponse.json({ success: true, blockedUsers }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load blocked accounts:', error);
    return NextResponse.json({ success: false, error: 'Blocked accounts are temporarily unavailable.' }, { status: 500 });
  }
}
