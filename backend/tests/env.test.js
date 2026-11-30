import test from 'node:test';
import assert from 'node:assert/strict';
import { loadEnv } from '../src/config/env.js';

const base = { NODE_ENV: 'test', MONGODB_URI: 'mongodb://localhost/test' };
test('environment test config accepts no production JWT secret and sets safe auth defaults', () => {
  const env = loadEnv(base);
  assert.equal(env.JWT_EXPIRES_IN, '1h');
  assert.equal(env.JWT_ISSUER, 'heavymach-backend');
  assert.equal(env.JWT_AUDIENCE, 'heavymach-api');
  assert.equal(env.BCRYPT_ROUNDS, 12);
});
test('environment requires a strong JWT secret outside test and rejects short secrets', () => {
  assert.throws(() => loadEnv({ ...base, NODE_ENV: 'development' }), /JWT_SECRET es obligatorio/);
  assert.throws(() => loadEnv({ ...base, JWT_SECRET: 'short' }), /32 bytes/);
  assert.equal(loadEnv({ ...base, JWT_SECRET: 'test-only-secret-with-at-least-32-bytes-123456' }).JWT_SECRET.length > 32, true);
});
