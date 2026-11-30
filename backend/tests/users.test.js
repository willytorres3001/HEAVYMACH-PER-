import test from 'node:test';
import assert from 'node:assert/strict';
import { createUsersService } from '../src/services/users.service.js';
import { profileSchema, adminUserCreateSchema } from '../src/validators/resource.validator.js';

test('profile schema only accepts the explicitly editable own-profile fields', () => {
  assert.equal(profileSchema.safeParse({ firstName: 'Ana' }).success, true);
  for (const value of [{ role: 'ADMIN' }, { active: false }, { email: 'new@example.com' }, { password: 'password123' }]) assert.equal(profileSchema.safeParse(value).success, false);
});

test('admin user creation hashes password, normalizes email, defaults active and omits secrets', async () => {
  let stored;
  const service = createUsersService({ UserModel: { findOne: async () => null, create: async (value) => (stored = { _id: 'u1', ...value }) }, passwordHasher: async (p) => `hashed:${p}` });
  const result = await service.create({ firstName: 'Ana', lastName: 'Paz', email: ' ANA@EXAMPLE.COM ', password: 'password123', role: 'STAFF' });
  assert.equal(stored.email, 'ana@example.com'); assert.equal(stored.password, 'hashed:password123'); assert.equal(stored.active, true); assert.equal(stored.role, 'STAFF');
  assert.equal('password' in result, false); assert.equal('passwordChangedAt' in result, false);
});

test('admin creation reports existing email and validates role/password inputs', async () => {
  const service = createUsersService({ UserModel: { findOne: async () => ({ _id: 'x' }) } });
  await assert.rejects(service.create({ email: 'a@b.com' }), { statusCode: 409 });
  assert.equal(adminUserCreateSchema.safeParse({ firstName: 'A', lastName: 'B', email: 'a@b.com', password: 'x', role: 'GUEST' }).success, false);
});

test('user listing uses escaped search, whitelisted sort and real pagination defaults', async () => {
  let filter; let sort; let skip; let limit;
  const rows = [{ _id: 'x', email: 'a@b.com', password: 'hidden' }];
  const query = { sort(value) { sort = value; return this; }, skip(value) { skip = value; return this; }, limit(value) { limit = value; return Promise.resolve(rows); } };
  const service = createUsersService({ UserModel: { find(value) { filter = value; return query; }, countDocuments: async () => 1 } });
  const result = await service.list({ search: 'a.*', role: 'CLIENT', active: 'false' });
  assert.equal(filter.role, 'CLIENT'); assert.equal(filter.active, false); assert.equal(filter.$or[0].firstName.$regex, 'a\\.\\*');
  assert.deepEqual(sort, { createdAt: -1, _id: 1 }); assert.equal(skip, 0); assert.equal(limit, 10); assert.equal(result.total, 1);
  assert.equal('password' in result.rows[0], false);
});

test('password update verifies the old password, rejects reuse and atomically invalidates prior JWTs', async () => {
  let update;
  const user = { password: 'oldhash', active: true };
  const service = createUsersService({
    UserModel: { findById: () => ({ select: async () => user }), updateOne: async (filter, updateDoc) => { update = { filter, updateDoc }; return { modifiedCount: 1 }; } },
    passwordComparer: async (password, hash) => `${password}hash` === hash,
    passwordHasher: async (password) => `${password}hash`,
  });
  const result = await service.changePassword('u1', { currentPassword: 'old', newPassword: 'new-password' });
  assert.ok(update.updateDoc.$set.passwordChangedAt instanceof Date); assert.equal(update.updateDoc.$inc.tokenVersion, 1); assert.equal(update.filter.password, 'oldhash'); assert.equal(result.message.includes('Contraseña actualizada'), true);
  await assert.rejects(service.changePassword('u1', { currentPassword: 'old', newPassword: 'old' }), { statusCode: 422 });
});

test('last active administrator is protected inside the shared transaction lock', async () => {
  let wrote = false;
  const service = createUsersService({
    withTransaction: async (_key, operation) => operation({}),
    UserModel: {
      findById: () => ({ session: async () => ({ role: 'ADMIN', active: true }) }),
      countDocuments: () => ({ session: async () => 1 }),
      findByIdAndUpdate: async () => { wrote = true; },
    },
  });
  await assert.rejects(service.changeRole('507f1f77bcf86cd799439011', 'STAFF'), { statusCode: 409 });
  assert.equal(wrote, false);
});
