import Machine from '../models/Machine.js';
import Category from '../models/Category.js';
import Reservation from '../models/Reservation.js';
import Maintenance from '../models/Maintenance.js';
import AppError from '../utils/AppError.js';
import { solesToCents } from '../utils/money.js';
import { parseBusinessDate, rentalDays } from '../utils/dates.js';
import { parsePagination, safeSearch, validObjectIdOrThrow } from '../utils/query.js';
import { serializeMachine } from '../utils/serializers.js';
import { withIntegrityTransaction } from '../utils/integrityTransaction.js';

const duplicate = (e) => { if (e?.code === 11000) throw new AppError('El código o número de serie ya está registrado.', 409); throw e; };
const toStored = (input) => { const value = { ...input }; if (value.dailyRate !== undefined) { try { value.dailyRateCents = solesToCents(value.dailyRate); } catch (e) { throw new AppError(e.message, 422); } delete value.dailyRate; } return value; };
const estimate = (dailyRateCents, days) => { const total = dailyRateCents * days; if (!Number.isSafeInteger(total)) throw new AppError('El importe estimado excede el rango permitido.', 422); return total / 100; };
const activeCategory = async (CategoryModel, id, session) => {
  validObjectIdOrThrow(String(id), 'categoryId');
  const query = CategoryModel.findOne({ _id: id, active: true }); if (session) query.session(session);
  if (!(await query)) throw new AppError('La categoría no existe o está inactiva.', 422);
};
const sortFields = { createdAt: 'createdAt', dailyRate: 'dailyRateCents', price: 'dailyRateCents', name: 'name', year: 'year', brand: 'brand' };
export function createMachinesService({ MachineModel = Machine, CategoryModel = Category, ReservationModel = Reservation, MaintenanceModel = Maintenance, withTransaction = withIntegrityTransaction } = {}) {
  return {
    async list(query, { internal = false } = {}) {
      const { page, limit, skip } = parsePagination(query); const filter = internal ? {} : { active: true };
      if (!internal) filter.categoryId = { $in: await CategoryModel.distinct('_id', { active: true }) };
      if (query.categoryId) {
        validObjectIdOrThrow(query.categoryId, 'categoryId');
        if (!internal) {
          const visible = filter.categoryId.$in.some((id) => String(id) === query.categoryId);
          if (!visible) filter._id = { $in: [] }; else filter.categoryId = query.categoryId;
        } else filter.categoryId = query.categoryId;
      }
      if (query.brand) filter.brand = new RegExp(`^${safeSearch(query.brand)}$`, 'i');
      if (query.location) filter.location = new RegExp(safeSearch(query.location), 'i');
      if (query.operationalStatus) {
        if (!['OPERATIONAL', 'MAINTENANCE', 'OUT_OF_SERVICE'].includes(query.operationalStatus)) throw new AppError('El estado operativo no es válido.', 422);
        filter.operationalStatus = query.operationalStatus;
      }
      const minimum = query.minPrice ?? query.minRate; const maximum = query.maxPrice ?? query.maxRate;
      if (minimum !== undefined || maximum !== undefined) {
        const rate = {}; for (const [value, op] of [[minimum, '$gte'], [maximum, '$lte']]) if (value !== undefined) { const amount = Number(value); if (!Number.isFinite(amount) || amount < 0) throw new AppError('El rango de tarifa no es válido.', 422); rate[op] = solesToCents(amount); } if (rate.$gte !== undefined && rate.$lte !== undefined && rate.$gte > rate.$lte) throw new AppError('minPrice no puede superar maxPrice.', 422); filter.dailyRateCents = rate;
      }
      if (query.featured !== undefined) { if (!['true', 'false'].includes(query.featured)) throw new AppError('El filtro featured no es válido.', 422); filter.featured = query.featured === 'true'; }
      if (query.search || query.q) { const q = safeSearch(query.search ?? query.q); filter.$or = ['name', 'brand', 'model', 'description'].map((key) => ({ [key]: { $regex: q, $options: 'i' } })); }
      if (internal && query.active !== undefined) { if (!['true', 'false'].includes(query.active)) throw new AppError('El filtro active no es válido.', 422); filter.active = query.active === 'true'; }
      const requestedSort = query.sortBy ?? query.sort ?? 'createdAt';
      const sortKey = sortFields[requestedSort]; if (!sortKey) throw new AppError('El orden solicitado no es válido.', 422);
      const order = query.sortOrder ?? query.order ?? 'desc'; if (!['asc', 'desc'].includes(order)) throw new AppError('El orden solicitado no es válido.', 422);
      const sort = { [sortKey]: order === 'asc' ? 1 : -1, _id: 1 };
      const [rows, total] = await Promise.all([MachineModel.find(filter).sort(sort).skip(skip).limit(limit), MachineModel.countDocuments(filter)]);
      return { rows: rows.map((row) => serializeMachine(row, { internal })), page, limit, total };
    },
    async get(id, { internal = false } = {}) {
      validObjectIdOrThrow(id);
      const row = await MachineModel.findOne({ _id: id, ...(internal ? {} : { active: true }) });
      if (!row) throw new AppError('Maquinaria no encontrada.', 404);
      const category = await CategoryModel.findOne({ _id: row.categoryId, ...(internal ? {} : { active: true }) });
      if (!category) throw new AppError('Maquinaria no encontrada.', 404);
      return { ...serializeMachine(row, { internal }), category: { _id: category._id, name: category.name, slug: category.slug } };
    },
    async create(input, actor, { admin = false } = {}) {
      try { return await withTransaction('category-machine-integrity', async (session) => {
        await activeCategory(CategoryModel, input.categoryId, session);
        const value = toStored(input); if (!admin) delete value.featured; value.active = true; value.createdBy = actor;
        const [row] = await MachineModel.create([value], { session }); return serializeMachine(row, { internal: true });
      }); } catch (e) { duplicate(e); }
    },
    async update(id, input, actor, { admin = false } = {}) {
      validObjectIdOrThrow(id); const value = toStored(input); if (!admin) delete value.featured;
      if (value.active === false && !admin) throw new AppError('Solo ADMIN puede desactivar maquinaria.', 403);
      value.updatedBy = actor;
      try {
        const guarded = input.categoryId || input.active === true;
        const write = async (session) => {
          if (input.categoryId) await activeCategory(CategoryModel, input.categoryId, session);
          if (input.operationalStatus && input.operationalStatus !== 'OPERATIONAL' || input.active === false) {
            const [reservation, maintenance] = await Promise.all([
              ReservationModel.exists({ machineId: id, status: { $in: ['CONFIRMED', 'IN_PROGRESS'] } }),
              MaintenanceModel.exists({ machineId: id, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }),
            ]);
            if (reservation || maintenance) throw new AppError('No se puede cambiar el estado operativo ni desactivar maquinaria con reservas o mantenimientos vigentes.', 409);
          }
          const options = { new: true, runValidators: true, ...(session ? { session } : {}) };
          const row = await MachineModel.findByIdAndUpdate(id, { $set: value }, options); if (!row) throw new AppError('Maquinaria no encontrada.', 404); return serializeMachine(row, { internal: true });
        };
        return guarded ? await withTransaction('category-machine-integrity', write) : await write();
      } catch (e) { duplicate(e); }
    },
    async remove(id, actor) {
      validObjectIdOrThrow(id);
      const machine = await MachineModel.findById(id); if (!machine) throw new AppError('Maquinaria no encontrada.', 404);
      const [reservation, maintenance] = await Promise.all([
        ReservationModel.exists({ machineId: id, status: { $in: ['CONFIRMED', 'IN_PROGRESS'] } }),
        MaintenanceModel.exists({ machineId: id, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }),
      ]);
      if (reservation || maintenance) throw new AppError('No se puede desactivar maquinaria con reservas o mantenimientos vigentes.', 409);
      const row = await MachineModel.findByIdAndUpdate(id, { $set: { active: false, ...(actor ? { updatedBy: actor } : {}) } }, { new: true, runValidators: true }); return serializeMachine(row, { internal: true });
    },
    async availability(id, { startDate, endDate }) {
      validObjectIdOrThrow(id); let start; let end; let days;
      try { days = rentalDays(startDate, endDate); start = parseBusinessDate(startDate); end = parseBusinessDate(endDate); } catch (e) { throw new AppError(e.message, 422); }
      const machine = await MachineModel.findOne({ _id: id, active: true });
      if (!machine) throw new AppError('Maquinaria no disponible.', 404);
      const category = await CategoryModel.findOne({ _id: machine.categoryId, active: true }); if (!category) throw new AppError('Maquinaria no disponible.', 404);
      if (machine.operationalStatus !== 'OPERATIONAL') return { machineId: String(machine._id), available: false, startDate, endDate, rentalDays: days, dailyRate: machine.dailyRateCents / 100, estimatedRentalTotal: estimate(machine.dailyRateCents, days), currency: 'PEN', reason: 'MACHINE_NOT_OPERATIONAL' };
      const overlap = { machineId: id, startDate: { $lt: end }, endDate: { $gt: start } };
      const [reservation, maintenance] = await Promise.all([
        ReservationModel.exists({ ...overlap, status: { $in: ['CONFIRMED', 'IN_PROGRESS'] } }),
        MaintenanceModel.exists({ ...overlap, status: { $in: ['SCHEDULED', 'IN_PROGRESS'] } }),
      ]);
      return { machineId: String(machine._id), available: !reservation && !maintenance, startDate, endDate, rentalDays: days, dailyRate: machine.dailyRateCents / 100, estimatedRentalTotal: estimate(machine.dailyRateCents, days), currency: 'PEN', reason: reservation ? 'RESERVATION_CONFLICT' : maintenance ? 'MAINTENANCE_CONFLICT' : null };
    },
  };
}
export const machinesService = createMachinesService();
