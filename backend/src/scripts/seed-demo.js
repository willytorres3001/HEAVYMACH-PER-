import 'dotenv/config';
import mongoose from 'mongoose';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import User from '../models/User.js';
import Category from '../models/Category.js';
import Machine from '../models/Machine.js';
import Quote from '../models/Quote.js';
import Reservation from '../models/Reservation.js';
import Maintenance from '../models/Maintenance.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import { hashPassword } from '../utils/password.js';
import { solesToCents } from '../utils/money.js';
import { buildDemoCommercialPlan, DEMO_CATEGORIES, DEMO_MACHINES, DEMO_USER_IDENTITIES } from './seed-demo-data.js';

export function validateDemoUsers(rows) {
  if (!rows.length) return;
  if (rows.length !== 6) throw new Error('DEMO_USERS_JSON requiere exactamente seis cuentas: un ADMIN, dos STAFF y tres CLIENT.');
  const expected = { ADMIN: 1, STAFF: 2, CLIENT: 3 };
  for (const row of rows) {
    if (!row.email || !row.email.toLowerCase().endsWith('.test') || typeof row.password !== 'string' || row.password.length < 12) throw new Error('Cada cuenta requiere correo ficticio .test y contrasena individual de al menos 12 caracteres.');
    if (!(row.role in expected)) throw new Error('Roles DEMO_USERS_JSON incorrectos.');
    expected[row.role]--;
  }
  if (Object.values(expected).some((count) => count !== 0)) throw new Error('DEMO_USERS_JSON debe contener un ADMIN, dos STAFF y tres CLIENT.');
  if (new Set(rows.map((row) => row.email.toLowerCase())).size !== 6 || new Set(rows.map((row) => row.password)).size !== 6) throw new Error('Correos y contrasenas de demostracion deben ser unicos.');
}

export function parseDemoUsers(json = '') {
  if (!json) return [];
  let rows;
  try { rows = JSON.parse(json); } catch { throw new Error('DEMO_USERS_JSON debe contener JSON valido.'); }
  if (!Array.isArray(rows)) throw new Error('DEMO_USERS_JSON debe ser un arreglo de credenciales por cuenta.');
  validateDemoUsers(rows);
  return rows;
}

export async function createIfAbsent(Model, code, value, label) {
  const existing = await Model.findOne({ code });
  if (existing) return { document: existing, created: false, skipped: existing.status === undefined || existing.status === value.status ? false : `El codigo ${code} ya existe con datos distintos.` };
  try { return { document: await Model.create(value), created: true }; }
  catch (error) {
    if (error?.code === 11000) return { document: null, created: false, skipped: `Conflicto de unicidad al crear ${label} ${code}.` };
    throw error;
  }
}

