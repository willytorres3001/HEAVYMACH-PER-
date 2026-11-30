import test from 'node:test';
import assert from 'node:assert/strict';
import jwt from 'jsonwebtoken';
import { signAccessToken, verifyAccessToken, expirySeconds, getTokenExpirySeconds } from '../src/utils/jwt.js';

const secret = 'test-only-secret-with-at-least-32-bytes-123456';
const config = { secret, expiresIn: '1h', issuer: 'test-issuer', audience: 'test-audience' };
const user = { _id: '507f1f77bcf86cd799439011', role: 'CLIENT', email: 'private@example.com', phone: '999999999' };

test('JWT contains only minimal claims and verifies against fixed configuration', () => {
  const token = signAccessToken(user, config);
  const claims = verifyAccessToken(token, config);
  assert.equal(claims.sub, user._id);
  assert.equal(claims.role, 'CLIENT');
  assert.equal(claims.iss, config.issuer);
  assert.equal(claims.aud, config.audience);
  assert.ok(claims.exp > claims.iat);
  assert.equal(JSON.stringify(claims).includes(user.email), false);
  assert.equal(JSON.stringify(claims).includes(user.phone), false);
  assert.equal(expirySeconds('1h'), 3600);
  assert.equal(getTokenExpirySeconds({ ...config, expiresIn: '15m' }), 900);
});

test('JWT rejects bad signature, issuer, audience, expiry and non-HS256 algorithms', () => {
  const token = signAccessToken(user, config);
  assert.throws(() => verifyAccessToken(token, { ...config, secret: 'another-test-secret-with-at-least-32-bytes' }));
  assert.throws(() => verifyAccessToken(token, { ...config, issuer: 'wrong-issuer' }));
  assert.throws(() => verifyAccessToken(token, { ...config, audience: 'wrong-audience' }));
  const expired = jwt.sign({ role: 'CLIENT' }, secret, { algorithm: 'HS256', expiresIn: -1, issuer: config.issuer, audience: config.audience, subject: user._id });
  const otherAlgorithm = jwt.sign({ role: 'CLIENT' }, secret, { algorithm: 'HS384', expiresIn: '1h', issuer: config.issuer, audience: config.audience, subject: user._id });
  assert.throws(() => verifyAccessToken(expired, config), /expired/i);
  assert.throws(() => verifyAccessToken(otherAlgorithm, config));
  assert.throws(() => signAccessToken(user, { ...config, secret: 'too-short' }), /32 bytes/);
});
