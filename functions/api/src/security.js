import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export function createOwnerToken() {
  return randomBytes(32).toString('base64url');
}

export function createPublicId() {
  return randomBytes(9).toString('base64url');
}

export function hashOwnerToken(token) {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function verifyOwnerToken(token, storedHash) {
  if (typeof token !== 'string' || typeof storedHash !== 'string') return false;
  const actual = Buffer.from(hashOwnerToken(token), 'hex');
  const expected = Buffer.from(storedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function hashRateLimitKey(value, secret) {
  if (!secret) throw new Error('RATE_LIMIT_SECRET is required');
  return createHmac('sha256', secret).update(String(value)).digest('hex');
}
