import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { getForumPostView, isRecord, listAuthorForumPosts, listPublishedForumPosts, persistForumImages, searchForumPosts, validatePostContent } from '@/lib/forum';
import { getCommunityShowcaseProject } from '@/lib/showcase';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';
import type { ForumPostRecord, ForumSearchField } from '@/lib/forumTypes';

export async function GET(request: Request) {
  try {
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const viewer = await getSessionUser(request);
    const search = new URL(request.url).searchParams;
    const authorUid = search.get('authorUid')?.trim();
    const query = search.get('query')?.trim() || '';
    const requestedField = search.get('field') || 'all';
    const field = (['all', 'title', 'content', 'tag', 'author'].includes(requestedField) ? requestedField : 'all') as ForumSearchField;
    if (query && query.length < 2) return NextResponse.json({ success: false, error: 'Enter at least 2 characters to search forum posts.' }, { status: 400 });
    if (query) {
      const actor = getClientAddress(request) || viewer?.uid || 'public';
      const limit = await checkRateLimit(createRateLimitKey('forum:search', actor), 40, 60);
      if (!limit.allowed) return NextResponse.json({ success: false, error: `Too many forum searches. Try again in ${limit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
    }
    const parsedOffset = Number.parseInt(search.get('offset') || '0', 10);
    const offset = Number.isFinite(parsedOffset) ? Math.max(0, Math.min(parsedOffset, 10_000)) : 0;
    const pageSize = 50;
    const posts = query
      ? await searchForumPosts(query, viewer?.uid, 30, field)
      : authorUid
      ? await listAuthorForumPosts(authorUid, viewer?.uid)
      : await listPublishedForumPosts(viewer?.uid, pageSize, offset);
    const hasMore = query || authorUid
      ? false
      : offset + pageSize < (await redis.llen(DB_KEYS.forumPublished));
    return NextResponse.json({ success: true, posts, hasMore }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load forum posts:', error);
    return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    }
    if (Number(request.headers.get('content-length') || 0) > 5 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: 'This post is too large to submit.' }, { status: 413 });
    }
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Sign in to create a forum post.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });

    const address = getClientAddress(request);
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('forum:create:user', user.uid), 5, 60 * 60),
      address
        ? checkRateLimit(createRateLimitKey('forum:create:address', address), 20, 60 * 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many new posts. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid forum post.' }, { status: 400 });
    }
    const content = validatePostContent(body);
    if (!content) {
      return NextResponse.json({ success: false, error: 'Add a title and post text. Use up to four images and keep total uploaded image size at or below 3 MB.' }, { status: 400 });
    }
    const projectId = isRecord(body) && typeof body.projectShowcaseId === 'string' ? body.projectShowcaseId.trim() : '';
    if (isRecord(body) && body.projectShowcaseId !== undefined && typeof body.projectShowcaseId !== 'string') {
      return NextResponse.json({ success: false, error: 'Choose a valid showcase project.' }, { status: 400 });
    }
    const showcaseProject = projectId ? await getCommunityShowcaseProject(user.uid, projectId) : null;
    if (projectId && !showcaseProject) return NextResponse.json({ success: false, error: 'The selected project is not in your showcase.' }, { status: 400 });

    const now = Date.now();
    const postId = randomUUID();
    const images = await persistForumImages(postId, content.images);
    const post: ForumPostRecord = {
      id: postId,
      ...content,
      images,
      authorUid: user.uid,
      authorName: user.name,
      authorAvatar: user.avatar || '/icons/avatar-founder.jpg',
      status: 'pending',
      createdAt: now,
      updatedAt: now,
      pinned: false,
      ...(showcaseProject ? { showcaseProject: { id: showcaseProject.id, name: showcaseProject.name, websiteUrl: showcaseProject.websiteUrl } } : {}),
    };
    await redis.pipeline()
      .set(DB_KEYS.forumPost(post.id), post)
      .lpush(DB_KEYS.forumPending, post.id)
      .lpush(DB_KEYS.forumAuthorPosts(user.uid), post.id)
      .ltrim(DB_KEYS.forumAuthorPosts(user.uid), 0, 1999)
      .exec();

    return NextResponse.json({ success: true, message: 'Your post is waiting for moderator review.', post: await getForumPostView(post, user.uid) }, { status: 201 });
  } catch (error) {
    console.error('Failed to submit forum post:', error);
    return NextResponse.json({ success: false, error: 'Your post could not be submitted.' }, { status: 500 });
  }
}