export async function runDemoSeed({ users, CategoryModel = Category, MachineModel = Machine, UserModel = User, QuoteModel = Quote, ReservationModel = Reservation, MaintenanceModel = Maintenance, now = new Date(), log = console.info }) {
  const counts = { usersCreated: 0, categoriesCreated: 0, machinesCreated: 0, quotesCreated: 0, reservationsCreated: 0, maintenancesCreated: 0 };
  const skipped = [];
  for (const row of users) {
    const email = row.email.trim().toLowerCase();
    if (await UserModel.exists({ email })) continue;
    await UserModel.create([{ firstName: row.firstName || email.split('@')[0], lastName: row.lastName || 'Demo', email, role: row.role, active: true, password: await hashPassword(row.password) }]);
    counts.usersCreated++;
  }

  const bySlug = new Map();
  for (const [name, slug] of DEMO_CATEGORIES) {
    let category = await CategoryModel.findOne({ slug });
    if (!category) {
      try { category = await CategoryModel.create({ name, slug, description: `Categoria ficticia de demostracion: ${name}.`, active: true }); counts.categoriesCreated++; }
      catch (error) { if (error?.code !== 11000) throw error; category = await CategoryModel.findOne({ slug }); }
    }
    if (category?.active) bySlug.set(slug, category._id);
    else skipped.push(`Categoria ${slug} ausente o inactiva; se omiten sus maquinas.`);
  }

  const admin = await UserModel.findOne({ role: 'ADMIN', active: true }).select('_id');
  const identities = users.length ? users : DEMO_USER_IDENTITIES;
  const staffEmails = identities.filter((user) => user.role === 'STAFF').map((user) => user.email.trim().toLowerCase());
  const staff = await UserModel.find({ email: { $in: staffEmails }, role: 'STAFF', active: true }).sort({ email: 1 }).select('_id email');
  for (const row of DEMO_MACHINES) {
    const existing = await MachineModel.findOne({ $or: [{ code: row.code }, { serialNumber: row.serialNumber }] });
    if (existing) {
      if (existing.code === row.code) continue;
      skipped.push(`La maquina ${row.code} se omite: su serie esta ocupada por otro registro.`);
      continue;
    }
    const categoryId = bySlug.get(row.categorySlug);
    if (!categoryId) continue;
    const { categorySlug, dailyRate, ...fields } = row;
    try { await MachineModel.create({ ...fields, categoryId, dailyRateCents: solesToCents(dailyRate), currency: 'PEN', createdBy: admin?._id }); counts.machinesCreated++; }
    catch (error) { if (error?.code !== 11000) throw error; skipped.push(`Conflicto de unicidad al crear maquina ${row.code}.`); }
  }

  const demoClients = [];
  for (const row of identities.filter((user) => user.role === 'CLIENT')) {
    const client = await UserModel.findOne({ email: row.email.trim().toLowerCase(), role: 'CLIENT', active: true }).select('_id email');
    if (client) demoClients.push(client);
  }
  const machineRows = await MachineModel.find({ code: { $in: DEMO_MACHINES.map((row) => row.code) }, active: true });
  const machinesByCode = new Map(machineRows.map((machine) => [machine.code, machine]));
  const demoMachines = DEMO_MACHINES.map((row) => machinesByCode.get(row.code)).filter(Boolean);
  const demoStaff = staff;
  if (demoClients.length < 3 || demoStaff.length < 2 || demoMachines.length < 16) {
    skipped.push(`Sin registros comerciales: se requieren 3 clientes demo activos, 2 staff demo activos y las 16 maquinas demo activas; disponibles ${demoClients.length}, ${demoStaff.length} y ${demoMachines.length}.`);
    return { ...counts, commercialRecordsCreated: 0, skipped };
  }

  const plan = buildDemoCommercialPlan({ clients: demoClients, staff: demoStaff, machines: demoMachines, now });
  const quotesByCode = new Map();
  for (const [quoteIndex, quote] of plan.quotes.entries()) {
    if (quote.status === 'ACCEPTED') {
      const targetMachine = demoMachines.find((machine) => String(machine._id) === String(quote.machineId));
      if (targetMachine?.operationalStatus !== 'OPERATIONAL') { skipped.push(`Cotizacion ${quote.code} omitida: maquina no operativa.`); continue; }
      const reservationCode = `DEMO-RES-${String(quoteIndex - 1).padStart(3, '0')}`;
      const conflictFilter = { machineId: quote.machineId, startDate: { $lt: quote.endDate }, endDate: { $gt: quote.startDate } };
      const [reservationConflict, activeRental, maintenanceConflict, activeMaintenance] = await Promise.all([
        ReservationModel.exists({ ...conflictFilter, code: { $ne: reservationCode }, status: 'CONFIRMED' }),
        ReservationModel.exists({ machineId: quote.machineId, status: 'IN_PROGRESS', code: { $ne: reservationCode } }),
        MaintenanceModel.exists({ ...conflictFilter, status: 'SCHEDULED' }),
        MaintenanceModel.exists({ machineId: quote.machineId, status: 'IN_PROGRESS' }),
      ]);
      if (reservationConflict || activeRental || maintenanceConflict || activeMaintenance) { skipped.push(`Cotizacion ${quote.code} omitida: periodo incompatible con reserva o mantenimiento existente.`); continue; }
    }
    const result = await createIfAbsent(QuoteModel, quote.code, quote, 'cotizacion');
    if (result.created) counts.quotesCreated++;
    if (result.skipped) skipped.push(result.skipped);
    const sameQuote = result.document && String(result.document.userId) === String(quote.userId) && String(result.document.machineId) === String(quote.machineId) && result.document.status === quote.status && result.document.startDate?.getTime() === quote.startDate.getTime() && result.document.endDate?.getTime() === quote.endDate.getTime() && result.document.dailyRateCents === quote.dailyRateCents && result.document.estimatedTotalCents === quote.estimatedTotalCents;
    if (sameQuote) quotesByCode.set(quote.code, result.document);
    else if (result.document) skipped.push(`Cotizacion ${quote.code} omitida: el codigo estable ya tiene otras referencias o estado.`);
  }

  const reservationsByMachine = new Set();
  for (const reservation of plan.reservations) {
    const quote = quotesByCode.get(reservation.quoteCode);
    if (!quote || quote.status !== 'ACCEPTED' || String(quote.userId) !== String(reservation.userId) || String(quote.machineId) !== String(reservation.machineId)) {
      skipped.push(`Reserva ${reservation.code} omitida: cotizacion aceptada compatible no disponible.`);
      continue;
    }
    const { quoteCode, ...value } = reservation;
    const result = await createIfAbsent(ReservationModel, value.code, { ...value, quoteId: quote._id }, 'reserva');
    if (result.created) counts.reservationsCreated++;
    if (result.skipped) skipped.push(result.skipped);
    const sameReservation = result.document && String(result.document.quoteId) === String(quote._id) && String(result.document.machineId) === String(value.machineId) && result.document.status === value.status && result.document.startDate?.getTime() === value.startDate.getTime() && result.document.endDate?.getTime() === value.endDate.getTime() && result.document.totalCents === value.totalCents;
    if (sameReservation && ['PENDING', 'CONFIRMED', 'IN_PROGRESS'].includes(result.document.status)) reservationsByMachine.add(String(result.document.machineId));
    else if (sameReservation) { /* matching terminal record has no active interval */ }
    else if (result.document) skipped.push(`Reserva ${value.code} omitida: el codigo estable ya tiene referencias incompatibles.`);
  }

  for (const maintenance of plan.maintenances) {
    const machine = demoMachines.find((item) => String(item._id) === String(maintenance.machineId));
    if (!machine) { skipped.push(`Mantenimiento ${maintenance.code} omitido: maquina demo no disponible.`); continue; }
    if (maintenance.status === 'IN_PROGRESS' && machine.operationalStatus !== 'MAINTENANCE') {
      skipped.push(`Mantenimiento ${maintenance.code} omitido: no se cambia el estado operativo de una maquina preexistente.`);
      continue;
    }
    if (reservationsByMachine.has(String(maintenance.machineId))) {
      skipped.push(`Mantenimiento ${maintenance.code} omitido: la maquina tiene una reserva no terminal.`);
      continue;
    }
    const interval = { machineId: maintenance.machineId, startDate: { $lt: maintenance.endDate }, endDate: { $gt: maintenance.startDate } };
    const [reservationConflict, activeRental, maintenanceConflict, activeMaintenance] = await Promise.all([
      ReservationModel.exists({ ...interval, status: 'CONFIRMED' }),
      ReservationModel.exists({ machineId: maintenance.machineId, status: 'IN_PROGRESS' }),
      MaintenanceModel.exists({ ...interval, status: 'SCHEDULED', code: { $ne: maintenance.code } }),
      MaintenanceModel.exists({ machineId: maintenance.machineId, status: 'IN_PROGRESS', code: { $ne: maintenance.code } }),
    ]);
    if (reservationConflict || activeRental || maintenanceConflict || (maintenance.status !== 'IN_PROGRESS' && activeMaintenance)) { skipped.push(`Mantenimiento ${maintenance.code} omitido: periodo incompatible con datos existentes.`); continue; }
    const result = await createIfAbsent(MaintenanceModel, maintenance.code, maintenance, 'mantenimiento');
    const sameMaintenance = result.document && String(result.document.machineId) === String(maintenance.machineId) && result.document.status === maintenance.status && result.document.startDate?.getTime() === maintenance.startDate.getTime() && result.document.endDate?.getTime() === maintenance.endDate.getTime() && result.document.type === maintenance.type;
    if (result.document && !sameMaintenance) {
      skipped.push(`Mantenimiento ${maintenance.code} omitido: el codigo estable ya tiene otros datos.`);
      continue;
    }
    if (result.created) counts.maintenancesCreated++;
    if (result.skipped) skipped.push(result.skipped);
  }
  return { ...counts, commercialRecordsCreated: counts.quotesCreated + counts.reservationsCreated + counts.maintenancesCreated, skipped };
}

