import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { listCommunityShowcaseProjects, validateShowcaseProject } from '@/lib/showcase';
import { MAX_SHOWCASE_PROJECTS } from '@/lib/showcaseTypes';
import { checkRateLimit, createRateLimitKey, isSameOriginRequest } from '@/lib/rateLimit';

export async function GET(request: Request) {
  try {
    const uid = new URL(request.url).searchParams.get('uid')?.trim();
    if (!uid || uid.length > 128) return NextResponse.json({ success: false, error: 'A valid profile ID is required.' }, { status: 400 });
    const viewer = await getSessionUser(request);
    if (redis && viewer && viewer.uid.toUpperCase() !== uid.toUpperCase()) {
      const [isBlocked, blockedByViewer] = await Promise.all([
        redis.sismember(DB_KEYS.blocked(uid), viewer.uid.toUpperCase()),
        redis.sismember(DB_KEYS.blocked(viewer.uid), uid.toUpperCase()),
      ]);
      if (isBlocked === 1 || blockedByViewer === 1) return NextResponse.json({ success: false, error: 'Profile not found.' }, { status: 404 });
    }
    const projects = await listCommunityShowcaseProjects(uid);
    return NextResponse.json({ success: true, projects }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Could not load community project showcase:', error);
    return NextResponse.json({ success: false, error: 'Project showcase is temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin project requests are not allowed.' }, { status: 403 });
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Sign in to add a project.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Project showcase is temporarily unavailable.' }, { status: 503 });
    const limit = await checkRateLimit(createRateLimitKey('showcase:create:user', user.uid), 20, 60 * 60);
    if (!limit.allowed) return NextResponse.json({ success: false, error: `Too many project updates. Try again in ${limit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
    if (Number(request.headers.get('content-length') || 0) > 16 * 1024) return NextResponse.json({ success: false, error: 'Project details are too large.' }, { status: 413 });

    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ success: false, error: 'Invalid project details.' }, { status: 400 }); }
    const content = validateShowcaseProject(body);
    if (!content) return NextResponse.json({ success: false, error: 'Check the project name, tagline, secure links, and up to 8 tags.' }, { status: 400 });
    const ids = await redis.lrange<string>(DB_KEYS.communityShowcaseProjects(user.uid), 0, MAX_SHOWCASE_PROJECTS - 1);
    if (ids.length >= MAX_SHOWCASE_PROJECTS) return NextResponse.json({ success: false, error: `A profile can showcase up to ${MAX_SHOWCASE_PROJECTS} projects.` }, { status: 409 });

    const now = Date.now();
    const project = { id: randomUUID(), ownerUid: user.uid, ownerName: user.name, ...content, createdAt: now, updatedAt: now };
    await redis.pipeline()
      .set(DB_KEYS.communityShowcaseProject(project.id), project)
      .lpush(DB_KEYS.communityShowcaseProjects(user.uid), project.id)
      .ltrim(DB_KEYS.communityShowcaseProjects(user.uid), 0, MAX_SHOWCASE_PROJECTS - 1)
      .lpush(DB_KEYS.communityShowcaseAll, project.id)
      .ltrim(DB_KEYS.communityShowcaseAll, 0, 999)
      .exec();
    return NextResponse.json({ success: true, project }, { status: 201 });
  } catch (error) {
    console.error('Could not add community showcase project:', error);
    return NextResponse.json({ success: false, error: 'Project could not be added.' }, { status: 500 });
  }
}
