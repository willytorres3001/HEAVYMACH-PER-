import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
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
