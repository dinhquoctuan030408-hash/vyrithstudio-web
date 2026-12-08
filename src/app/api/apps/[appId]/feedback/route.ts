import { randomInt, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { STUDIO_CONFIG } from '@/data/config';
import { getSessionUser } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';
import { checkRateLimit, createRateLimitKey, getClientAddress, isSameOriginRequest } from '@/lib/rateLimit';

const MAX_REVIEWS = 100;
const MAX_REVIEW_LENGTH = 2000;

interface AppReview {
  id: string;
  appId: string;
  authorId: string;
  authorName: string;
  rating: number;
  content: string;
  createdAt: number;
}

function isAppReview(value: unknown): value is AppReview {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const review = value as Partial<AppReview>;
  return typeof review.id === 'string'
    && typeof review.appId === 'string'
    && typeof review.authorId === 'string'
    && typeof review.authorName === 'string'
    && Number.isInteger(review.rating)
    && Number(review.rating) >= 1
    && Number(review.rating) <= 5
    && typeof review.content === 'string'
    && typeof review.createdAt === 'number'
    && Number.isFinite(review.createdAt);
}

async function appExists(appId: string): Promise<boolean> {
  if (!appId || appId.length > 128) return false;
  const cloudApps = redis ? await redis.get<unknown>(DB_KEYS.apps) : null;
  const apps = Array.isArray(cloudApps) ? cloudApps : STUDIO_CONFIG.activeApps;
  return apps.some((app) => (
    !!app
    && typeof app === 'object'
    && !Array.isArray(app)
    && (app as { id?: unknown }).id === appId
  ));
}

function reviewSummary(reviews: AppReview[]) {
  return {
    reviews,
    count: reviews.length,
    average: reviews.length
      ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length
      : 0,
  };
}

async function readReviews(appId: string): Promise<AppReview[]> {
  if (!redis) throw new Error('Review storage is unavailable.');
  const records = await redis.lrange<unknown>(DB_KEYS.appFeedback(appId), 0, MAX_REVIEWS - 1);
  return records.filter((record): record is AppReview => isAppReview(record) && record.appId === appId);
}

export async function GET(_request: Request, { params }: { params: Promise<{ appId: string }> }) {
  try {
    const { appId } = await params;
    if (!await appExists(appId)) return NextResponse.json({ success: false, error: 'Application not found.' }, { status: 404 });
    if (!redis) return NextResponse.json({ success: false, error: 'App feedback is temporarily unavailable.' }, { status: 503 });
    const reviews = await readReviews(appId);
    return NextResponse.json({ success: true, ...reviewSummary(reviews) }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('Failed to load app feedback:', error);
    return NextResponse.json({ success: false, error: 'App feedback is temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: Promise<{ appId: string }> }) {
  try {
    if (!isSameOriginRequest(request)) {
      return NextResponse.json({ success: false, error: 'Cross-origin feedback requests are not allowed.' }, { status: 403 });
    }
    if (Number(request.headers.get('content-length') || 0) > 10_000) {
      return NextResponse.json({ success: false, error: 'Feedback is too large to submit.' }, { status: 413 });
    }
    const { appId } = await params;
    if (!await appExists(appId)) return NextResponse.json({ success: false, error: 'Application not found.' }, { status: 404 });
    if (!redis) return NextResponse.json({ success: false, error: 'App feedback is temporarily unavailable.' }, { status: 503 });

    const user = await getSessionUser(request);
    const address = getClientAddress(request) || 'unknown';
    const limits = await Promise.all([
      checkRateLimit(createRateLimitKey('app-feedback:address', address), 10, 60 * 60),
      user
        ? checkRateLimit(createRateLimitKey('app-feedback:user', user.uid), 30, 60 * 60)
        : Promise.resolve({ allowed: true, retryAfter: 0 }),
    ]);
    const blockedLimit = limits.find((limit) => !limit.allowed);
    if (blockedLimit) {
      return NextResponse.json(
        { success: false, error: `Too many feedback submissions. Try again in ${blockedLimit.retryAfter} seconds.` },
        { status: 429, headers: { 'Retry-After': String(blockedLimit.retryAfter) } },
      );
    }

    let payload: unknown;
    try {
      payload = await request.json();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid feedback.' }, { status: 400 });
    }
    const content = payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).content
      : null;
    const rating = payload && typeof payload === 'object' && !Array.isArray(payload)
      ? (payload as Record<string, unknown>).rating
      : null;
    if (typeof content !== 'string' || !content.trim() || content.trim().length > MAX_REVIEW_LENGTH) {
      return NextResponse.json({ success: false, error: 'Write feedback between 1 and 2,000 characters.' }, { status: 400 });
    }
    if (!Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5) {
      return NextResponse.json({ success: false, error: 'Choose a rating from 1 to 5 stars.' }, { status: 400 });
    }

    const review: AppReview = {
      id: randomUUID(),
      appId,
      authorId: user?.uid || `guest-${randomUUID()}`,
      authorName: user?.name || `Guest${randomInt(100000, 1000000)}`,
      rating: Number(rating),
      content: content.trim(),
      createdAt: Date.now(),
    };
    const key = DB_KEYS.appFeedback(appId);
    await redis.pipeline().lpush(key, review).ltrim(key, 0, MAX_REVIEWS - 1).exec();
    const reviews = await readReviews(appId);
    return NextResponse.json({ success: true, ...reviewSummary(reviews) }, { status: 201 });
  } catch (error) {
    console.error('Failed to submit app feedback:', error);
    return NextResponse.json({ success: false, error: 'Your feedback could not be submitted.' }, { status: 500 });
  }
}
