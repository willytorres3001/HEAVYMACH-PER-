import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { Router } from 'express';
import { createApp } from '../src/app.js';
import healthRoutes from '../src/routes/health.routes.js';

const app = createApp({ frontendUrl: 'http://localhost:3000' });

test('GET /api/health reports database unavailable without a MongoDB connection', async () => {
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 503);
  assert.equal(response.body.success, false);
  assert.equal(response.body.data.database, 'disconnected');
});

test('health checks bypass the global limiter and do not consume API quota', async () => {
  const routes = Router();
  routes.use(healthRoutes);
  routes.get('/limited', (_req, res) => res.sendStatus(204));
  const limitedApp = createApp({ apiRoutes: routes, globalRateLimitOptions: { limit: 2, windowMs: 60_000 } });

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const health = await request(limitedApp).get('/api/health');
    assert.notEqual(health.status, 429);
    assert.equal(health.status, 503);
  }
  assert.equal((await request(limitedApp).get('/api/limited')).status, 204);
  assert.equal((await request(limitedApp).get('/api/limited')).status, 204);
  assert.equal((await request(limitedApp).get('/api/limited')).status, 429);
});

test('global rate limit ignores spoofed forwarded IP headers outside the trusted Render proxy', async () => {
  const routes = Router();
  routes.get('/limited', (_req, res) => res.sendStatus(204));
  const limitedApp = createApp({ apiRoutes: routes, globalRateLimitOptions: { limit: 2, windowMs: 60_000 } });

  assert.equal(limitedApp.get('trust proxy'), false);
  assert.equal((await request(limitedApp).get('/api/limited').set('X-Forwarded-For', '198.51.100.1')).status, 204);
  assert.equal((await request(limitedApp).get('/api/limited').set('X-Forwarded-For', '203.0.113.8')).status, 204);
  assert.equal((await request(limitedApp).get('/api/limited').set('X-Forwarded-For', '192.0.2.99')).status, 429);
});

test('unknown API routes return the standard 404 error response', async () => {
  const response = await request(app).get('/api/route-that-does-not-exist');
  assert.equal(response.status, 404);
  assert.equal(response.body.success, false);
  assert.match(response.body.message, /Ruta no encontrada/);
});

test('MongoDB errors are sanitized and validation failures map to 422', async () => {
  const routes = Router();
  routes.get('/database-error', (_req, _res, next) => next(Object.assign(new Error('secret connection detail'), { name: 'MongoServerError' })));
  routes.get('/duplicate-error', (_req, _res, next) => next(Object.assign(new Error('duplicate detail'), { code: 11000 })));
  routes.get('/validation-error', (_req, _res, next) => next(Object.assign(new Error('validation detail'), { name: 'ValidationError', errors: { name: { message: 'Nombre inválido.' } } })));
  const isolated = createApp({ apiRoutes: routes });
  const database = await request(isolated).get('/api/database-error');
  assert.equal(database.status, 500); assert.equal(database.body.message, 'Error interno del servidor.');
  const duplicate = await request(isolated).get('/api/duplicate-error');
  assert.equal(duplicate.status, 409); assert.equal(duplicate.body.message.includes('duplicate detail'), false);
  const validation = await request(isolated).get('/api/validation-error');
  assert.equal(validation.status, 422); assert.deepEqual(validation.body.errors.name, ['Nombre inválido.']);
});
