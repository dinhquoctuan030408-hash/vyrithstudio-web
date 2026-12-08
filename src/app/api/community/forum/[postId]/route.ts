import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { getForumPost, getForumPostView, isRecord, isForumPostId, MAX_FORUM_REQUEST_BYTES, persistForumImages, removeForumImageAssets, removeForumPost, validatePostContent } from '@/lib/forum';
import type { ForumPostRecord, ForumReport } from '@/lib/forumTypes';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';

async function loadVisiblePost(request: Request, postId: string) {
  const viewer = await getSessionUser(request);
  const post = await getForumPost(postId);
  if (!post) return { viewer, post: null, response: NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 }) };
  const canSeeUnpublished = viewer?.uid.toUpperCase() === post.authorUid.toUpperCase() || isStudioAdminSession(viewer);
  if (post.status !== 'published' && !canSeeUnpublished) {
    return { viewer, post: null, response: NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 }) };
  }
  return { viewer, post, response: null };
}

export async function GET(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    const { postId } = await params;
    if (!isForumPostId(postId)) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    const { viewer, post, response } = await loadVisiblePost(request, postId);
    if (response) return response;
    if (!post || !redis) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    return NextResponse.json({ success: true, post: await getForumPostView(post, viewer?.uid) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load forum post:', error);
    return NextResponse.json({ success: false, error: 'Post is temporarily unavailable.' }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    if (Number(request.headers.get('content-length') || 0) > MAX_FORUM_REQUEST_BYTES) return NextResponse.json({ success: false, error: 'This post is too large to save.' }, { status: 413 });
    const actor = await getSessionUser(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Sign in to edit a post.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const editLimit = await checkRateLimit(createRateLimitKey('forum:edit:user', actor.uid), 20, 60 * 60);
    if (!editLimit.allowed) return NextResponse.json({ success: false, error: `Too many post edits. Try again in ${editLimit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(editLimit.retryAfter) } });
    const { postId } = await params;
    const post = await getForumPost(postId);
    if (!post) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    if (post.authorUid.toUpperCase() !== actor.uid.toUpperCase()) return NextResponse.json({ success: false, error: 'Only the author can edit this post.' }, { status: 403 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid forum post.' }, { status: 400 });
    }
    const content = validatePostContent(body);
    if (!content) return NextResponse.json({ success: false, error: 'Add a title and post text. Use up to four images and keep total uploaded image size at or below 3 MB.' }, { status: 400 });

    const now = Date.now();
    const images = await persistForumImages(post.id, content.images);
    const updatedContent = { ...content, images };
    const previousDraftImages = post.status === 'published' ? (post.pendingRevision?.images || []) : post.images;
    const updatedPost: ForumPostRecord = post.status === 'published'
      ? { ...post, pendingRevision: { ...updatedContent, requestedAt: now }, moderationNote: undefined, updatedAt: now, editedAt: now }
      : { ...post, ...updatedContent, status: 'pending', moderationNote: undefined, updatedAt: now, editedAt: now };
    await redis.set(DB_KEYS.forumPost(post.id), updatedPost);
    await redis.lrem(DB_KEYS.forumPending, 0, post.id);
    await redis.lpush(DB_KEYS.forumPending, post.id);
    if (post.status === 'published') {
      await removeForumImageAssets(post.id, previousDraftImages.filter((image) => !images.includes(image)));
      return NextResponse.json({ success: true, message: 'Your edit is waiting for moderator review.', post: await getForumPostView(updatedPost, actor.uid, false, true) });
    }
    await redis.lrem(DB_KEYS.forumPublished, 0, post.id);
    await removeForumImageAssets(post.id, previousDraftImages.filter((image) => !images.includes(image)));
    return NextResponse.json({ success: true, message: 'Your updated post is waiting for moderator review.', post: await getForumPostView(updatedPost, actor.uid, false, true) });
  } catch (error) {
    console.error('Failed to edit forum post:', error);
    return NextResponse.json({ success: false, error: 'Post could not be updated.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    if (Number(request.headers.get('content-length') || 0) > 8 * 1024) return NextResponse.json({ success: false, error: 'Forum action is too large.' }, { status: 413 });
    const actor = await getSessionUser(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Sign in to interact with forum posts.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const address = getClientAddress(request);
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('forum:action:user', actor.uid), 120, 60),
      address
        ? checkRateLimit(createRateLimitKey('forum:action:address', address), 300, 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) return NextResponse.json({ success: false, error: `Too many forum actions. Try again in ${blockedLimit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } });
    const { postId } = await params;
    const post = await getForumPost(postId);
    if (!post) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid forum action.' }, { status: 400 });
    }
    const action = isRecord(body) && typeof body.action === 'string' ? body.action : '';
    const actorUid = actor.uid.toUpperCase();
    const isAuthor = post.authorUid.toUpperCase() === actorUid;
    if (action === 'like' || action === 'unlike') {
      if (post.status !== 'published') return NextResponse.json({ success: false, error: 'Only published posts can be liked.' }, { status: 409 });
      if (isAuthor && action === 'like') return NextResponse.json({ success: false, error: 'You cannot like your own post.' }, { status: 400 });
      if (action === 'like') {
        const added = await redis.sadd(DB_KEYS.forumPostLikes(post.id), actorUid);
        if (added) {
          await redis.pipeline()
            .lpush(DB_KEYS.notifications(post.authorUid), JSON.stringify({
              id: randomUUID(),
              type: 'post_like',
              postId: post.id,
              actorUid: actor.uid,
              actorName: actor.name,
              actorAvatar: actor.avatar || '/icons/avatar-founder.jpg',
              createdAt: Date.now(),
            }))
            .ltrim(DB_KEYS.notifications(post.authorUid), 0, 49)
            .exec();
        }
      } else await redis.srem(DB_KEYS.forumPostLikes(post.id), actorUid);
    } else if (action === 'pin') {
      if (!isAuthor) return NextResponse.json({ success: false, error: 'Only the author can pin this post.' }, { status: 403 });
      if (post.status !== 'published') return NextResponse.json({ success: false, error: 'Only published posts can be pinned.' }, { status: 409 });
      const updatedPost = { ...post, pinned: !post.pinned, pinnedAt: post.pinned ? undefined : Date.now() };
      await redis.set(DB_KEYS.forumPost(post.id), updatedPost);
    } else if (action === 'report') {
      if (post.status !== 'published') return NextResponse.json({ success: false, error: 'Only published posts can be reported.' }, { status: 409 });
      if (isAuthor) return NextResponse.json({ success: false, error: 'You cannot report your own post.' }, { status: 400 });
      const reason = isRecord(body) ? body.reason : null;
      const details = isRecord(body) && typeof body.details === 'string' ? body.details.trim().slice(0, 500) : '';
      if (!['spam', 'harassment', 'inappropriate', 'misinformation', 'other'].includes(String(reason))) {
        return NextResponse.json({ success: false, error: 'Choose a report reason.' }, { status: 400 });
      }
      const reportLimit = await checkRateLimit(createRateLimitKey('forum:report:user', actor.uid), 10, 60 * 60);
      if (!reportLimit.allowed) return NextResponse.json({ success: false, error: `Too many reports. Try again in ${reportLimit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(reportLimit.retryAfter) } });
      const added = await redis.sadd(DB_KEYS.forumPostReporters(post.id), actorUid);
      if (!added) return NextResponse.json({ success: false, error: 'You have already reported this post.' }, { status: 409 });
      const report: ForumReport = { reporterUid: actor.uid, reporterName: actor.name, reason: reason as ForumReport['reason'], details, createdAt: Date.now() };
      await Promise.all([
        redis.hset(DB_KEYS.forumPostReports(post.id), { [actorUid]: JSON.stringify(report) }),
        redis.sadd(DB_KEYS.forumReported, post.id),
      ]);
    } else {
      return NextResponse.json({ success: false, error: 'Unknown forum action.' }, { status: 400 });
    }

    const updatedPost = await getForumPost(post.id);
    if (!updatedPost) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    return NextResponse.json({ success: true, post: await getForumPostView(updatedPost, actor.uid) });
  } catch (error) {
    console.error('Forum action failed:', error);
    return NextResponse.json({ success: false, error: 'Forum action is temporarily unavailable.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    const actor = await getSessionUser(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Sign in to delete a post.' }, { status: 401 });
    const deleteLimit = await checkRateLimit(createRateLimitKey('forum:delete:user', actor.uid), 20, 60 * 60);
    if (!deleteLimit.allowed) return NextResponse.json({ success: false, error: `Too many delete requests. Try again in ${deleteLimit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(deleteLimit.retryAfter) } });
    const { postId } = await params;
    const post = await getForumPost(postId);
    if (!post) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    if (post.authorUid.toUpperCase() !== actor.uid.toUpperCase() && !isStudioAdminSession(actor)) {
      return NextResponse.json({ success: false, error: 'Only the author or a moderator can delete this post.' }, { status: 403 });
    }
    await removeForumPost(post);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to delete forum post:', error);
    return NextResponse.json({ success: false, error: 'Post could not be deleted.' }, { status: 500 });
  }
}
