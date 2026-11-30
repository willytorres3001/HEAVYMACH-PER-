import test from 'node:test';
import assert from 'node:assert/strict';
import { createCategoriesService, makeSlug } from '../src/services/categories.service.js';
import { categoryCreateSchema } from '../src/validators/resource.validator.js';

test('slug generation normalizes accents, spaces and separators', () => {
  assert.equal(makeSlug(' Cargadores frontales '), 'cargadores-frontales');
  assert.equal(makeSlug('Grúas / elevación'), 'gruas-elevacion');
});

test('public list excludes inactive categories and paginates', async () => {
  let filter; let options;
  const query = { sort(value) { options = value; return this; }, skip() { return this; }, limit: async () => [{ _id: 'c1', name: 'Excavadoras', active: true }] };
  const service = createCategoriesService({ CategoryModel: { find: (f) => (filter = f, query), countDocuments: async () => 1 } });
  const result = await service.list({ page: '1' });
  assert.deepEqual(filter, { active: true }); assert.equal(options.name, 1); assert.equal(result.limit, 10); assert.equal(result.rows.length, 1);
});

test('create generates slug and maps duplicate key to conflict', async () => {
  let data;
  const service = createCategoriesService({ CategoryModel: { create: async (input) => (data = { _id: 'c1', ...input }) } });
  await service.create({ name: 'Grúas', description: 'Equipos' }); assert.equal(data.slug, 'gruas'); assert.equal(data.active, true);
  const duplicate = createCategoriesService({ CategoryModel: { create: async () => { throw { code: 11000 }; } } });
  await assert.rejects(duplicate.create({ name: 'Grúas', description: 'Equipos' }), { statusCode: 409 });
  assert.equal(categoryCreateSchema.safeParse({ name: 'X', description: 'ok', active: false }).success, false);
});

test('deactivation refuses active machines and uses shared integrity transaction', async () => {
  let lock;
  const service = createCategoriesService({
    withTransaction: async (key, fn) => { lock = key; return fn({}); },
    CategoryModel: { findById: () => ({ session: async () => ({ _id: 'c1' }) }) },
    MachineModel: { exists: () => ({ session: async () => true }) },
  });
  await assert.rejects(service.remove('507f1f77bcf86cd799439011'), { statusCode: 409 }); assert.equal(lock, 'category-machine-integrity');
});
