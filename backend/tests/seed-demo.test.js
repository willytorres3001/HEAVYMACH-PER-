import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import Quote from '../src/models/Quote.js';
import Reservation from '../src/models/Reservation.js';
import Maintenance from '../src/models/Maintenance.js';
import { buildDemoCommercialPlan, DEMO_MACHINES } from '../src/scripts/seed-demo-data.js';
import { createIfAbsent, parseDemoUsers } from '../src/scripts/seed-demo.js';

const oid = () => new mongoose.Types.ObjectId();
const fixture = () => {
  const clients = Array.from({ length: 3 }, () => ({ _id: oid() }));
  const staff = Array.from({ length: 2 }, () => ({ _id: oid() }));
  const machines = DEMO_MACHINES.map((machine) => ({ ...machine, _id: oid(), dailyRateCents: Math.round(machine.dailyRate * 100) }));
  return { clients, staff, machines };
};

test('commercial seed plan covers all quote and reservation states with coherent references and dates', async () => {
  const refs = fixture();
  const plan = buildDemoCommercialPlan({ ...refs, now: new Date('2026-11-30T12:00:00Z') });
  assert.equal(plan.quotes.length, 12);
  assert.deepEqual(new Set(plan.quotes.map((quote) => quote.status)), new Set(['PENDING', 'QUOTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED']));
  assert.equal(plan.reservations.length, 6);
  assert.deepEqual(new Set(plan.reservations.map((reservation) => reservation.status)), new Set(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']));
  const quotes = new Map(plan.quotes.map((quote) => [quote.code, { ...quote, _id: oid() }]));
  const machines = new Map(refs.machines.map((machine) => [String(machine._id), machine]));
  for (const quote of plan.quotes) {
    assert.ok(refs.clients.some((client) => String(client._id) === String(quote.userId)));
    assert.ok(machines.has(String(quote.machineId)));
    assert.ok(Number.isSafeInteger(quote.dailyRateCents) && quote.dailyRateCents > 0);
    assert.ok(Number.isSafeInteger(quote.estimatedTotalCents) && quote.estimatedTotalCents >= 0);
    assert.equal(quote.estimatedTotalCents, quote.dailyRateCents * quote.rentalDays);
    if (quote.finalTotalCents !== undefined) assert.equal(quote.finalTotalCents, quote.estimatedTotalCents + quote.operatorRateCents * quote.rentalDays + quote.transportCostCents);
    assert.ok(quote.startDate instanceof Date && quote.endDate instanceof Date && quote.endDate > quote.startDate);
    assert.ok(quote.createdAt <= quote.updatedAt);
    if (quote.respondedAt) assert.ok(quote.createdAt <= quote.respondedAt && quote.respondedAt <= quote.updatedAt);
    if (quote.acceptedAt) assert.ok(quote.respondedAt <= quote.acceptedAt && quote.acceptedAt <= quote.validUntil);
    if (quote.rejectedAt) assert.ok(quote.respondedAt <= quote.rejectedAt);
    if (quote.status === 'EXPIRED') assert.ok(quote.validUntil < new Date('2026-11-30T12:00:00Z'));
    assert.equal(new Quote(quote).validateSync(), undefined, quote.code);
  }
  for (const reservation of plan.reservations) {
    const quote = quotes.get(reservation.quoteCode);
    assert.equal(quote.status, 'ACCEPTED');
    assert.equal(String(reservation.userId), String(quote.userId));
    assert.equal(String(reservation.machineId), String(quote.machineId));
    assert.equal(reservation.totalCents, quote.finalTotalCents);
    assert.equal(reservation.startDate.getTime(), quote.startDate.getTime());
    assert.equal(reservation.endDate.getTime(), quote.endDate.getTime());
    assert.ok(reservation.createdAt <= reservation.updatedAt);
    if (reservation.confirmedAt) assert.ok(reservation.createdAt <= reservation.confirmedAt && reservation.confirmedAt <= reservation.updatedAt);
    if (reservation.startedAt) assert.ok(reservation.confirmedAt <= reservation.startedAt && reservation.startedAt <= reservation.updatedAt);
    if (reservation.completedAt) assert.ok(reservation.startedAt <= reservation.completedAt && reservation.completedAt <= reservation.updatedAt);
    assert.equal(new Reservation({ ...reservation, quoteId: quote._id }).validateSync(), undefined, reservation.code);
  }
  const pendingCancellation = plan.reservations.find((reservation) => reservation.cancellationRequestStatus === 'PENDING');
  assert.ok(pendingCancellation);
  assert.equal(pendingCancellation.status, 'CONFIRMED');
});

test('maintenance seed covers four statuses, stays off rental machines, and validates fields', () => {
  const refs = fixture();
  const plan = buildDemoCommercialPlan({ ...refs, now: new Date('2026-11-30T12:00:00Z') });
  assert.equal(plan.maintenances.length, 6);
  assert.deepEqual(new Set(plan.maintenances.map((row) => row.status)), new Set(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']));
  const reservedMachineIds = new Set(plan.reservations.map((reservation) => String(reservation.machineId)));
  for (const maintenance of plan.maintenances) {
    assert.ok(!reservedMachineIds.has(String(maintenance.machineId)));
    assert.ok(maintenance.endDate > maintenance.startDate);
    assert.ok(Number.isSafeInteger(maintenance.costCents) && maintenance.costCents >= 0);
    assert.ok(maintenance.createdAt <= maintenance.updatedAt);
    if (maintenance.startedAt) assert.ok(maintenance.createdAt <= maintenance.startedAt && maintenance.startedAt <= maintenance.updatedAt);
    if (maintenance.completedAt) assert.ok(maintenance.startedAt <= maintenance.completedAt && maintenance.completedAt <= maintenance.updatedAt);
    assert.equal(new Maintenance(maintenance).validateSync(), undefined, maintenance.code);
  }
  const activeMachine = refs.machines.find((machine) => String(machine._id) === String(plan.maintenances.find((row) => row.status === 'IN_PROGRESS').machineId));
  assert.equal(activeMachine.operationalStatus, 'MAINTENANCE');
});

test('demo plan uses deterministic codes and relative, non-conflicting machine periods', () => {
  const refs = fixture();
  const now = new Date('2026-11-30T12:00:00Z');
  const first = buildDemoCommercialPlan({ ...refs, now });
  const second = buildDemoCommercialPlan({ ...refs, now });
  assert.deepEqual(first.quotes.map((row) => row.code), second.quotes.map((row) => row.code));
  assert.deepEqual(first.reservations.map((row) => row.code), second.reservations.map((row) => row.code));
  assert.deepEqual(first.maintenances.map((row) => row.code), second.maintenances.map((row) => row.code));
  assert.ok(first.quotes.some((row) => row.startDate > now));
  assert.ok(first.quotes.some((row) => row.endDate < now));
  const commitments = [...first.reservations, ...first.maintenances.filter((row) => ['SCHEDULED', 'IN_PROGRESS'].includes(row.status))];
  for (let i = 0; i < commitments.length; i++) for (let j = i + 1; j < commitments.length; j++) {
    const a = commitments[i]; const b = commitments[j];
    if (String(a.machineId) === String(b.machineId)) assert.ok(a.endDate <= b.startDate || b.endDate <= a.startDate, `${a.code} overlaps ${b.code}`);
  }
});

test('createIfAbsent is idempotent and never overwrites a stable demo code', async () => {
  const rows = new Map();
  const Model = {
    async findOne({ code }) { return rows.get(code) ?? null; },
    async create(value) { const row = { ...value }; rows.set(value.code, row); return row; },
  };
  const first = await createIfAbsent(Model, 'DEMO-COT-001', { code: 'DEMO-COT-001', status: 'PENDING', label: 'original' }, 'cotizacion');
  const second = await createIfAbsent(Model, 'DEMO-COT-001', { code: 'DEMO-COT-001', status: 'PENDING', label: 'replacement' }, 'cotizacion');
  assert.equal(first.created, true);
  assert.equal(second.created, false);
  assert.equal(rows.get('DEMO-COT-001').label, 'original');
});

test('demo credentials require the six private, unique role accounts', () => {
  const rows = [
    { email: 'admin@heavymach.test', password: 'Admin!secret-123', role: 'ADMIN' },
    { email: 'staff1@heavymach.test', password: 'Staff!secret-123', role: 'STAFF' },
    { email: 'staff2@heavymach.test', password: 'Staff!secret-456', role: 'STAFF' },
    ...[1, 2, 3].map((i) => ({ email: `client${i}@heavymach.test`, password: `Client!secret-${i}23`, role: 'CLIENT' })),
  ];
  assert.equal(parseDemoUsers(JSON.stringify(rows)).length, 6);
  assert.throws(() => parseDemoUsers(JSON.stringify(rows.slice(0, 5))), /exactamente seis/);
  assert.throws(() => parseDemoUsers(JSON.stringify(rows.map((row, i) => i ? row : { ...row, password: 'short' }))), /al menos 12/);
});

test('seed-demo defaults to a no-write preview that reports commercial target counts', () => {
  const backend = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const result = spawnSync(process.execPath, ['src/scripts/seed-demo.js'], { cwd: backend, encoding: 'utf8', env: { ...process.env, NODE_ENV: 'test', MONGODB_URI: '', DEMO_USERS_JSON: '' } });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /preview-only/);
  assert.match(result.stdout, /"users": 0/);
  assert.match(result.stdout, /"categories": 8/);
  assert.match(result.stdout, /"machines": 16/);
  assert.match(result.stdout, /"quotes": 12/);
  assert.match(result.stdout, /"reservations": 6/);
  assert.match(result.stdout, /"maintenances": 6/);
  assert.doesNotMatch(result.stdout, /secret|password/i);
});
