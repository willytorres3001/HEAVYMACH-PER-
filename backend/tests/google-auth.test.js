import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { Router } from 'express';
import { createApp } from '../src/app.js';
import { createAuthRouter } from '../src/routes/auth.routes.js';
import { createAuthenticate } from '../src/middlewares/auth.middleware.js';
import { authorizeRoles } from '../src/middlewares/authorize.middleware.js';
import { createAuthService } from '../src/services/auth.service.js';
import { signAccessToken, verifyAccessToken } from '../src/utils/jwt.js';
import { verifyGoogleIdentity } from '../src/utils/googleIdentity.js';

const audience = 'heavy-mach-test.apps.googleusercontent.com';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const client = new OAuth2Client();
client.getFederatedSignonCertsAsync = async () => ({ certs: { fixture: publicKey.export({ type: 'spki', format: 'pem' }) } });
const claims = { sub: 'google-account-a', email: 'client@example.test', email_verified: true, given_name: 'Diana', family_name: 'Soto' };
function idToken(payload = {}, options = {}) {
  return jwt.sign({ ...claims, ...payload }, privateKey, {
    algorithm: 'RS256', keyid: 'fixture', audience, issuer: 'https://accounts.google.com', expiresIn: 300, ...options,
  });
}

test('Google verification checks signature, audience, issuer, expiry, and verified email', async () => {
  const verify = (token) => verifyGoogleIdentity(token, { audience, client });
  assert.deepEqual(await verify(idToken()), { subject: claims.sub, email: claims.email, firstName: 'Diana', lastName: 'Soto' });
  const [header, body, signature] = idToken().split('.');
  const modified = [header, body, (signature[0] === 'a' ? 'b' : 'a') + signature.slice(1)].join('.');
  for (const invalid of [modified, idToken({}, { audience: 'wrong' }), idToken({}, { issuer: 'other' }),
    idToken({}, { expiresIn: -30 }), idToken({ email_verified: false })]) {
    await assert.rejects(verify(invalid), { statusCode: 401 });
  }
  await assert.rejects(verifyGoogleIdentity(idToken(), { audience: '' }), { statusCode: 503 });
});

function harness(users = []) {
  const secret = randomBytes(32).toString('hex');
  const model = {
    async init() {},
    findById: async (id) => users.find((user) => user._id === id),
    findOne(filter) {
      const find = async () => users.find((user) => Object.entries(filter).every(([k, v]) => user[k] === v));
      return { select: find, then: (ok, fail) => find().then(ok, fail) };
    },
    async create(user) {
      if (users.some((existing) => existing.email === user.email || existing.googleSubject === user.googleSubject)) {
        throw Object.assign(new Error('Duplicate identity'), { code: 11000 });
      }
      const created = { ...user, _id: randomBytes(12).toString('hex'), async save() {} };
      users.push(created);
      return created;
    },
  };
  const service = createAuthService({
    UserModel: model, bcryptRounds: 8,
    googleVerifier: (token) => verifyGoogleIdentity(token, { audience, client }),
    tokenSigner: (user) => signAccessToken(user, { secret }),
    tokenExpiry: () => 3600,
  });
  const authenticate = createAuthenticate({ UserModel: model, verifyToken: (token) => verifyAccessToken(token, { secret }) });
  const api = Router();
  api.use('/auth', createAuthRouter({ service, authenticate }));
  api.get('/client', authenticate, authorizeRoles('CLIENT'), (_req, res) => res.sendStatus(204));
  api.get('/admin', authenticate, authorizeRoles('ADMIN'), (_req, res) => res.sendStatus(204));
  return request(createApp({ apiRoutes: api }));
}

test('Google creates one CLIENT, signs a HeavyMach JWT, supports /me, and enforces roles', async () => {
  const users = [];
  const api = harness(users);
  const token = idToken();
  const exchange = () => api.post('/api/auth/google').send({ idToken: token });
  const logins = await Promise.all([exchange(), exchange()]);
  assert.equal(users.length, 1);
  for (const result of logins) {
    assert.equal(result.status, 200);
    assert.equal(result.headers['cache-control'], 'no-store');
    assert.equal(result.body.data.user.role, 'CLIENT');
    assert.equal(result.body.data.user._id, users[0]._id);
    assert.equal(result.body.data.user.googleSubject, undefined);
  }
  const auth = 'Bearer ' + logins[0].body.data.accessToken;
  assert.equal((await api.get('/api/auth/me').set('Authorization', auth)).body.data.role, 'CLIENT');
  assert.equal((await api.get('/api/client').set('Authorization', auth)).status, 204);
  assert.equal((await api.get('/api/admin').set('Authorization', auth)).status, 403);
  assert.equal((await api.post('/api/auth/google').send({ idToken: token, role: 'ADMIN' })).status, 422);
  assert.equal((await api.post('/api/auth/google').send({ idToken: idToken({ sub: 'different-google-account' }) })).status, 409);
  users[0].active = false;
  assert.equal((await exchange()).status, 403);
});

test('matching email never links a password account or grants its role', async () => {
  for (const role of ['ADMIN', 'STAFF', 'CLIENT']) {
    const existing = { email: claims.email, role, active: true };
    const users = [existing];
    const api = harness(users);
    const result = await api.post('/api/auth/google').send({ idToken: idToken() });
    assert.equal(result.status, 409);
    assert.equal(users.length, 1);
    assert.equal(existing.googleSubject, undefined);
  }
});
