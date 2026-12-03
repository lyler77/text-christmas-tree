import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createOwnerToken,
  createPublicId,
  hashOwnerToken,
  verifyOwnerToken,
  hashRateLimitKey
} from '../src/security.js';

test('creates high-entropy URL-safe access tokens', () => {
  const token = createOwnerToken();
  assert.match(token, /^[A-Za-z0-9_-]{40,}$/);
});

test('hashes and verifies access tokens without storing plaintext', () => {
  const token = createOwnerToken();
  const hash = hashOwnerToken(token);
  assert.notEqual(hash, token);
  assert.equal(hash.length, 64);
  assert.equal(verifyOwnerToken(token, hash), true);
  assert.equal(verifyOwnerToken('wrong-token', hash), false);
});

test('creates compact public identifiers', () => {
  const id = createPublicId();
  assert.match(id, /^[A-Za-z0-9_-]{10,}$/);
});

test('rate-limit keys are stable but secret-specific', () => {
  assert.equal(hashRateLimitKey('client-a', 'secret'), hashRateLimitKey('client-a', 'secret'));
  assert.notEqual(hashRateLimitKey('client-a', 'secret'), hashRateLimitKey('client-a', 'other'));
});
