import { NextResponse } from 'next/server';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { getForumPost, isForumPostId } from '@/lib/forum';

export async function GET(request: Request, { params }: { params: Promise<{ postId: string; assetId: string }> }) {
  try {
    const { postId, assetId } = await params;
    if (!isForumPostId(postId) || !isForumPostId(assetId)) return new Response('Not found', { status: 404 });
    if (!redis) return new Response('Forum is temporarily unavailable', { status: 503 });
    const [post, imageData, viewer] = await Promise.all([
      getForumPost(postId),
      redis.get<string>(DB_KEYS.forumPostImage(postId, assetId)),
      getSessionUser(request),
    ]);
    if (!post || !imageData) return new Response('Not found', { status: 404 });

    const imagePath = `/api/community/forum/${postId}/images/${assetId}`;
    const isCurrentImage = post.images.includes(imagePath);
    const isPendingImage = post.pendingRevision?.images.includes(imagePath) || false;
    const canViewPrivatePost = viewer?.uid.toUpperCase() === post.authorUid.toUpperCase() || isStudioAdminSession(viewer);
    if (post.status !== 'published' && !canViewPrivatePost) return new Response('Not found', { status: 404 });
    if (!isCurrentImage && !(isPendingImage && canViewPrivatePost)) return new Response('Not found', { status: 404 });

    const match = /^data:image\/(png|jpeg|gif|webp);base64,([a-z0-9+/]+=*)$/i.exec(imageData);
    if (!match) return new Response('Not found', { status: 404 });
    const bytes = Buffer.from(match[2], 'base64');
    return new Response(bytes, {
      headers: {
        'Content-Type': `image/${match[1].toLowerCase()}`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': isCurrentImage && post.status === 'published' ? 'public, max-age=31536000, immutable' : 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Failed to load forum attachment:', error);
    return NextResponse.json({ success: false, error: 'Image is temporarily unavailable.' }, { status: 500 });
  }
}
