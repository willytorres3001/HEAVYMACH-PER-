import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { Router } from 'express';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createAuthService } from '../src/services/auth.service.js';
import { createAuthRouter } from '../src/routes/auth.routes.js';
import { createAuthenticate } from '../src/middlewares/auth.middleware.js';
import { authorizeRoles } from '../src/middlewares/authorize.middleware.js';
import { createAuthRateLimiters } from '../src/middlewares/rateLimit.middleware.js';

function memoryUsers(initial = []) {
  const users = [...initial];
  const find = (filter) => users.find((user) => user.email === filter.email);
  return {
    users,
    findOne(filter) {
      const query = { select: async () => find(filter), then: (resolve, reject) => Promise.resolve(find(filter)).then(resolve, reject) };
      return query;
    },
    async create(data) {
      if (find({ email: data.email })) { const error = new Error('duplicate'); error.code = 11000; throw error; }
      const user = { _id: new mongoose.Types.ObjectId(), ...data, createdAt: new Date(), updatedAt: new Date(), async save() { return this; } };
      users.push(user);
      return user;
    },
    async findById(id) { return users.find((user) => String(user._id) === String(id)); },
  };
}

test('register persists a hash and always assigns CLIENT; duplicate and race return 409', async () => {
  const repo = memoryUsers();
  const service = createAuthService({ UserModel: repo, bcryptRounds: 8 });
  const input = { firstName: 'Luis', lastName: 'Garcia', email: ' CLIENTE@EXAMPLE.COM ', password: 'frase de prueba segura' };
  const user = await service.register(input);
  assert.equal(user.email, 'cliente@example.com');
  assert.equal(user.role, 'CLIENT');
  assert.equal(repo.users[0].active, true);
  assert.notEqual(repo.users[0].password, input.password);
  assert.equal(JSON.stringify(user).includes(repo.users[0].password), false);
  await assert.rejects(service.register(input), (error) => error.statusCode === 409);

  const raceRepo = memoryUsers();
  raceRepo.create = async () => { const error = new Error('duplicate'); error.code = 11000; throw error; };
  await assert.rejects(createAuthService({ UserModel: raceRepo, bcryptRounds: 8 }).register(input), (error) => error.statusCode === 409);
});

test('login returns same generic error for unknown email and wrong password and rejects inactive accounts', async () => {
  const repo = memoryUsers();
  const service = createAuthService({ UserModel: repo, bcryptRounds: 8, tokenSigner: () => 'test-token', tokenExpiry: () => 3600 });
  await service.register({ firstName: 'Luis', lastName: 'Garcia', email: 'luis@example.com', password: 'frase segura para pruebas' });
  const login = await service.login({ email: 'LUIS@example.com', password: 'frase segura para pruebas' });
  assert.equal(login.expiresIn, 3600);
  assert.equal(login.tokenType, 'Bearer');
  assert.equal(login.user.role, 'CLIENT');
  assert.equal('password' in login.user, false);
  await assert.rejects(service.login({ email: 'missing@example.com', password: 'wrong password' }), (error) => error.statusCode === 401 && error.message === 'Credenciales incorrectas.');
  await assert.rejects(service.login({ email: 'luis@example.com', password: 'wrong password' }), (error) => error.statusCode === 401 && error.message === 'Credenciales incorrectas.');
  repo.users[0].active = false;
  await assert.rejects(service.login({ email: 'luis@example.com', password: 'frase segura para pruebas' }), (error) => error.statusCode === 403);
});

test('HTTP register, login, strict role rejection, /me, missing and invalid bearer tokens', async () => {
  const repo = memoryUsers();
  const service = createAuthService({ UserModel: repo, bcryptRounds: 8, tokenSigner: () => 'valid-test-token', tokenExpiry: () => 3600 });
  const verifyToken = (token) => { if (token !== 'valid-test-token') throw new Error('invalid'); return { sub: String(repo.users[0]._id), iat: Math.floor(Date.now() / 1000) }; };
  const authRouter = createAuthRouter({ service, authenticate: createAuthenticate({ UserModel: repo, verifyToken }) });
  const routes = Router();
  routes.use('/auth', authRouter);
  const app = createApp({ apiRoutes: routes });
  const registered = await request(app).post('/api/auth/register').send({ firstName: 'Luis', lastName: 'Garcia', email: 'luis@example.com', password: 'frase segura para pruebas' });
  assert.equal(registered.status, 201);
  assert.equal(registered.body.data.role, 'CLIENT');
  assert.equal('password' in registered.body.data, false);
  assert.equal((await request(app).post('/api/auth/register').send({ firstName: 'Luis', lastName: 'Garcia', email: 'admin@example.com', password: 'frase segura para pruebas', role: 'ADMIN' })).status, 422);
  assert.equal((await request(app).post('/api/auth/register').send({ firstName: 'Luis', lastName: 'Garcia', email: 'bad', password: '123' })).status, 422);
  const loggedIn = await request(app).post('/api/auth/login').send({ email: 'luis@example.com', password: 'frase segura para pruebas' });
  assert.equal(loggedIn.status, 200);
  assert.equal(loggedIn.body.data.expiresIn, 3600);
  assert.equal((await request(app).get('/api/auth/me')).status, 401);
  assert.equal((await request(app).get('/api/auth/me').set('Authorization', 'Bearer broken')).status, 401);
  const me = await request(app).get('/api/auth/me').set('Authorization', 'Bearer valid-test-token');
  assert.equal(me.status, 200);
  assert.equal(me.body.data.email, 'luis@example.com');
  const meWithUntrustedId = await request(app).get('/api/auth/me?userId=507f1f77bcf86cd799439099').set('Authorization', 'Bearer valid-test-token');
  assert.equal(meWithUntrustedId.body.data.email, 'luis@example.com');
  assert.equal('password' in me.body.data, false);
});

