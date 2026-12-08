import { NextResponse } from 'next/server';
import { randomUUID } from 'node:crypto';
import { getSessionUser } from '@/lib/authSession';
import { getPublicProfile } from '@/lib/community';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';
import { DB_KEYS, redis } from '@/lib/db';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ profileId: string }> },
) {
  try {
    const { profileId } = await params;
    const viewer = await getSessionUser(request);
    const profile = await getPublicProfile(profileId, viewer?.uid);
    if (!profile || profile.isBlocked || profile.blockedByViewer) {
      return NextResponse.json({ success: false, error: 'Profile not found.' }, {
        status: 404,
        headers: { 'Cache-Control': 'no-store' },
      });
    }
    return NextResponse.json({ success: true, profile }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Failed to load public profile:', error);
    return NextResponse.json({ success: false, error: 'Profile is temporarily unavailable.' }, { status: 500 });
  }
}

const SOCIAL_ACTION_SCRIPT = `
  local action = ARGV[1]
  local actor = ARGV[2]
  local target = ARGV[3]
  if actor == target then return -2 end
  if action == 'follow' or action == 'like' then
    if redis.call('SISMEMBER', KEYS[5], target) == 1 or redis.call('SISMEMBER', KEYS[7], actor) == 1 then return -1 end
  end
  if action == 'follow' then
    local added = redis.call('SADD', KEYS[1], target)
    if added == 1 then
      redis.call('SADD', KEYS[2], actor)
      redis.call('LPUSH', KEYS[13], ARGV[4])
      redis.call('LTRIM', KEYS[13], 0, 49)
    end
    return added
  elseif action == 'unfollow' then
    local removed = redis.call('SREM', KEYS[1], target)
    redis.call('SREM', KEYS[2], actor)
    return removed
  elseif action == 'like' then
    local added = redis.call('SADD', KEYS[9], target)
    if added == 1 then
      redis.call('SADD', KEYS[10], actor)
      redis.call('LPUSH', KEYS[13], ARGV[4])
      redis.call('LTRIM', KEYS[13], 0, 49)
    end
    return added
  elseif action == 'unlike' then
    local removed = redis.call('SREM', KEYS[9], target)
    redis.call('SREM', KEYS[10], actor)
    return removed
  elseif action == 'block' then
    local added = redis.call('SADD', KEYS[5], target)
    redis.call('SADD', KEYS[6], actor)
    redis.call('SREM', KEYS[1], target)
    redis.call('SREM', KEYS[2], actor)
    redis.call('SREM', KEYS[3], actor)
    redis.call('SREM', KEYS[4], target)
    redis.call('SREM', KEYS[9], target)
    redis.call('SREM', KEYS[10], actor)
    redis.call('SREM', KEYS[11], actor)
    redis.call('SREM', KEYS[12], target)
    return added
  elseif action == 'unblock' then
    local removed = redis.call('SREM', KEYS[5], target)
    redis.call('SREM', KEYS[6], actor)
    return removed
  end
  return -3
`;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ profileId: string }> },
) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, error: 'Cross-origin social requests are not allowed.' }, { status: 403 });
    }
    if (Number(request.headers.get('content-length') || 0) > 4 * 1024) {
      return NextResponse.json({ success: false, error: 'Social request is too large.' }, { status: 413 });
    }
    const actor = await getSessionUser(request);
    if (!actor || !['MEMBER', 'FOUNDER', 'ADMIN'].includes(actor.role)) {
      return NextResponse.json({ success: false, error: 'Sign in with a member account to interact with profiles.' }, { status: 401 });
    }
    const address = getClientAddress(request);
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('community-social:user', actor.uid), 60, 60),
      address
        ? checkRateLimit(createRateLimitKey('community-social:address', address), 120, 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many social actions. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } },
      );
    }
    const { profileId } = await params;
    const targetUid = profileId.toUpperCase();
    const target = await getPublicProfile(targetUid);
    if (!target) {
      return NextResponse.json({ success: false, error: 'Profile not found.' }, { status: 404 });
    }
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid social request.' }, { status: 400 });
    }
    const action = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).action : null;
    if (typeof action !== 'string' || !(['follow', 'unfollow', 'like', 'unlike', 'block', 'unblock'] as string[]).includes(action)) {
      return NextResponse.json({ success: false, error: 'Invalid social action.' }, { status: 400 });
    }
    if (!redis) {
      return NextResponse.json({ success: false, error: 'Social features are temporarily unavailable.' }, { status: 503 });
    }

    const actorUid = actor.uid.toUpperCase();
    const result = await redis.eval<string[], number>(SOCIAL_ACTION_SCRIPT, [
      DB_KEYS.following(actorUid),
      DB_KEYS.followers(targetUid),
      DB_KEYS.following(targetUid),
      DB_KEYS.followers(actorUid),
      DB_KEYS.blocked(actorUid),
      DB_KEYS.blockedBy(targetUid),
      DB_KEYS.blocked(targetUid),
      DB_KEYS.blockedBy(actorUid),
      DB_KEYS.likedProfiles(actorUid),
      DB_KEYS.profileLikes(targetUid),
      DB_KEYS.likedProfiles(targetUid),
      DB_KEYS.profileLikes(actorUid),
      DB_KEYS.notifications(targetUid),
    ], [
      String(action),
      actorUid,
      targetUid,
      JSON.stringify({
        id: randomUUID(),
        type: action,
        actorUid,
        actorName: actor.name,
        actorAvatar: actor.avatar,
        createdAt: Date.now(),
      }),
    ]);

    if (result === -2) {
      return NextResponse.json({ success: false, error: 'You cannot interact with your own profile.' }, { status: 400 });
    }
    if (result === -1) {
      return NextResponse.json({ success: false, error: 'This profile cannot be interacted with.' }, { status: 403 });
    }
    if (result === -3) {
      return NextResponse.json({ success: false, error: 'Invalid social action.' }, { status: 400 });
    }

    const profile = await getPublicProfile(targetUid, actorUid);
    return NextResponse.json({ success: true, profile, blocked: action === 'block' });
  } catch (error) {
    console.error('Profile social action failed:', error);
    return NextResponse.json({ success: false, error: 'Social action is temporarily unavailable.' }, { status: 500 });
  }
}
