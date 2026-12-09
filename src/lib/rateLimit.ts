import { DB_KEYS, redis } from '@/lib/db';

const memoryRateLimits = new Map<string, { count: number; resetAt: number }>();
let memoryRateLimitRequests = 0;
let warnedReadOnlySearchFallback = false;

async function incrementRedisWindow(key: string, windowSeconds: number): Promise<{ count: number; ttl: number }> {
  if (!redis) throw new Error('Redis is not configured.');

  let count = await redis.incr(key);
  let ttl = await redis.ttl(key);

  if (ttl === -1) {
    await redis.expire(key, windowSeconds);
    ttl = await redis.ttl(key);
  }

  if (ttl === -2) {
    const recreated = await redis.set(key, '1', { nx: true, ex: windowSeconds });
    if (recreated) {
      count = 1;
      ttl = windowSeconds;
    } else {
      count = await redis.incr(key);
      ttl = await redis.ttl(key);
      if (ttl === -1) {
        await redis.expire(key, windowSeconds);
        ttl = await redis.ttl(key);
      }
    }
  }

  if (ttl < 0) throw new Error('Could not establish a rate-limit window.');
  return { count, ttl };
}

function checkMemoryRateLimit(
  key: string,
  maxAttempts: number,
  windowSeconds: number,
): { allowed: boolean; retryAfter: number } {
  const now = Date.now();
  const current = memoryRateLimits.get(key);
  const entry = !current || current.resetAt <= now
    ? { count: 0, resetAt: now + windowSeconds * 1000 }
    : current;
  entry.count = Math.min(entry.count + 1, maxAttempts + 1);
  memoryRateLimits.set(key, entry);

  memoryRateLimitRequests += 1;
  if (memoryRateLimitRequests % 100 === 0) {
    for (const [storedKey, storedEntry] of memoryRateLimits) {
      if (storedEntry.resetAt <= now) memoryRateLimits.delete(storedKey);
    }
  }

  return entry.count <= maxAttempts
    ? { allowed: true, retryAfter: 0 }
    : { allowed: false, retryAfter: Math.max(Math.ceil((entry.resetAt - now) / 1000), 1) };
}

export async function checkRateLimit(
  key: string,
  maxAttempts = 5,
  windowSeconds = 60,
  options: { allowProcessLocalFallback?: boolean } = {},
): Promise<{ allowed: boolean; retryAfter: number }> {
  if (!redis) return checkMemoryRateLimit(key, maxAttempts, windowSeconds);

  try {
    const { count, ttl } = await incrementRedisWindow(key, windowSeconds);
    if (count <= maxAttempts) return { allowed: true, retryAfter: 0 };
    return { allowed: false, retryAfter: Math.max(ttl, 1) };
  } catch (error) {
    const isPermissionError = error instanceof Error && /NOPERM|no permissions/i.test(error.message);
    if (!options.allowProcessLocalFallback || !isPermissionError) throw error;

    if (!warnedReadOnlySearchFallback) {
      console.error('Redis denies rate-limit writes; public search is using process-local limits. Grant INCR and EXPIRE permissions for shared limits.');
      warnedReadOnlySearchFallback = true;
    }
    return checkMemoryRateLimit(key, maxAttempts, windowSeconds);
  }
}

export function createRateLimitKey(scope: string, value: string): string {
  return DB_KEYS.rateLimit(scope, value);
}

export function getClientAddress(request: Request): string | null {
  const directAddress = request.headers.get('x-real-ip')?.trim();
  if (directAddress) return directAddress.slice(0, 128);

  const forwardedAddress = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return forwardedAddress ? forwardedAddress.slice(0, 128) : null;
}

export function isSameOriginRequest(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
