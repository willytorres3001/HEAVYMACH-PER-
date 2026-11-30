import test from 'node:test';
import assert from 'node:assert/strict';
import { createMachinesService } from '../src/services/machines.service.js';
import { machineCreateSchema, machineUpdateSchema } from '../src/validators/resource.validator.js';

const machineInput = { code: 'HM-1', name: 'Excavadora', categoryId: '507f1f77bcf86cd799439011', brand: 'Acme', model: 'X', serialNumber: 'S1', year: 2025, hourMeter: 12, dailyRate: 1200.5, location: 'Lima', description: 'Equipo', images: [] };

test('machine creation converts soles to integer cents and derives actor and active state', async () => {
  let inserted;
  const service = createMachinesService({
    withTransaction: async (_key, fn) => fn({}), CategoryModel: { findOne: () => ({ session: async () => ({ active: true }) }) },
    MachineModel: { create: async ([value]) => [inserted = { _id: 'm1', ...value }] },
  });
  await service.create(machineInput, 'admin1', { admin: false });
  assert.equal(inserted.dailyRateCents, 120050); assert.equal(inserted.createdBy, 'admin1'); assert.equal(inserted.active, true); assert.equal(inserted.featured, undefined);
});

test('machine input rejects internal money, actor fields, invalid images and bad technical values', () => {
  for (const input of [{ ...machineInput, dailyRateCents: 500 }, { ...machineInput, createdBy: 'x' }, { ...machineInput, images: ['javascript:alert(1)'] }, { ...machineInput, year: 1000 }]) assert.equal(machineCreateSchema.safeParse(input).success, false);
});

test('images-only machine update does not inject OPERATIONAL through the update schema', () => {
  const parsed = machineUpdateSchema.parse({ images: ['https://res.cloudinary.com/demo/image/upload/roller.jpg'] });
  assert.deepEqual(parsed, { images: ['https://res.cloudinary.com/demo/image/upload/roller.jpg'] });
  assert.equal(machineUpdateSchema.parse({ operationalStatus: 'MAINTENANCE' }).operationalStatus, 'MAINTENANCE');
});

test('images can be updated while maintenance is in progress without changing operational status', async () => {
  const id = '507f1f77bcf86cd799439011';
  const parsed = machineUpdateSchema.parse({ images: ['https://res.cloudinary.com/demo/image/upload/roller.jpg'] });
  let update;
  let maintenanceChecks = 0;
  const service = createMachinesService({
    withTransaction: async (_locks, operation) => operation({ session: true }),
    MachineModel: {
      findByIdAndUpdate: async (_machineId, patch) => {
        update = patch.$set;
        return { _id: id, dailyRateCents: 85000, operationalStatus: 'MAINTENANCE', ...patch.$set };
      },
    },
    MediaAssetModel: { find: () => ({ select() { return this; }, session: async () => [] }) },
    MaintenanceModel: { exists: async () => { maintenanceChecks++; return true; } },
  });

  const result = await service.update(id, parsed, 'admin-id', { admin: true });
  assert.equal(maintenanceChecks, 0);
  assert.deepEqual(update.images, parsed.images);
  assert.equal(update.operationalStatus, undefined);
  assert.equal(update.dailyRate, undefined);
  assert.equal(result.operationalStatus, 'MAINTENANCE');
  assert.deepEqual(result.images, parsed.images);
});

test('public machine DTO excludes internals and converts cents to soles', async () => {
  const query = { sort() { return this; }, skip() { return this; }, limit: async () => [{ _id: 'm1', code: 'HM-1', dailyRateCents: 9000, serialNumber: 'secret', hourMeter: 8, active: true, createdBy: 'u1', updatedBy: 'u2' }] };
  const service = createMachinesService({ CategoryModel: { distinct: async () => ['c1'] }, MachineModel: { find: () => query, countDocuments: async () => 1 } });
  const result = await service.list({ search: 'x', minPrice: '50', maxPrice: '100', sortBy: 'dailyRate' });
  const row = result.rows[0]; assert.equal(row.dailyRate, 90); assert.equal('dailyRateCents' in row, false); assert.equal('serialNumber' in row, false); assert.equal('createdBy' in row, false); assert.equal(result.limit, 10);
});

test('availability uses half-open Lima dates and reports generic reservation conflicts', async () => {
  let filter;
  const service = createMachinesService({
    MachineModel: { findById: async () => ({ _id: 'm1', active: true, categoryId: 'c1', operationalStatus: 'OPERATIONAL', dailyRateCents: 10000 }) },
    CategoryModel: { findOne: async () => ({ active: true }) },
    ReservationModel: { findOne: async (f) => { if (f.status === 'CONFIRMED') { filter = f; return {}; } return null; } },
    MaintenanceModel: { findOne: async () => null },
  });
  const result = await service.availability('507f1f77bcf86cd799439011', { startDate: '2026-12-05', endDate: '2026-12-08' });
  assert.equal(result.available, false); assert.equal(result.reason, 'RESERVATION_CONFLICT'); assert.equal(result.rentalDays, 3); assert.equal(result.estimatedRentalTotal, 300); assert.equal(filter.startDate.$lt.toISOString(), '2026-12-08T05:00:00.000Z');
  await assert.rejects(service.availability('507f1f77bcf86cd799439011', { startDate: '2026-02-30', endDate: '2026-03-02' }), { statusCode: 422 });
});
