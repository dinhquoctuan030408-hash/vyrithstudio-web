import { NextResponse } from 'next/server';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { getForumPost, isRecord, listForumModerationQueue, removeForumImageAssets, removeForumPost } from '@/lib/forum';
import type { ForumPostRecord } from '@/lib/forumTypes';
import { isSameOriginRequest } from '@/lib/rateLimit';

export async function GET(request: Request) {
  try {
    const moderator = await getSessionUser(request);
    if (!isStudioAdminSession(moderator)) return NextResponse.json({ success: false, error: 'Moderator access required.' }, { status: 403 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum moderation is temporarily unavailable.' }, { status: 503 });
    const queue = await listForumModerationQueue();
    return NextResponse.json({ success: true, ...queue }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load forum moderation queue:', error);
    return NextResponse.json({ success: false, error: 'Forum moderation is temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin moderation requests are not allowed.' }, { status: 403 });
    if (Number(request.headers.get('content-length') || 0) > 8 * 1024) return NextResponse.json({ success: false, error: 'Moderation request is too large.' }, { status: 413 });
    const moderator = await getSessionUser(request);
    if (!isStudioAdminSession(moderator)) return NextResponse.json({ success: false, error: 'Moderator access required.' }, { status: 403 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum moderation is temporarily unavailable.' }, { status: 503 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid moderation request.' }, { status: 400 });
    }
    if (!isRecord(body) || typeof body.postId !== 'string' || typeof body.action !== 'string') {
      return NextResponse.json({ success: false, error: 'Invalid moderation request.' }, { status: 400 });
    }
    const post = await getForumPost(body.postId);
    if (!post) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });

    if (body.action === 'remove') {
      await removeForumPost(post);
      return NextResponse.json({ success: true, message: 'Post removed.' });
    }
    if (body.action === 'dismiss_reports') {
      await Promise.all([
        redis.del(DB_KEYS.forumPostReporters(post.id), DB_KEYS.forumPostReports(post.id)),
        redis.srem(DB_KEYS.forumReported, post.id),
      ]);
      return NextResponse.json({ success: true, message: 'Reports dismissed.' });
    }

    const note = typeof body.note === 'string' ? body.note.trim().slice(0, 500) : '';
    if (body.action === 'reject' && note.length < 8) {
      return NextResponse.json({ success: false, error: 'Add a cancellation reason with at least 8 characters.' }, { status: 400 });
    }
    const now = Date.now();
    let updatedPost: ForumPostRecord;
    if (body.action === 'approve') {
      const wasPublished = post.status === 'published';
      if (post.pendingRevision) {
        updatedPost = {
          ...post,
          title: post.pendingRevision.title,
          body: post.pendingRevision.body,
          images: post.pendingRevision.images,
          tags: post.pendingRevision.tags || [],
          pendingRevision: undefined,
          status: 'published',
          moderationNote: undefined,
          publishedAt: post.publishedAt || now,
          updatedAt: now,
        };
      } else if (post.status === 'pending') {
        updatedPost = { ...post, status: 'published', moderationNote: undefined, publishedAt: now, updatedAt: now };
      } else {
        return NextResponse.json({ success: false, error: 'This post is not waiting for review.' }, { status: 409 });
      }
      await redis.set(DB_KEYS.forumPost(post.id), updatedPost);
      await redis.lrem(DB_KEYS.forumPending, 0, post.id);
      if (post.pendingRevision) await removeForumImageAssets(post.id, post.images.filter((image) => !updatedPost.images.includes(image)));
      if (!wasPublished) {
        await redis.lpush(DB_KEYS.forumPublished, post.id);
        await redis.ltrim(DB_KEYS.forumPublished, 0, 1999);
      }
      return NextResponse.json({ success: true, message: 'Post approved and published.' });
    }

    if (body.action === 'reject') {
      if (post.pendingRevision) {
        updatedPost = { ...post, pendingRevision: undefined, moderationNote: note || 'Your edit was not approved.', updatedAt: now };
      } else if (post.status === 'pending') {
        updatedPost = { ...post, status: 'rejected', moderationNote: note || 'This post was not approved.', updatedAt: now };
      } else {
        return NextResponse.json({ success: false, error: 'This post is not waiting for review.' }, { status: 409 });
      }
      await redis.set(DB_KEYS.forumPost(post.id), updatedPost);
      await redis.lrem(DB_KEYS.forumPending, 0, post.id);
      if (updatedPost.status !== 'published') await redis.lrem(DB_KEYS.forumPublished, 0, post.id);
      if (post.pendingRevision) await removeForumImageAssets(post.id, post.pendingRevision.images.filter((image) => !post.images.includes(image)));
      return NextResponse.json({ success: true, message: 'Post cancelled and the author was notified.' });
    }

    return NextResponse.json({ success: false, error: 'Unknown moderation action.' }, { status: 400 });
  } catch (error) {
    console.error('Forum moderation action failed:', error);
    return NextResponse.json({ success: false, error: 'Could not update this post.' }, { status: 500 });
  }
}
