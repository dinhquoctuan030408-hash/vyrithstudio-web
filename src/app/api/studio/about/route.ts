import { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';
import { AboutUsContent, DEFAULT_ABOUT_US_CONTENT } from '@/data/config';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';

const MAX_CONTENT_BYTES = 5 * 1024 * 1024;

export async function GET() {
  try {
    const content = redis ? await redis.get<AboutUsContent>(DB_KEYS.aboutUs) : null;
    const aboutUs = { ...DEFAULT_ABOUT_US_CONTENT, ...(content || {}) };
    if (aboutUs.founderAvatar === '/icons/avatar-founder.svg') aboutUs.founderAvatar = DEFAULT_ABOUT_US_CONTENT.founderAvatar;
    return NextResponse.json({ success: true, aboutUs }, {
      headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=60' },
    });
  } catch (error) {
    console.error('Could not read About Us content:', error);
    return NextResponse.json({ success: false, error: 'About Us content is temporarily unavailable.' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!isStudioAdminSession(user)) {
      return NextResponse.json({ success: false, error: 'Founder authentication required.' }, { status: 401 });
    }
    if (!redis) return NextResponse.json({ success: false, error: 'Database is not configured.' }, { status: 503 });
    if (Number(request.headers.get('content-length') || 0) > MAX_CONTENT_BYTES) {
      return NextResponse.json({ success: false, error: 'About Us content payload is too large.' }, { status: 413 });
    }

    const body = await request.json();
    const submitted = body?.aboutUs;
    if (!submitted || typeof submitted !== 'object' || Array.isArray(submitted)) {
      return NextResponse.json({ success: false, error: 'Invalid About Us content.' }, { status: 400 });
    }

    const content = {} as AboutUsContent;
    for (const key of Object.keys(DEFAULT_ABOUT_US_CONTENT) as (keyof AboutUsContent)[]) {
      const value = submitted[key];
      const maxLength = key === 'founderBio' ? 2000 : key === 'founderAvatar' ? 4 * 1024 * 1024 : 500;
      if (typeof value !== 'string' || value.length > maxLength) {
        return NextResponse.json({ success: false, error: `Invalid About Us field: ${key}.` }, { status: 400 });
      }
      content[key] = value.trim();
    }

    for (const key of ['discordUrl', 'facebookUrl', 'tiktokUrl'] as const) {
      try {
        if (new URL(content[key]).protocol !== 'https:') throw new Error('HTTPS required');
      } catch {
        return NextResponse.json({ success: false, error: `A secure HTTPS URL is required for ${key}.` }, { status: 400 });
      }
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(content.founderEmail)) {
      return NextResponse.json({ success: false, error: 'A valid founder email is required.' }, { status: 400 });
    }
    if (content.founderAvatar && !(
      (content.founderAvatar.startsWith('/') && !content.founderAvatar.startsWith('//'))
      || content.founderAvatar.startsWith('https://')
      || /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(content.founderAvatar)
    )) {
      return NextResponse.json({ success: false, error: 'Founder avatar must be a safe image URL.' }, { status: 400 });
    }

    await redis.set(DB_KEYS.aboutUs, content);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Could not save About Us content:', error);
    return NextResponse.json({ success: false, error: 'About Us content is temporarily unavailable.' }, { status: 500 });
  }
}
