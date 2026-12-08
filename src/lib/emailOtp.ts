import { createHash } from 'node:crypto';
import { DB_KEYS, redis } from '@/lib/db';

const OTP_TTL_SECONDS = 5 * 60;

function hashOtp(otp: string): string {
  return createHash('sha256').update(otp).digest('hex');
}

export async function storeEmailOtp(
  email: string,
  purpose: 'signup' | 'change_password',
  otp: string,
): Promise<void> {
  if (!redis) throw new Error('Redis is required for email verification.');
  await redis.set(DB_KEYS.emailOtp(purpose, email), hashOtp(otp), { ex: OTP_TTL_SECONDS });
}

export async function clearEmailOtp(
  email: string,
  purpose: 'signup' | 'change_password',
  otp: string,
): Promise<void> {
  if (!redis) throw new Error('Redis is required for email verification.');
  const script = `
    local stored = redis.call('GET', KEYS[1])
    if stored and stored == ARGV[1] then
      redis.call('DEL', KEYS[1])
      return 1
    end
    return 0
  `;
  await redis.eval<string[], number>(script, [DB_KEYS.emailOtp(purpose, email)], [hashOtp(otp)]);
}

export async function verifyAndConsumeEmailOtp(
  email: string,
  purpose: 'signup' | 'change_password',
  otp: string,
): Promise<boolean> {
  if (!redis) throw new Error('Redis is required for email verification.');

  const script = `
    local stored = redis.call('GET', KEYS[1])
    if stored and stored == ARGV[1] then
      redis.call('DEL', KEYS[1])
      return 1
    end
    return 0
  `;
  const result = await redis.eval<string[], number>(script, [DB_KEYS.emailOtp(purpose, email)], [hashOtp(otp)]);
  return result === 1;
}
