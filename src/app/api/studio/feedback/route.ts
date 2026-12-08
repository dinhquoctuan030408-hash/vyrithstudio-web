import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';
import { checkRateLimit, createRateLimitKey, isSameOriginRequest } from '@/lib/rateLimit';
import type { FeedbackMessage, FeedbackThread } from '@/data/config';

const MAX_THREADS = 500;
const MAX_THREAD_MESSAGES = 200;

async function ensureFeedbackMigration(): Promise<void> {
  if (!redis) return;
  if (await redis.get<string>(DB_KEYS.feedbackMigrationReady) === '1') return;
  const lock = await redis.set(DB_KEYS.feedbackMigrationLock, '1', { nx: true, ex: 60 });
  if (!lock) return;
  try {
    if (await redis.hlen(DB_KEYS.feedbackThreads) > 0) {
      await redis.set(DB_KEYS.feedbackMigrationReady, '1');
      return;
    }
    const legacyThreads = await redis.get<FeedbackThread[]>(DB_KEYS.legacyFeedbackThreads);
    if (Array.isArray(legacyThreads) && legacyThreads.length > 0) {
      const entries = Object.fromEntries(legacyThreads
        .filter((thread) => typeof thread.userId === 'string')
        .slice(-MAX_THREADS)
        .map((thread) => [thread.userId, {
          ...thread,
          messages: (Array.isArray(thread.messages) ? thread.messages : [])
            .filter((message) => message && typeof message.content === 'string')
            .slice(-MAX_THREAD_MESSAGES)
            .map((message) => ({ ...message, content: message.content.slice(0, 5000) })),
        }]));
      if (Object.keys(entries).length) await redis.hset(DB_KEYS.feedbackThreads, entries);
      await redis.del(DB_KEYS.legacyFeedbackThreads);
    }
    await redis.set(DB_KEYS.feedbackMigrationReady, '1');
  } finally {
    await redis.del(DB_KEYS.feedbackMigrationLock);
  }
}

