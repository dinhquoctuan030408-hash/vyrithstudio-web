import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSessionUser, isStudioAdminSession } from '@/lib/authSession';
import { DB_KEYS, redis } from '@/lib/db';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const MAX_MULTIPART_BYTES = MAX_IMAGE_BYTES + 64 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

async function readBoundedRequest(request: Request): Promise<ArrayBuffer | null> {
  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_MULTIPART_BYTES) return null;

  const reader = request.body?.getReader();
  if (!reader) return new ArrayBuffer(0);
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_MULTIPART_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }

  const body = new ArrayBuffer(totalBytes);
  const bodyView = new Uint8Array(body);
  let offset = 0;
  for (const chunk of chunks) {
    bodyView.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!isStudioAdminSession(user)) {
      return NextResponse.json({ success: false, error: 'Founder authentication required.' }, { status: 401 });
    }
    if (!redis) {
      return NextResponse.json({ success: false, error: 'Image storage is unavailable.' }, { status: 503 });
    }
    if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data;')) {
      return NextResponse.json({ success: false, error: 'Upload an image using a multipart form.' }, { status: 400 });
    }

    const body = await readBoundedRequest(request);
    if (!body) {
      return NextResponse.json({ success: false, error: 'Image upload is too large.' }, { status: 413 });
    }
    let formData: FormData;
    try {
      formData = await new Request(request.url, {
        method: 'POST',
        headers: request.headers,
        body,
      }).formData();
    } catch {
      return NextResponse.json({ success: false, error: 'Invalid image upload form.' }, { status: 400 });
    }
    const image = formData.get('image');
    if (!(image instanceof File) || !ALLOWED_IMAGE_TYPES.has(image.type)) {
      return NextResponse.json({ success: false, error: 'Choose a JPG, PNG, WebP, or GIF image.' }, { status: 400 });
    }
    if (image.size > MAX_IMAGE_BYTES) {
      return NextResponse.json({ success: false, error: 'Images must be 3 MB or smaller.' }, { status: 413 });
    }

    const assetId = randomUUID();
    const encodedImage = `data:${image.type};base64,${Buffer.from(await image.arrayBuffer()).toString('base64')}`;
    await redis.set(DB_KEYS.studioImage(assetId), encodedImage);
    return NextResponse.json({ success: true, url: `/api/studio/images/${assetId}` });
  } catch (error) {
    console.error('Failed to upload studio image:', error);
    return NextResponse.json({ success: false, error: 'Image upload failed. Please try again.' }, { status: 500 });
  }
}
