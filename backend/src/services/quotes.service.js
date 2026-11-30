import Quote from '../models/Quote.js';
import Machine from '../models/Machine.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import { solesToCents } from '../utils/money.js';
import { parseBusinessDate, rentalDays, formatBusinessDate } from '../utils/dates.js';
import { parsePagination, safeSearch, validObjectIdOrThrow } from '../utils/query.js';
import { serializeQuote } from '../utils/serializers.js';
import { createWithUniqueCode } from '../utils/resourceCode.js';
import { withIntegrityTransaction } from '../utils/integrityTransaction.js';
import { availabilityService, assertFutureBusinessDate, endOfBusinessDate } from './availability.service.js';

const SORTS = { createdAt: 'createdAt', startDate: 'startDate', validUntil: 'validUntil', status: 'status' };
const toBusinessDate = (value) => parseBusinessDate(value);
const duplicate = (error) => { if (error?.code === 11000) throw new AppError('La cotización entra en conflicto con otro registro.', 409); throw error; };
const populateQuote = (query, admin) => query.populate({ path: 'machineId', select: 'name brand model code' }).populate(admin ? { path: 'userId', select: 'firstName lastName email' } : { path: 'userId', select: 'firstName lastName' });
const effectiveStatus = (quote, now) => quote.status === 'QUOTED' && quote.validUntil && quote.validUntil < now ? 'EXPIRED' : quote.status;