function validThread(value: unknown): value is FeedbackThread {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const thread = value as Partial<FeedbackThread>;
  return typeof thread.userId === 'string'
    && thread.userId.length <= 128
    && typeof thread.userName === 'string'
    && typeof thread.userEmail === 'string'
    && typeof thread.userAvatar === 'string'
    && Array.isArray(thread.messages)
    && thread.messages.length <= MAX_THREAD_MESSAGES
    && thread.messages.every((message) => (
      !!message
      && typeof message.id === 'string'
      && typeof message.content === 'string'
      && message.content.length <= 5000
      && (message.sender === 'user' || message.sender === 'founder')
    ));
}

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Database is not configured.' }, { status: 503 });

    await ensureFeedbackMigration();
    if (new URL(request.url).searchParams.get('scope') === 'mine') {
      const thread = await redis.hget<FeedbackThread>(DB_KEYS.feedbackThreads, user.id);
      return NextResponse.json({ success: true, thread: thread && validThread(thread) ? thread : null }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (!isStudioAdminSession(user)) return NextResponse.json({ success: false, error: 'Founder authentication required.' }, { status: 403 });
    const threads = await redis.hgetall<Record<string, FeedbackThread>>(DB_KEYS.feedbackThreads) || {};
    return NextResponse.json({ success: true, threads: Object.values(threads) }, {
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (error) {
    console.error('Could not read feedback threads:', error);
    return NextResponse.json({ success: false, error: 'Feedback is temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin feedback requests are not allowed.' }, { status: 403 });
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ success: false, error: 'Not authenticated.' }, { status: 401 });
    if (!redis) return NextResponse.json({ success: false, error: 'Database is not configured.' }, { status: 503 });
    const limit = await checkRateLimit(createRateLimitKey('feedback:message:user', user.id), 30, 60 * 60);
    if (!limit.allowed) return NextResponse.json({ success: false, error: `Too many feedback messages. Try again in ${limit.retryAfter} seconds.` }, { status: 429, headers: { 'Retry-After': String(limit.retryAfter) } });
    if (Number(request.headers.get('content-length') || 0) > 10_000) {
      return NextResponse.json({ success: false, error: 'Feedback payload is too large.' }, { status: 413 });
    }

    let payload: unknown;
    try { payload = await request.json(); } catch { return NextResponse.json({ success: false, error: 'Invalid feedback message.' }, { status: 400 }); }
    const content = payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).content
      : null;
    if (typeof content !== 'string' || !content.trim() || content.length > 5000) {
      return NextResponse.json({ success: false, error: 'Feedback must be between 1 and 5000 characters.' }, { status: 400 });
    }

    await ensureFeedbackMigration();
    const current = await redis.hget<FeedbackThread>(DB_KEYS.feedbackThreads, user.id);
    const message: FeedbackMessage = {
      id: `msg_${randomUUID()}`,
      userId: user.id,
      userName: user.name,
      userEmail: user.email,
      userAvatar: user.avatar,
      content: content.trim(),
      timestamp: Date.now(),
      sender: 'user',
    };
    const thread: FeedbackThread = current
      ? { ...current, userName: user.name, userEmail: user.email, userAvatar: user.avatar, messages: [...current.messages, message].slice(-MAX_THREAD_MESSAGES) }
      : {
        userId: user.id,
        userName: user.name,
        userEmail: user.email,
        userAvatar: user.avatar,
        pinned: false,
        messages: [message],
      };

    await redis.hset(DB_KEYS.feedbackThreads, { [user.id]: thread });
    return NextResponse.json({ success: true, thread });
  } catch (error) {
    console.error('Could not save user feedback:', error);
    return NextResponse.json({ success: false, error: 'Feedback is temporarily unavailable.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    if (!isSameOriginRequest(request)) return NextResponse.json({ success: false, error: 'Cross-origin feedback updates are not allowed.' }, { status: 403 });
    const user = await getSessionUser(request);
    if (!isStudioAdminSession(user)) {
      return NextResponse.json({ success: false, error: 'Founder authentication required.' }, { status: 401 });
    }
    if (!redis) return NextResponse.json({ success: false, error: 'Database is not configured.' }, { status: 503 });
    if (Number(request.headers.get('content-length') || 0) > 2 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: 'Feedback update payload is too large.' }, { status: 413 });
    }

    let body: unknown;
    try { body = await request.json(); } catch { return NextResponse.json({ success: false, error: 'Invalid feedback update.' }, { status: 400 }); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid feedback thread data.' }, { status: 400 });
    }
    const payload = body as Record<string, unknown>;
    if (
      !Array.isArray(payload.threads) || payload.threads.length > MAX_THREADS || !payload.threads.every(validThread)
      || !Array.isArray(payload.deletedUserIds) || payload.deletedUserIds.length > MAX_THREADS
      || !payload.deletedUserIds.every((userId: unknown) => typeof userId === 'string' && userId.length <= 128)
    ) {
      return NextResponse.json({ success: false, error: 'Invalid feedback thread data.' }, { status: 400 });
    }

    await ensureFeedbackMigration();
    const nextThreads = Object.fromEntries(payload.threads.map((thread: FeedbackThread) => [thread.userId, thread]));
    const updatePromise = Object.keys(nextThreads).length
      ? redis.hset(DB_KEYS.feedbackThreads, nextThreads)
      : Promise.resolve(0);
    const deletedUserIds = payload.deletedUserIds as string[];
    const deletePromise = deletedUserIds.length
      ? redis.hdel(DB_KEYS.feedbackThreads, ...deletedUserIds)
      : Promise.resolve(0);
    await Promise.all([updatePromise, deletePromise]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Could not update feedback threads:', error);
    return NextResponse.json({ success: false, error: 'Feedback is temporarily unavailable.' }, { status: 500 });
  }
}
