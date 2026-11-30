import Machine from '../models/Machine.js';
import Category from '../models/Category.js';
import Reservation from '../models/Reservation.js';
import Maintenance from '../models/Maintenance.js';
import AppError from '../utils/AppError.js';
import { parseBusinessDate, rentalDays, formatBusinessDate } from '../utils/dates.js';
import { centsToSoles } from '../utils/money.js';

const DAY_MS = 86400000;
const asSession = (query, session) => session ? query.session(session) : query;
const excluded = (id) => id ? { _id: { $ne: id } } : {};

export function createAvailabilityService({ MachineModel = Machine, CategoryModel = Category, ReservationModel = Reservation, MaintenanceModel = Maintenance } = {}) {
  return {
    async check({ machineId, startDate, endDate, session, excludeReservationId, excludeMaintenanceId, purpose = 'rental' }) {
      let start; let end; let days;
      try { days = rentalDays(startDate, endDate); start = parseBusinessDate(startDate); end = parseBusinessDate(endDate); }
      catch (error) { throw new AppError(error.message, 422); }
      const machineQuery = MachineModel.findById(machineId);
      const machine = await asSession(machineQuery, session);
      if (!machine || (purpose === 'rental' && !machine.active)) return { available: false, reason: 'MACHINE_NOT_AVAILABLE', machine: null, start, end, days };
      if (purpose === 'rental') {
        const category = await asSession(CategoryModel.findOne({ _id: machine.categoryId, active: true }), session);
        if (!category) return { available: false, reason: 'CATEGORY_NOT_AVAILABLE', machine, start, end, days };
        if (machine.operationalStatus !== 'OPERATIONAL') return { available: false, reason: 'MACHINE_NOT_OPERATIONAL', machine, start, end, days };
      }
      const today = parseBusinessDate(formatBusinessDate(new Date()));
      const overdueRental = await asSession(ReservationModel.findOne({ machineId, status: 'IN_PROGRESS', ...excluded(excludeReservationId) }), session);
      if (overdueRental) {
        const overdue = overdueRental.endDate < today;
        return { available: false, reason: overdue ? 'OVERDUE_RENTAL' : 'RENTAL_IN_PROGRESS', machine, start, end, days };
      }
      const confirmed = await asSession(ReservationModel.findOne({ machineId, status: 'CONFIRMED', startDate: { $lt: end }, endDate: { $gt: start }, ...excluded(excludeReservationId) }), session);
      if (confirmed) return { available: false, reason: 'RESERVATION_CONFLICT', machine, start, end, days };
      const inProgressMaintenance = await asSession(MaintenanceModel.findOne({ machineId, status: 'IN_PROGRESS', ...excluded(excludeMaintenanceId) }), session);
      if (inProgressMaintenance) {
        const overdue = inProgressMaintenance.endDate < today;
        return { available: false, reason: overdue ? 'OVERDUE_MAINTENANCE' : 'MAINTENANCE_IN_PROGRESS', machine, start, end, days };
      }
      const scheduledMaintenance = await asSession(MaintenanceModel.findOne({ machineId, status: 'SCHEDULED', startDate: { $lt: end }, endDate: { $gt: start }, ...excluded(excludeMaintenanceId) }), session);
      if (scheduledMaintenance) return { available: false, reason: 'MAINTENANCE_CONFLICT', machine, start, end, days };
      return { available: true, reason: null, machine, start, end, days };
    },
    async publicAvailability(machineId, { startDate, endDate }) {
      const result = await this.check({ machineId, startDate, endDate });
      if (!result.machine) throw new AppError('Maquinaria no disponible.', 404);
      const cents = result.machine.dailyRateCents * result.days;
      if (!Number.isSafeInteger(cents)) throw new AppError('El importe estimado excede el rango permitido.', 422);
      return { machineId: String(result.machine._id), available: result.available, startDate, endDate, rentalDays: result.days, dailyRate: centsToSoles(result.machine.dailyRateCents), estimatedRentalTotal: centsToSoles(cents), currency: 'PEN', reason: result.reason };
    },
    assertAvailable(result) { if (!result.available) throw new AppError('La maquinaria no está disponible para el intervalo solicitado.', 409, { reason: [result.reason] }); },
  };
}

export const availabilityService = createAvailabilityService();

export function assertFutureBusinessDate(startDate) {
  const today = parseBusinessDate(formatBusinessDate(new Date())); const start = parseBusinessDate(startDate);
  if (start < today) throw new AppError('La fecha de inicio no puede ser anterior al día comercial actual.', 422);
  return start;
}

export function endOfBusinessDate(date) { return new Date(parseBusinessDate(date).getTime() + DAY_MS - 1); }