export async function main({ argv = process.argv, env = process.env, log = console.info } = {}) {
  const applying = argv.includes('--apply');
  const users = parseDemoUsers(env.DEMO_USERS_JSON);
  if (!applying) {
    log(JSON.stringify({ mode: 'preview-only', planned: { users: users.length, categories: DEMO_CATEGORIES.length, machines: DEMO_MACHINES.length, quotes: 12, reservations: 6, maintenances: 6 }, commercialRecordsRequire: 'six compatible demo users and sixteen active demo machines', applyCommand: 'Use the private PowerShell procedure in backend/README.md, then npm.cmd run seed:demo -- --apply.' }, null, 2));
    return;
  }
  if (env.SEED_DEMO_CONFIRM !== 'HEAVYMACH-DEMO-ONLY') throw new Error('Falta confirmacion explicita SEED_DEMO_CONFIRM=HEAVYMACH-DEMO-ONLY.');
  if (!env.MONGODB_URI) throw new Error('MONGODB_URI es obligatoria.');
  const dbName = new URL(env.MONGODB_URI).pathname.replace(/^\//, '').split('?')[0];
  if (dbName !== 'heavymach_db') throw new Error('El URI debe apuntar explicitamente a la base heavymach_db.');
  if (env.NODE_ENV === 'production' && env.ALLOW_DEMO_SEED_PRODUCTION !== 'YES') throw new Error('Seed de demostracion bloqueado en produccion.');
  await connectDatabase(env.MONGODB_URI);
  try { log(JSON.stringify({ mode: 'applied', ...(await runDemoSeed({ users, log })) }, null, 2)); }
  finally { await disconnectDatabase(); }
}

if (process.argv[1] && resolve(process.argv[1]).toLowerCase() === fileURLToPath(import.meta.url).toLowerCase()) {
  main().catch(async (error) => { console.error(`Seed demo failed: ${error.message}`); process.exitCode = 1; if (mongoose.connection.readyState !== 0) await mongoose.disconnect(); });
}
