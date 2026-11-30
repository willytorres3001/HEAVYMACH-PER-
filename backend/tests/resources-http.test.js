import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { createResourceRouter } from '../src/routes/resource.routes.js';
import { createResourcesController } from '../src/controllers/resources.controller.js';

const auth = (req, res, next) => {
  const token = /^Bearer (admin|staff|client)$/.exec(req.get('authorization') || '')?.[1];
  if (!token) return res.status(401).json({ success: false, message: 'Autenticación requerida.' });
  req.user = { _id: `${token}-id`, role: token.toUpperCase() }; next();
};

function app() {
  const users = { list: async (query) => ({ rows: [], page: Number(query.page || 1), limit: 10, total: 0 }), updateMe: async (_id, data) => data };
  let machineCreates = 0; let categoryCreates = 0;
  const controller = createResourcesController({
    users,
    machines: { create: async (_body, _actor, options) => { machineCreates += 1; return { internal: options.admin }; } },
    categories: { create: async (body) => { categoryCreates += 1; return body; } },
  });
  return Object.assign(createApp({ apiRoutes: createResourceRouter({ controller, authenticate: auth, audit: { record: async () => ({}) } }) }), {
    counters: { get machineCreates() { return machineCreates; }, get categoryCreates() { return categoryCreates; } },
  });
}

test('admin user operations reject missing tokens and STAFF/CLIENT roles', async () => {
  const server = app();
  assert.equal((await request(server).get('/api/users')).status, 401);
  assert.equal((await request(server).get('/api/users').set('Authorization', 'Bearer staff')).status, 403);
  assert.equal((await request(server).get('/api/users').set('Authorization', 'Bearer client')).status, 403);
  const ok = await request(server).get('/api/users?page=1').set('Authorization', 'Bearer admin');
  assert.equal(ok.status, 200); assert.deepEqual(ok.body.pagination, { page: 1, limit: 10, total: 0, totalPages: 0 });
});

test('self-profile rejects role/status/email fields and accepts a whitelisted update', async () => {
  const server = app(); const headers = { Authorization: 'Bearer staff' };
  assert.equal((await request(server).patch('/api/users/me').set(headers).send({ role: 'ADMIN' })).status, 422);
  assert.equal((await request(server).patch('/api/users/me').set(headers).send({ active: false })).status, 422);
  assert.equal((await request(server).patch('/api/users/me').set(headers).send({ email: 'new@example.com' })).status, 422);
  const ok = await request(server).patch('/api/users/me').set(headers).send({ firstName: 'Elena' });
  assert.equal(ok.status, 200); assert.deepEqual(ok.body.data, { firstName: 'Elena' });
});

test('invalid optional category tokens fail closed and cannot reveal admin data', async () => {
  const server = app();
  const response = await request(server).get('/api/categories').set('Authorization', 'Bearer invalid');
  assert.equal(response.status, 401);
});

test('category creation is ADMIN-only while machine creation is available to ADMIN and STAFF', async () => {
  const server = app();
  const categoryBody = { name: 'Excavadoras', description: 'Equipos' };
  assert.equal((await request(server).post('/api/categories').set('Authorization', 'Bearer staff').send(categoryBody)).status, 403);
  assert.equal((await request(server).post('/api/categories').set('Authorization', 'Bearer admin').send(categoryBody)).status, 201);
  const machineBody = { code: 'HM-1', name: 'Equipo', categoryId: '507f1f77bcf86cd799439011', brand: 'A', model: 'B', serialNumber: 'S1', year: 2025, hourMeter: 1, dailyRate: 500, location: 'Lima', description: 'Equipo' };
  assert.equal((await request(server).post('/api/machines').set('Authorization', 'Bearer client').send(machineBody)).status, 403);
  assert.equal((await request(server).post('/api/machines').set('Authorization', 'Bearer staff').send(machineBody)).status, 201);
  assert.equal((await request(server).post('/api/machines').set('Authorization', 'Bearer admin').send(machineBody)).status, 201);
  assert.equal(server.counters.machineCreates, 2); assert.equal(server.counters.categoryCreates, 1);
});
