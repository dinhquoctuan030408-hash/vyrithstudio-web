import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { isSameOriginRequest } from '@/lib/rateLimit';
import { getCommunityShowcaseProject, isShowcaseProjectId, validateShowcaseProject } from '@/lib/showcase';

type Context = { params: Promise<{ projectId: string }> };

export async function PATCH(request: Request, { params }: Context) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin project requests are not allowed.' }, { status: 403 });
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Sign in to edit a project.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Project showcase is temporarily unavailable.' }, { status: 503 });
    const { projectId } = await params;
    if (!isShowcaseProjectId(projectId)) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    const existing = await getCommunityShowcaseProject(user.uid, projectId);
    if (!existing) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    if (Number(request.headers.get('content-length') || 0) > 16 * 1024) return NextResponse.json({ success: false, error: 'Project details are too large.' }, { status: 413 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ success: false, error: 'Invalid project details.' }, { status: 400 }); }
    const content = validateShowcaseProject(body);
    if (!content) return NextResponse.json({ success: false, error: 'Check the project name, tagline, secure links, and up to 8 tags.' }, { status: 400 });
    const project = { ...existing, ...content, ownerName: user.name, updatedAt: Date.now() };
    await redis.set(DB_KEYS.communityShowcaseProject(project.id), project);
    return NextResponse.json({ success: true, project });
  } catch (error) {
    console.error('Could not update community showcase project:', error);
    return NextResponse.json({ success: false, error: 'Project could not be updated.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin project requests are not allowed.' }, { status: 403 });
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Sign in to delete a project.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Project showcase is temporarily unavailable.' }, { status: 503 });
    const { projectId } = await params;
    if (!isShowcaseProjectId(projectId)) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    const project = await getCommunityShowcaseProject(user.uid, projectId);
    if (!project) return NextResponse.json({ success: false, error: 'Project not found.' }, { status: 404 });
    await Promise.all([
      redis.del(DB_KEYS.communityShowcaseProject(projectId)),
      redis.lrem(DB_KEYS.communityShowcaseProjects(user.uid), 0, projectId),
      redis.lrem(DB_KEYS.communityShowcaseAll, 0, projectId),
    ]);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Could not delete community showcase project:', error);
    return NextResponse.json({ success: false, error: 'Project could not be deleted.' }, { status: 500 });
  }
}
