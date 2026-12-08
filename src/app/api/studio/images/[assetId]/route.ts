import { NextResponse } from 'next/server';
import { DB_KEYS, redis } from '@/lib/db';

export const dynamic = 'force-dynamic';

const UUID_PATTERN = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;

export async function GET(_request: Request, { params }: { params: Promise<{ assetId: string }> }) {
  try {
    const { assetId } = await params;
    if (!UUID_PATTERN.test(assetId) || !redis) return new Response('Not found', { status: 404 });

    const encodedImage = await redis.get<string>(DB_KEYS.studioImage(assetId));
    const match = encodedImage && /^data:image\/(jpeg|png|webp|gif);base64,([a-z0-9+/]+=*)$/i.exec(encodedImage);
    if (!match) return new Response('Not found', { status: 404 });

    return new Response(Buffer.from(match[2], 'base64'), {
      headers: {
        'Content-Type': `image/${match[1].toLowerCase()}`,
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable',
      },
    });
  } catch (error) {
    console.error('Failed to load studio image:', error);
    return NextResponse.json({ success: false, error: 'Image is temporarily unavailable.' }, { status: 500 });
  }
}
