import { NextResponse } from 'next/server';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { FORUM_REACTION_EMOJIS, getForumComment, getForumCommentView, getForumPost, isForumCommentId, isForumPostId, isRecord } from '@/lib/forum';
import { checkRateLimit, createRateLimitKey, isSameOriginRequest } from '@/lib/rateLimit';

type CommentRouteContext = { params: Promise<{ postId: string; commentId: string }> };

async function loadComment(postId: string, commentId: string) {
  if (!isForumPostId(postId) || !isForumCommentId(commentId)) return null;
  const [post, comment] = await Promise.all([getForumPost(postId), getForumComment(commentId)]);
  if (!post || post.status !== 'published' || !comment || comment.postId !== postId) return null;
  return { post, comment };
}

export async function PATCH(request: Request, { params }: CommentRouteContext) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    const actor = await getSessionUser(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Sign in to edit a comment.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const { postId, commentId } = await params;
    const record = await loadComment(postId, commentId);
    if (!record) return NextResponse.json({ success: false, error: 'Comment not found.' }, { status: 404 });
    if (record.comment.authorUid.toUpperCase() !== actor.uid.toUpperCase()) return NextResponse.json({ success: false, error: 'Only the author can edit this comment.' }, { status: 403 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ success: false, error: 'Invalid comment.' }, { status: 400 }); }
    const text = isRecord(body) && typeof body.body === 'string' ? body.body.trim() : '';
    if (!text || text.length > 2000) return NextResponse.json({ success: false, error: 'Write a comment between 1 and 2,000 characters.' }, { status: 400 });
    const comment = { ...record.comment, body: text, updatedAt: Date.now() };
    await redis.set(DB_KEYS.forumComment(comment.id), comment);
    return NextResponse.json({ success: true, comment: await getForumCommentView(comment, actor.uid) });
  } catch (error) {
    console.error('Failed to edit forum comment:', error);
    return NextResponse.json({ success: false, error: 'Comment could not be updated.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: CommentRouteContext) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    const actor = await getSessionUser(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Sign in to react to a comment.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const limit = await checkRateLimit(createRateLimitKey('forum:reaction:user', actor.uid), 120, 60);
    if (!limit.allowed) return NextResponse.json({ success: false, error: `Too many reactions. Try again in ${limit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
    const { postId, commentId } = await params;
    const record = await loadComment(postId, commentId);
    if (!record) return NextResponse.json({ success: false, error: 'Comment not found.' }, { status: 404 });
    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ success: false, error: 'Invalid reaction.' }, { status: 400 }); }
    const emoji = body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>).emoji : null;
    if (typeof emoji !== 'string' || !(FORUM_REACTION_EMOJIS as readonly string[]).includes(emoji)) {
      return NextResponse.json({ success: false, error: 'Choose a supported reaction.' }, { status: 400 });
    }
    const key = DB_KEYS.forumCommentReactions(commentId);
    const current = await redis.hget<string>(key, actor.uid.toUpperCase());
    if (current === emoji) await redis.hdel(key, actor.uid.toUpperCase());
    else await redis.hset(key, { [actor.uid.toUpperCase()]: emoji });
    return NextResponse.json({ success: true, comment: await getForumCommentView(record.comment, actor.uid) });
  } catch (error) {
    console.error('Failed to react to forum comment:', error);
    return NextResponse.json({ success: false, error: 'Reaction could not be saved.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: CommentRouteContext) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin forum requests are not allowed.' }, { status: 403 });
    const actor = await getSessionUser(request);
    if (!actor) return NextResponse.json({ success: false, error: 'Sign in to delete a comment.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Forum is temporarily unavailable.' }, { status: 503 });
    const { postId, commentId } = await params;
    const record = await loadComment(postId, commentId);
    if (!record) return NextResponse.json({ success: false, error: 'Comment not found.' }, { status: 404 });
    if (record.comment.authorUid.toUpperCase() !== actor.uid.toUpperCase() && !isStudioAdminSession(actor)) {
      return NextResponse.json({ success: false, error: 'Only the comment author or a moderator can delete it.' }, { status: 403 });
    }

    const replyIds = record.comment.parentId ? [] : await redis.lrange<string>(DB_KEYS.forumCommentReplies(commentId), 0, -1);
    const linkedKey = record.comment.parentId
      ? DB_KEYS.forumCommentReplies(record.comment.parentId)
      : DB_KEYS.forumPostComments(postId);
    const commentKeys = [DB_KEYS.forumComment(commentId), DB_KEYS.forumCommentReactions(commentId), DB_KEYS.forumCommentReplies(commentId)];
    for (const replyId of replyIds) commentKeys.push(DB_KEYS.forumComment(replyId), DB_KEYS.forumCommentReactions(replyId));
    await Promise.all([
      redis.lrem(linkedKey, 0, commentId),
      redis.del(...commentKeys),
    ]);
    const removedCount = 1 + replyIds.length;
    const count = await redis.get<number>(DB_KEYS.forumPostCommentCount(postId));
    if (count && count > 0) await redis.decrby(DB_KEYS.forumPostCommentCount(postId), Math.min(count, removedCount));
    return NextResponse.json({ success: true, removedCount });
  } catch (error) {
    console.error('Failed to delete forum comment:', error);
    return NextResponse.json({ success: false, error: 'Comment could not be deleted.' }, { status: 500 });
  }
}
