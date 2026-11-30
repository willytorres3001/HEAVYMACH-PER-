import Reservation from '../models/Reservation.js';
import Quote from '../models/Quote.js';
import Machine from '../models/Machine.js';
import AppError from '../utils/AppError.js';
import { withIntegrityTransaction } from '../utils/integrityTransaction.js';
import { createWithUniqueCode } from '../utils/resourceCode.js';
import { serializeReservation } from '../utils/serializers.js';
import { formatBusinessDate, parseBusinessDate } from '../utils/dates.js';
import { parsePagination, validObjectIdOrThrow } from '../utils/query.js';
import { assertTransition } from '../utils/transitions.js';
import { availabilityService, assertFutureBusinessDate } from './availability.service.js';
import { recordTransactionalAudit } from '../utils/transactionalAudit.js';

const machineLock = (id) => `machine:${id}`;
const populate = (q, staff) => q.populate({ path: 'machineId', select: 'name brand model code' }).populate({ path: 'quoteId', select: 'code status' }).populate(staff ? { path: 'userId', select: 'firstName lastName email' } : { path: 'userId', select: 'firstName lastName' });
export function createReservationsService({ ReservationModel = Reservation, QuoteModel = Quote, MachineModel = Machine, availability = availabilityService, withTransaction = withIntegrityTransaction } = {}) {
 return {
  async create(quoteId, userId) {
   validObjectIdOrThrow(quoteId); const quote = await QuoteModel.findOne({ _id: quoteId, userId });
   if (!quote) throw new AppError('Cotización aceptada no encontrada.',404);
   if (quote.status !== 'ACCEPTED') throw new AppError('Solo una cotización aceptada puede convertirse en reserva.',409);
   const existing = await ReservationModel.findOne({ quoteId }); if (existing) return serializeReservation(existing);
   const id = String(quote.machineId);
   return withTransaction(machineLock(id), async (session) => {
    const dup = await ReservationModel.findOne({ quoteId }).session(session); if (dup) return serializeReservation(dup);
    const check = await availability.check({ machineId:id,startDate:formatBusinessDate(quote.startDate),endDate:formatBusinessDate(quote.endDate),session }); availability.assertAvailable(check);
    const doc = await createWithUniqueCode(ReservationModel,'RES',{ quoteId,userId,machineId:quote.machineId,startDate:quote.startDate,endDate:quote.endDate,rentalDays:quote.rentalDays,totalCents:quote.finalTotalCents,currency:'PEN',status:'PENDING' },session);
    return serializeReservation(doc);
   });
  },
  async list(query,{userId,staff=false}={}) { const {page,limit,skip}=parsePagination(query); const filter={...(userId?{userId}:{}),...(query.status?{status:query.status}:{}),...(query.machineId?{machineId:validObjectIdOrThrow(query.machineId)}:{})}; const [rows,total]=await Promise.all([populate(ReservationModel.find(filter).sort({createdAt:-1,_id:1}).skip(skip).limit(limit),staff),ReservationModel.countDocuments(filter)]); return {rows:rows.map(x=>serializeReservation(x,{staff})),page,limit,total}; },
  async get(id,{userId,staff=false}={}) { validObjectIdOrThrow(id); const x=await populate(ReservationModel.findOne({_id:id,...(userId?{userId}:{})}),staff); if(!x)throw new AppError('Reserva no encontrada.',404); return serializeReservation(x,{staff}); },
  async changeStatus(id,status,input={},actorId,actorRole) { validObjectIdOrThrow(id); const current=await ReservationModel.findById(id); if(!current)throw new AppError('Reserva no encontrada.',404); assertTransition('reservation',current.status,status); const idMachine=String(current.machineId); return withTransaction(machineLock(idMachine),async(session)=>{ const r=await ReservationModel.findById(id).session(session); if(!r||r.status!==current.status)throw new AppError('La reserva cambió durante la operación.',409); const previousStatus=r.status; const now=new Date(); const set={status};
   if(status==='CONFIRMED'){const check=await availability.check({machineId:idMachine,startDate:formatBusinessDate(r.startDate),endDate:formatBusinessDate(r.endDate),session,excludeReservationId:id});availability.assertAvailable(check);set.confirmedBy=actorId;set.confirmedAt=now;}
   if(status==='IN_PROGRESS'){if(r.status!=='CONFIRMED'||formatBusinessDate(now)<formatBusinessDate(r.startDate)||formatBusinessDate(now)>=formatBusinessDate(r.endDate))throw new AppError('La reserva solo puede iniciarse dentro del período confirmado.',409);}
   if(status==='COMPLETED'){set.completedAt=now;if(input.observations!==undefined)set.observations=input.observations;}
   if(status==='CANCELLED'){set.cancelledAt=now;}
   if(status==='CANCELLED'&&r.cancellationRequestStatus==='PENDING'){const pending=[...(r.cancellationRequests||[])].reverse().find(x=>x.status==='PENDING');if(pending){pending.status='APPROVED';pending.resolvedAt=now;pending.resolvedBy=actorId;r.markModified('cancellationRequests');}set.cancellationResolvedBy=actorId;set.cancellationResolvedAt=now;set.cancellationRequestStatus='APPROVED';}
   Object.assign(r,set);await r.save({session});
   await recordTransactionalAudit(session,{actorId,actorRole,action:status==='CONFIRMED'?'CONFIRM':status==='CANCELLED'?'CANCEL':'STATUS_CHANGE',resourceType:'RESERVATION',resourceId:r._id,description:'Estado de reserva actualizado.',before:{status:previousStatus},after:r});
   return serializeReservation(await populate(ReservationModel.findById(id).session(session),true)); }); },
  async requestCancel(id,userId,reason) { validObjectIdOrThrow(id); const current=await ReservationModel.findOne({_id:id,userId});if(!current)throw new AppError('Reserva no encontrada.',404);return withTransaction(machineLock(String(current.machineId)),async(session)=>{const r=await ReservationModel.findOne({_id:id,userId}).session(session);if(!r)throw new AppError('Reserva no encontrada.',404);if(!['PENDING','CONFIRMED'].includes(r.status))throw new AppError('No se puede solicitar cancelación para esta reserva.',409);if(r.cancellationRequestStatus==='PENDING')throw new AppError('Ya existe una solicitud pendiente de cancelación.',409);const requestedAt=new Date();r.cancellationRequests.push({reason,requestedAt,status:'PENDING'});r.cancellationRequestedAt=requestedAt;r.cancellationReason=reason;r.cancellationRequestStatus='PENDING';await r.save({session});return serializeReservation(r);}); },
  async resolveCancel(id,actorId,approve) { if(approve)return this.changeStatus(id,'CANCELLED',{},actorId);const current=await ReservationModel.findById(id);if(!current)throw new AppError('Reserva no encontrada.',404);return withTransaction(machineLock(String(current.machineId)),async(session)=>{const r=await ReservationModel.findById(id).session(session);if(!r)throw new AppError('Reserva no encontrada.',404);const pending=[...(r.cancellationRequests||[])].reverse().find(x=>x.status==='PENDING');if(!pending||r.cancellationRequestStatus!=='PENDING')throw new AppError('No existe una solicitud pendiente de cancelación.',409);const now=new Date();pending.status='REJECTED';pending.resolvedAt=now;pending.resolvedBy=actorId;r.markModified('cancellationRequests');r.cancellationRequestStatus='REJECTED';r.cancellationResolvedBy=actorId;r.cancellationResolvedAt=now;await r.save({session});return serializeReservation(r,{staff:true});}); }
 };
}
export const reservationsService=createReservationsService();
