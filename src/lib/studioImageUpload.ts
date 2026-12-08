const MAX_STUDIO_IMAGE_BYTES = 3 * 1024 * 1024;
const ALLOWED_STUDIO_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);

export async function uploadStudioImage(file: File): Promise<string> {
  if (!ALLOWED_STUDIO_IMAGE_TYPES.has(file.type)) {
    throw new Error('Choose a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_STUDIO_IMAGE_BYTES) {
    throw new Error('Images must be 3 MB or smaller.');
  }

  const formData = new FormData();
  formData.append('image', file);
  const response = await fetch('/api/studio/images', { method: 'POST', body: formData });
  const result: unknown = await response.json();
  if (!response.ok || !result || typeof result !== 'object' || !('url' in result) || typeof result.url !== 'string') {
    const message = result && typeof result === 'object' && 'error' in result && typeof result.error === 'string'
      ? result.error
      : 'Could not upload this image.';
    throw new Error(message);
  }
  return result.url;
}
