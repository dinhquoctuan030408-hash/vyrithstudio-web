import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { isSameOriginRequest } from '@/lib/rateLimit';

interface ProfileNotification {
  id: string;
  type: 'follow' | 'like' | 'post_like';
  actorUid: string;
  actorName: string;
  actorAvatar: string;
  createdAt: number;
  postId?: string;
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Notifications are temporarily unavailable.' }, { status: 503 });
    const [rawItems, readAtValue] = await Promise.all([
      redis.lrange<string>(DB_KEYS.notifications(user.uid), 0, 49),
      redis.get<string>(DB_KEYS.notificationsReadAt(user.uid)),
    ]);
    const items = rawItems.map((item): ProfileNotification | null => {
      try {
        const value: unknown = typeof item === 'string' ? JSON.parse(item) : item;
        if (!value || typeof value !== 'object') return null;
        const entry = value as Partial<ProfileNotification>;
        if (
          typeof entry.id !== 'string'
          || (entry.type !== 'follow' && entry.type !== 'like' && entry.type !== 'post_like')
          || typeof entry.actorUid !== 'string'
          || typeof entry.actorName !== 'string'
          || typeof entry.createdAt !== 'number'
          || (entry.type === 'post_like' && typeof entry.postId !== 'string')
        ) return null;
        return {
          id: entry.id,
          type: entry.type,
          actorUid: entry.actorUid,
          actorName: entry.actorName,
          actorAvatar: typeof entry.actorAvatar === 'string' ? entry.actorAvatar : '/icons/avatar-founder.jpg',
          createdAt: entry.createdAt,
          ...(typeof entry.postId === 'string' ? { postId: entry.postId } : {}),
        };
      } catch {
        return null;
      }
    }).filter((item): item is ProfileNotification => item !== null);
    const readAt = Number(readAtValue || 0);
    return NextResponse.json({
      success: true,
      items,
      unreadCount: items.filter((item) => item.createdAt > readAt).length,
    }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load notifications:', error);
    return NextResponse.json({ success: false, error: 'Notifications are temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, error: 'Cross-origin notification requests are not allowed.' }, { status: 403 });
    }
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Notifications are temporarily unavailable.' }, { status: 503 });
    let readAt = Date.now();
    try {
      const body = await request.json();
      if (body && typeof body === 'object' && !Array.isArray(body) && typeof body.readAt === 'number') {
        readAt = Math.max(0, Math.min(body.readAt, Date.now()));
      }
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid notification request.' }, { status: 400 });
    }
    await redis.set(DB_KEYS.notificationsReadAt(user.uid), String(readAt));
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Failed to mark notifications read:', error);
    return NextResponse.json({ success: false, error: 'Could not update notification status.' }, { status: 500 });
  }
}
