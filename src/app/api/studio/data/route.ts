import { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';
import { AppItem, DashboardContent, UpcomingProject } from '@/data/config';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';

export const dynamic = 'force-dynamic';

const MAX_STUDIO_REQUEST_BYTES = 5 * 1024 * 1024;

function isDashboardContent(value: unknown): value is DashboardContent {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const dashboard = value as Record<string, unknown>;
  const textFields = [
    'heroKicker',
    'heroTitle',
    'heroDescription',
    'appsHeading',
    'appsDescription',
    'projectsHeading',
    'projectsDescription',
    'achievementsHeading',
    'achievementsDescription',
  ];
  if (!textFields.every((field) => typeof dashboard[field] === 'string')) return false;
  if (!Array.isArray(dashboard.achievements) || dashboard.achievements.length > 100) return false;
  return dashboard.achievements.every((item) => (
    !!item
    && typeof item === 'object'
    && !Array.isArray(item)
    && ['id', 'title', 'description', 'metric'].every((field) => (
      typeof (item as Record<string, unknown>)[field] === 'string'
    ))
  ));
}

async function readBoundedBody(request: Request): Promise<string | null> {
  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_STUDIO_REQUEST_BYTES) return null;

  const reader = request.body?.getReader();
  if (!reader) return '';

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_STUDIO_REQUEST_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(body);
}

export async function GET(request: Request) {
  try {
    if (redis) {
      const [cloudProjects, cloudApps, dashboard, legacyTimestamps, timestampsHash] = await redis.pipeline()
        .get<UpcomingProject[]>(DB_KEYS.projects)
        .get<AppItem[]>(DB_KEYS.apps)
        .get<DashboardContent>(DB_KEYS.dashboard)
        .get<Record<string, number>>(DB_KEYS.legacyMetaTimestamps)
        .hgetall<Record<string, number>>(DB_KEYS.metaTimestamps)
        .exec();

      return NextResponse.json({
        success: true,
        isCloudConnected: true,
        projects: cloudProjects || null,
        apps: cloudApps || null,
        dashboard: dashboard || null,
        feedbacks: null,
        timestamps: { ...(legacyTimestamps || {}), ...(timestampsHash || {}) },
      }, {
        headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' },
      });
    }

    return NextResponse.json({
      success: true,
      isCloudConnected: false,
      projects: null,
      apps: null,
      dashboard: null,
      feedbacks: null,
      timestamps: {},
    }, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error('Failed to read studio data:', error);
    return NextResponse.json({ success: false, error: 'Studio data is temporarily unavailable.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const sessionUser = await getSessionUser(req);
    if (!isStudioAdminSession(sessionUser)) {
      return NextResponse.json({ success: false, error: 'Founder authentication required.' }, { status: 401 });
    }
    const rawBody = await readBoundedBody(req);
    if (rawBody === null) {
      return NextResponse.json({ success: false, error: 'Studio data payload is too large.' }, { status: 413 });
    }

    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid JSON payload.' }, { status: 400 });
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: 'Invalid JSON payload.' }, { status: 400 });
    }
    const { type, data } = body as { type?: unknown; data?: unknown };

    if (redis) {
      if (type === 'projects') {
        if (!Array.isArray(data) || data.length > 500) {
          return NextResponse.json({ success: false, error: 'Invalid project data.' }, { status: 400 });
        }
        await redis.set(DB_KEYS.projects, data);
      } else if (type === 'apps') {
        if (!Array.isArray(data) || data.length > 500) {
          return NextResponse.json({ success: false, error: 'Invalid app data.' }, { status: 400 });
        }
        await redis.set(DB_KEYS.apps, data);
      } else if (type === 'dashboard') {
        if (!isDashboardContent(data)) {
          return NextResponse.json({ success: false, error: 'Invalid dashboard content.' }, { status: 400 });
        }
        await redis.set(DB_KEYS.dashboard, data);
      } else {
        return NextResponse.json({ success: false, error: 'Unknown studio data type.' }, { status: 400 });
      }

      const now = Date.now();
      await redis.hset(DB_KEYS.metaTimestamps, { [type]: now });
      return NextResponse.json({ success: true, cloudSaved: true, timestamp: now });
    }

    return NextResponse.json({ success: false, error: 'Database is not configured.' }, { status: 503 });
  } catch (error) {
    console.error('Failed to save studio data:', error);
    return NextResponse.json({ success: false, error: 'Studio data is temporarily unavailable.' }, { status: 500 });
  }
}