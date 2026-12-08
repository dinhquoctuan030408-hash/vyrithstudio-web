import { randomInt, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { getForumComment, getForumCommentViews, getForumPost, isForumCommentId, isForumPostId, isRecord } from '@/lib/forum';
import type { ForumCommentRecord } from '@/lib/forumTypes';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';

export async function GET(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    const { postId } = await params;
    if (!isForumPostId(postId)) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    const post = await getForumPost(postId);
    if (!post || post.status !== 'published') return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const viewer = await getSessionUser(request);
    const ids = await redis.lrange<string>(DB_KEYS.forumPostComments(postId), 0, 19);
    const commentRead = redis.pipeline();
    ids.forEach((id) => commentRead.get<ForumCommentRecord>(DB_KEYS.forumComment(id)));
    const records = ids.length ? await commentRead.exec() : [];
    const comments = records.filter((comment): comment is ForumCommentRecord => isRecord(comment) && typeof comment.id === 'string' && comment.postId === postId && !comment.parentId);
    const views = await getForumCommentViews(comments, viewer?.uid);
    return NextResponse.json({ success: true, comments: views }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load forum comments:', error);
    return NextResponse.json({ success: false, error: 'Comments are temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ postId: string }> }) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    if (Number(request.headers.get('content-length') || 0) > 16 * 1024) return NextResponse.json({ success: false, error: 'Comment is too large.' }, { status: 413 });
    const user = await getSessionUser(request);
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const address = getClientAddress(request);
    const actorAddress = address || 'unknown';
    const limits = await Promise.all([
      user
        ? checkRateLimit(createRateLimitKey('forum:comment:user', user.uid), 60, 60 * 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
      checkRateLimit(createRateLimitKey('forum:comment:address', actorAddress), user ? 180 : 12, 60 * 60),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) return NextResponse.json({ success: false, error: `Too many comments. Try again in ${blockedLimit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } });

    const { postId } = await params;
    if (!isForumPostId(postId)) return NextResponse.json({ success: false, error: 'Post not found.' }, { status: 404 });
    const post = await getForumPost(postId);
    if (!post || post.status !== 'published') return NextResponse.json({ success: false, error: 'Comments are available after a post is published.' }, { status: 404 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid comment.' }, { status: 400 });
    }
    const commentBody = isRecord(body) && typeof body.body === 'string'
      ? body.body.trim()
      : '';
    const parentId = isRecord(body) && typeof body.parentId === 'string'
      ? body.parentId
      : undefined;
    if (!commentBody || commentBody.length > 2000) return NextResponse.json({ success: false, error: 'Write a comment between 1 and 2,000 characters.' }, { status: 400 });

    const parent = parentId && isForumCommentId(parentId) ? await getForumComment(parentId) : null;
    if (parentId && (!parent || parent.postId !== postId || parent.parentId)) {
      return NextResponse.json({ success: false, error: 'Replies must belong to a comment on this post.' }, { status: 400 });
    }
    const listKey = parent ? DB_KEYS.forumCommentReplies(parent.id) : DB_KEYS.forumPostComments(postId);
    const currentCount = await redis.llen(listKey);
    if (currentCount >= 20) return NextResponse.json({ success: false, error: parent ? 'This comment has reached its reply limit.' : 'This post has reached its comment limit.' }, { status: 409 });

    const now = Date.now();
    const comment: ForumCommentRecord = {
      id: randomUUID(),
      postId,
      ...(parent ? { parentId: parent.id } : {}),
      authorUid: user?.uid || `guest-${randomUUID()}`,
      authorName: user?.name || `Guest${randomInt(100000, 1000000)}`,
      authorAvatar: user?.avatar || '/icons/avatar-founder.jpg',
      body: commentBody,
      createdAt: now,
      updatedAt: now,
    };
    await redis.pipeline()
      .set(DB_KEYS.forumComment(comment.id), comment)
      .lpush(listKey, comment.id)
      .incr(DB_KEYS.forumPostCommentCount(postId))
      .exec();
    return NextResponse.json({ success: true, comment: { ...comment, reactions: [], replies: [] } }, { status: 201 });
  } catch (error) {
    console.error('Failed to add forum comment:', error);
    return NextResponse.json({ success: false, error: 'Your comment could not be posted.' }, { status: 500 });
  }
}