test('authenticate observes current role and account state from repository, not the JWT claim', async () => {
  const user = { _id: new mongoose.Types.ObjectId(), firstName: 'A', lastName: 'B', email: 'a@example.com', role: 'STAFF', active: true };
  let currentUser = user;
  const middleware = createAuthenticate({ UserModel: { findById: async () => currentUser }, verifyToken: () => ({ sub: String(user._id), role: 'ADMIN', iat: Math.floor(Date.now() / 1000) }) });
  const router = Router();
  router.get('/role', middleware, authorizeRoles('ADMIN'), (_req, res) => res.sendStatus(204));
  const app = createApp({ apiRoutes: router });
  assert.equal((await request(app).get('/api/role').set('Authorization', 'Bearer token')).status, 403);
  user.active = false;
  assert.equal((await request(app).get('/api/role').set('Authorization', 'Bearer token')).status, 401);
  user.active = true;
  currentUser = null;
  assert.equal((await request(app).get('/api/role').set('Authorization', 'Bearer token')).status, 401);
  assert.equal((await request(app).get('/api/role').set('Authorization', 'Token token')).status, 401);
});

test('password change invalidates older issued-at claims and unexpected database failures are server errors', async () => {
  const user = { _id: new mongoose.Types.ObjectId(), active: true, passwordChangedAt: new Date(Date.now() + 1000) };
  const auth = createAuthenticate({ UserModel: { findById: async () => user }, verifyToken: () => ({ sub: String(user._id), iat: Math.floor(Date.now() / 1000) }) });
  const app = createApp({ apiRoutes: (() => { const router = Router(); router.get('/protected', auth, (_req, res) => res.sendStatus(204)); return router; })() });
  assert.equal((await request(app).get('/api/protected').set('Authorization', 'Bearer token')).status, 401);
  const broken = createAuthenticate({ UserModel: { findById: async () => { throw new Error('database unavailable'); } }, verifyToken: () => ({ sub: '507f1f77bcf86cd799439011', iat: 1 }) });
  const errorApp = createApp({ apiRoutes: (() => { const router = Router(); router.get('/protected', broken, (_req, res) => res.sendStatus(204)); return router; })() });
  const originalConsoleError = console.error;
  console.error = () => {};
  let response;
  try { response = await request(errorApp).get('/api/protected').set('Authorization', 'Bearer token'); }
  finally { console.error = originalConsoleError; }
  assert.equal(response.status, 500);
});

test('token version invalidates an old JWT even within the same issued-at second', async () => {
  const user = { _id: new mongoose.Types.ObjectId(), active: true, tokenVersion: 4 };
  let version = 3;
  const auth = createAuthenticate({ UserModel: { findById: async () => user }, verifyToken: () => ({ sub: String(user._id), ver: version, iat: Math.floor(Date.now() / 1000) }) });
  const router = Router(); router.get('/versioned', auth, (_req, res) => res.sendStatus(204));
  const app = createApp({ apiRoutes: router });
  assert.equal((await request(app).get('/api/versioned').set('Authorization', 'Bearer token')).status, 401);
  version = 4;
  assert.equal((await request(app).get('/api/versioned').set('Authorization', 'Bearer token')).status, 204);
});

test('role middleware distinguishes unauthenticated and forbidden requests', async () => {
  const router = Router();
  router.get('/admin', (req, _res, next) => { if (req.get('x-test-role')) req.user = { role: req.get('x-test-role') }; next(); }, authorizeRoles('ADMIN'), (_req, res) => res.sendStatus(204));
  const app = createApp({ apiRoutes: router });
  assert.equal((await request(app).get('/api/admin')).status, 401);
  assert.equal((await request(app).get('/api/admin').set('x-test-role', 'CLIENT')).status, 403);
  assert.equal((await request(app).get('/api/admin').set('x-test-role', 'ADMIN')).status, 204);
  assert.throws(() => authorizeRoles('GUEST'), /rol no reconocido/);
});

test('register and login rate limits return JSON 429 and use fresh counters per router', async () => {
  const router = Router();
  router.use('/auth', createAuthRouter({ service: { register: async () => ({}), login: async () => ({}) }, authenticate: (_req, _res, next) => next(), limiters: createAuthRateLimiters() }));
  const app = createApp({ apiRoutes: router });
  for (let attempt = 0; attempt < 5; attempt += 1) assert.equal((await request(app).post('/api/auth/register').send({})).status, 422);
  const registerLimited = await request(app).post('/api/auth/register').send({});
  assert.equal(registerLimited.status, 429);
  assert.equal(registerLimited.body.success, false);
  for (let attempt = 0; attempt < 10; attempt += 1) assert.equal((await request(app).post('/api/auth/login').send({})).status, 422);
  const loginLimited = await request(app).post('/api/auth/login').send({});
  assert.equal(loginLimited.status, 429);
  assert.equal(loginLimited.body.success, false);
});
