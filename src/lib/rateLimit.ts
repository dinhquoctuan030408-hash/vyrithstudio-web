import { DB_KEYS, redis } from '@/lib/db';

const memoryRateLimits = new Map<string, { count: number; resetAt: number }>();
let memoryRateLimitRequests = 0;
const RATE_LIMIT_SCRIPT = `
  local count = redis.call('INCR', KEYS[1])
  if count == 1 then redis.call('EXPIRE', KEYS[1], ARGV[1]) end
  return count
`;

export async function checkRateLimit(
  key: string,
  maxAttempts = 5,
  windowSeconds = 60,
): Promise<{ allowed: boolean; retryAfter: number }> {
  if (redis) {
    const count = await redis.eval<[string], number>(RATE_LIMIT_SCRIPT, [key], [String(windowSeconds)]);

    if (count <= maxAttempts) return { allowed: true, retryAfter: 0 };

    const ttl = await redis.ttl(key);
    return { allowed: false, retryAfter: Math.max(ttl, 1) };
  }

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