export function createQuotesService({ QuoteModel = Quote, MachineModel = Machine, UserModel = User, availability = availabilityService, now = () => new Date(), withTransaction = withIntegrityTransaction } = {}) {
  const persistExpired = async (quote, currentTime = now()) => QuoteModel.findOneAndUpdate({ _id: quote._id, status: 'QUOTED', validUntil: { $lt: currentTime } }, { $set: { status: 'EXPIRED' } }, { new: true, runValidators: true });
  return {
    async create(input, userId) {
      validObjectIdOrThrow(String(userId), 'userId');
      const user = await UserModel.findById(userId); if (!user || !user.active) throw new AppError('La cuenta ya no está activa.', 401);
      const machineId = validObjectIdOrThrow(input.machineId, 'machineId');
      const start = assertFutureBusinessDate(input.startDate); let days;
      try { days = rentalDays(input.startDate, input.endDate); } catch (error) { throw new AppError(error.message, 422); }
      const check = await availability.check({ machineId, startDate: input.startDate, endDate: input.endDate }); availability.assertAvailable(check);
      const totalCents = check.machine.dailyRateCents * days;
      if (!Number.isSafeInteger(totalCents)) throw new AppError('El importe estimado excede el rango permitido.', 422);
      try {
        const quote = await createWithUniqueCode(QuoteModel, 'COT', {
          userId, machineId: check.machine._id, startDate: start, endDate: toBusinessDate(input.endDate), projectLocation: input.projectLocation,
          workType: input.workType, dailyHours: input.dailyHours, includeOperator: input.includeOperator, includeTransport: input.includeTransport,
          rentalDays: days, dailyRateCents: check.machine.dailyRateCents, operatorRateCents: 0, transportCostCents: 0,
          estimatedTotalCents: totalCents, currency: 'PEN', observations: input.observations, status: 'PENDING',
        });
        return serializeQuote(quote);
      } catch (error) { duplicate(error); }
    },
    async listOwn(userId, query) { return this.list(query, { userId, admin: false }); },
    async listAdmin(query) { return this.list(query, { admin: true }); },
    async list(query, { userId, admin }) {
      const { page, limit, skip } = parsePagination(query); const filter = {};
      if (userId) filter.userId = userId;
      if (query.status) {
        if (query.status === 'EXPIRED') filter.$or = [{ status: 'EXPIRED' }, { status: 'QUOTED', validUntil: { $lt: now() } }];
        else if (query.status === 'QUOTED') filter.$and = [{ status: 'QUOTED' }, { validUntil: { $gte: now() } }];
        else filter.status = query.status;
      }
      if (query.userId) filter.userId = validObjectIdOrThrow(query.userId, 'userId');
      if (query.machineId) filter.machineId = validObjectIdOrThrow(query.machineId, 'machineId');
      const conditions = filter.$and || [];
      if (query.startDate) conditions.push({ endDate: { $gt: toBusinessDate(query.startDate) } });
      if (query.endDate) conditions.push({ startDate: { $lt: new Date(toBusinessDate(query.endDate).getTime() + 86400000) } });
      if (query.search) { const pattern = safeSearch(query.search); conditions.push({ $or: ['code', 'projectLocation', 'workType'].map((field) => ({ [field]: { $regex: pattern, $options: 'i' } })) }); }
      if (conditions.length) filter.$and = conditions;
      const sortField = SORTS[query.sortBy || 'createdAt']; if (!sortField) throw new AppError('El orden solicitado no es válido.', 422);
      const order = query.sortOrder || 'desc'; if (!['asc', 'desc'].includes(order)) throw new AppError('El orden solicitado no es válido.', 422);
      const sort = { [sortField]: order === 'asc' ? 1 : -1, _id: 1 };
      const [rows, total] = await Promise.all([populateQuote(QuoteModel.find(filter).sort(sort).skip(skip).limit(limit), admin), QuoteModel.countDocuments(filter)]);
      const currentTime = now();
      return { rows: rows.map((quote) => serializeQuote(quote, { staff: admin, effectiveStatus: effectiveStatus(quote, currentTime) })), page, limit, total };
    },
    async get(id, { userId, admin = false } = {}) {
      validObjectIdOrThrow(id); const filter = { _id: id, ...(userId ? { userId } : {}) };
      const quote = await populateQuote(QuoteModel.findOne(filter), admin);
      if (!quote) throw new AppError('Cotización no encontrada.', 404);
      return serializeQuote(quote, { staff: admin, effectiveStatus: effectiveStatus(quote, now()) });
    },
    async respond(id, input, actorId) {
      validObjectIdOrThrow(id); const quote = await QuoteModel.findById(id);
      if (!quote) throw new AppError('Cotización no encontrada.', 404);
      if (quote.status !== 'PENDING') throw new AppError('Solo se puede responder una cotización pendiente.', 409);
      if (quote.includeOperator && input.operatorRate === undefined) throw new AppError('Indique la tarifa diaria de operador solicitada.', 422);
      if (quote.includeTransport && input.transportCost === undefined) throw new AppError('Indique el costo de transporte solicitado.', 422);
      if (!quote.includeOperator && input.operatorRate > 0) throw new AppError('No se puede cobrar operador si no fue solicitado.', 422);
      if (!quote.includeTransport && input.transportCost > 0) throw new AppError('No se puede cobrar transporte si no fue solicitado.', 422);
      const operatorRateCents = input.operatorRate === undefined ? 0 : solesToCents(input.operatorRate);
      const transportCostCents = input.transportCost === undefined ? 0 : solesToCents(input.transportCost);
      const finalTotalCents = quote.rentalDays * (quote.dailyRateCents + operatorRateCents) + transportCostCents;
      if (!Number.isSafeInteger(finalTotalCents)) throw new AppError('El total excede el rango permitido.', 422);
      if (input.finalTotal !== undefined && solesToCents(input.finalTotal) !== finalTotalCents) throw new AppError('El total enviado no coincide con el cálculo comercial.', 422);
      const validUntil = endOfBusinessDate(input.validUntil);
      if (validUntil <= now()) throw new AppError('La vigencia debe ser futura.', 422);
      if (input.validUntil > formatBusinessDate(quote.startDate)) throw new AppError('La vigencia no puede ser posterior al inicio del alquiler.', 422);
      const updated = await QuoteModel.findOneAndUpdate({ _id: id, status: 'PENDING' }, { $set: { operatorRateCents, transportCostCents, finalTotalCents, staffObservations: input.staffObservations, validUntil, respondedBy: actorId, respondedAt: now(), status: 'QUOTED' } }, { new: true, runValidators: true });
      if (!updated) throw new AppError('La cotización cambió durante la respuesta.', 409);
      return serializeQuote(updated, { staff: true });
    },
    async decide(id, decision, userId) {
      validObjectIdOrThrow(id); const quote = await QuoteModel.findOne({ _id: id, userId });
      if (!quote) throw new AppError('Cotización no encontrada.', 404);
      if (quote.status !== 'QUOTED') throw new AppError('Solo se puede decidir una cotización vigente.', 409);
      if (quote.validUntil < now()) { await persistExpired(quote); throw new AppError('La cotización venció y no puede aceptarse.', 409); }
      if (decision === 'ACCEPTED') return withTransaction(`machine:${quote.machineId}`, async (session) => {
        try { assertFutureBusinessDate(formatBusinessDate(quote.startDate)); } catch { throw new AppError('El período de la cotización ya comenzó o finalizó.', 409); }
        const check = await availability.check({ machineId: quote.machineId, startDate: formatBusinessDate(quote.startDate), endDate: formatBusinessDate(quote.endDate), session });
        if (!check.available) throw new AppError('La maquinaria ya no está disponible para el período cotizado.', 409, { reason: [check.reason] });
        const acceptedAt = now();
        const accepted = await QuoteModel.findOneAndUpdate({ _id: id, userId, status: 'QUOTED', validUntil: { $gte: acceptedAt } }, { $set: { status: 'ACCEPTED', acceptedAt, finalTotalCents: quote.finalTotalCents, validUntil: quote.validUntil, respondedAt: quote.respondedAt } }, { new: true, runValidators: true, session });
        if (!accepted) throw new AppError('La cotización cambió o venció durante la decisión.', 409);
        return serializeQuote(accepted);
      });
      if (decision === 'ACCEPTED') {
        try { assertFutureBusinessDate(formatBusinessDate(quote.startDate)); } catch (error) { throw new AppError('El período de la cotización ya comenzó o finalizó.', 409); }
        const check = await availability.check({ machineId: quote.machineId, startDate: formatBusinessDate(quote.startDate), endDate: formatBusinessDate(quote.endDate) });
        if (!check.available) throw new AppError('La maquinaria ya no está disponible para el período cotizado.', 409, { reason: [check.reason] });
      }
      const nowValue = now(); const set = decision === 'ACCEPTED' ? { status: 'ACCEPTED', acceptedAt: nowValue, finalTotalCents: quote.finalTotalCents, validUntil: quote.validUntil, respondedAt: quote.respondedAt } : { status: 'REJECTED', rejectedAt: nowValue };
      const updated = await QuoteModel.findOneAndUpdate({ _id: id, userId, status: 'QUOTED', validUntil: { $gte: nowValue } }, { $set: set }, { new: true, runValidators: true });
      if (!updated) throw new AppError('La cotización cambió o venció durante la decisión.', 409);
      return serializeQuote(updated);
    },
    async cancel(id, { userId, admin = false } = {}) {
      validObjectIdOrThrow(id); const filter = { _id: id, ...(admin ? {} : { userId }) }; const quote = await QuoteModel.findOne(filter);
      if (!quote) throw new AppError('Cotización no encontrada.', 404);
      if (!['PENDING', 'QUOTED'].includes(quote.status) || (quote.status === 'QUOTED' && quote.validUntil < now())) {
        if (quote.status === 'QUOTED' && quote.validUntil < now()) await persistExpired(quote);
        throw new AppError('No se puede cancelar una cotización finalizada o vencida.', 409);
      }
      const updated = await QuoteModel.findOneAndUpdate({ _id: id, ...(admin ? {} : { userId }), status: quote.status }, { $set: { status: 'CANCELLED', cancelledAt: now() } }, { new: true, runValidators: true });
      if (!updated) throw new AppError('La cotización cambió durante la cancelación.', 409);
      return serializeQuote(updated, { staff: admin });
    },
    async markExpiredBatch({ limit = 100 } = {}) {
      if (!Number.isInteger(limit) || limit < 1 || limit > 500) throw new AppError('El límite debe estar entre 1 y 500.', 422);
      const expired = await QuoteModel.find({ status: 'QUOTED', validUntil: { $lt: now() } }).select('_id').limit(limit);
      let updated = 0;
      for (const quote of expired) { const result = await QuoteModel.updateOne({ _id: quote._id, status: 'QUOTED', validUntil: { $lt: now() } }, { $set: { status: 'EXPIRED' } }); updated += result.modifiedCount; }
      return { updated };
    },
  };
}

export const quotesService = createQuotesService();
