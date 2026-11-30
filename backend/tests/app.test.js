import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { Router } from 'express';
import { createApp } from '../src/app.js';

const app = createApp({ frontendUrl: 'http://localhost:3000' });

test('GET /api/health reports database unavailable without a MongoDB connection', async () => {
  const response = await request(app).get('/api/health');
  assert.equal(response.status, 503);
  assert.equal(response.body.success, false);
  assert.equal(response.body.data.database, 'disconnected');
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
