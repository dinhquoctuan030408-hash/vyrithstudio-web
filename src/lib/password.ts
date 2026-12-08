import 'server-only';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCallback);
const SCRYPT_KEY_LENGTH = 64;

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derivedKey = await scrypt(password, salt, SCRYPT_KEY_LENGTH) as Buffer;
  return `scrypt$${salt}$${derivedKey.toString('hex')}`;
}

export async function verifyPassword(password: string, storedPassword: string): Promise<boolean> {
  const [algorithm, salt, storedHash] = storedPassword.split('$');
  if (algorithm !== 'scrypt' || !salt || !/^[a-f0-9]{128}$/i.test(storedHash || '')) {
    const candidate = Buffer.from(password);
    const stored = Buffer.from(storedPassword);
    return candidate.length === stored.length && timingSafeEqual(candidate, stored);
  }

  const derivedKey = await scrypt(password, salt, SCRYPT_KEY_LENGTH) as Buffer;
  return timingSafeEqual(derivedKey, Buffer.from(storedHash, 'hex'));
}

export function isPasswordHash(value: string): boolean {
  return value.startsWith('scrypt$');
}
