import Machine from '../models/Machine.js';
import Category from '../models/Category.js';
import Quote from '../models/Quote.js';
import Reservation from '../models/Reservation.js';
import Maintenance from '../models/Maintenance.js';
import AppError from '../utils/AppError.js';
import { parseBusinessDate, formatBusinessDate } from '../utils/dates.js';
import { centsToSoles } from '../utils/money.js';
import { resolveRange, monthKeys } from '../utils/reportRange.js';
import { serializeQuote, serializeReservation } from '../utils/serializers.js';

const STATUSES={quotes:['PENDING','QUOTED','ACCEPTED','REJECTED','CANCELLED','EXPIRED'],reservations:['PENDING','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED'],maintenances:['SCHEDULED','IN_PROGRESS','COMPLETED','CANCELLED']};
const counts=async(Model,filter,field='status')=>{const rows=await Model.aggregate([{$match:filter},{$group:{_id:`$${field}`,count:{$sum:1}}}]);return Object.fromEntries(rows.map(x=>[x._id,x.count]));};
const zeros=(keys)=>Object.fromEntries(keys.map((key)=>[key,0]));
const after = (date)=>new Date(date.getTime()+86400000);
export function createDashboardService({MachineModel=Machine,CategoryModel=Category,QuoteModel=Quote,ReservationModel=Reservation,MaintenanceModel=Maintenance,now=()=>new Date()}={}) { return {
 async stats(query={},role='STAFF') {
  const n=now(),today=formatBusinessDate(n),todayStart=parseBusinessDate(today),tomorrow=after(todayStart),nextWeek=new Date(todayStart.getTime()+7*86400000);const range=resolveRange(query,n,730);
  const period={createdAt:{$gte:range.start,$lt:range.end}};
  const [machineTotal,activeMachines,inactiveMachines,rented,maintaining,outOfService,categoryDistribution,availableRows,quoteCounts,reservationCounts,maintenanceCounts,overdueRentals,pendingCancellation,nextDeliveries,nextReturns,overdueMaintenance,upcomingMaintenance]=await Promise.all([
   MachineModel.countDocuments({}),MachineModel.countDocuments({active:true}),MachineModel.countDocuments({active:false}),ReservationModel.aggregate([{$match:{status:'IN_PROGRESS'}},{$group:{_id:'$machineId'}},{$count:'count'}]),MachineModel.countDocuments({active:true,operationalStatus:'MAINTENANCE'}),MachineModel.countDocuments({active:true,operationalStatus:'OUT_OF_SERVICE'}),
   MachineModel.aggregate([{$match:{active:true}},{$group:{_id:'$categoryId',count:{$sum:1}}},{$lookup:{from:'categories',localField:'_id',foreignField:'_id',as:'category'}},{$unwind:{path:'$category',preserveNullAndEmptyArrays:true}},{$project:{_id:0,categoryId:'$_id',name:{$ifNull:['$category.name','Sin categoría']},count:1}},{$sort:{name:1}}]),
   MachineModel.aggregate([{$match:{active:true,operationalStatus:'OPERATIONAL'}},{$lookup:{from:'categories',localField:'categoryId',foreignField:'_id',as:'category'}},{$unwind:'$category'},{$match:{'category.active':true}},{$lookup:{from:'reservations',let:{mid:'$_id'},pipeline:[{$match:{$expr:{$and:[{$eq:['$machineId','$$mid']},{$or:[{$eq:['$status','IN_PROGRESS']},{$and:[{$eq:['$status','CONFIRMED']},{$lt:['$startDate',tomorrow]},{$gt:['$endDate',todayStart]}]}]}]}}},{$limit:1}],as:'reservationConflict'}},{$lookup:{from:'maintenances',let:{mid:'$_id'},pipeline:[{$match:{$expr:{$and:[{$eq:['$machineId','$$mid']},{$or:[{$eq:['$status','IN_PROGRESS']},{$and:[{$eq:['$status','SCHEDULED']},{$lt:['$startDate',tomorrow]},{$gt:['$endDate',todayStart]}]}]}]}}},{$limit:1}],as:'maintenanceConflict'}},{$match:{reservationConflict:{$size:0},maintenanceConflict:{$size:0}}},{$count:'count'}]),
   QuoteModel.aggregate([{$match:period},{$project:{effectiveStatus:{$cond:[{$and:[{$eq:['$status','QUOTED']},{$lt:['$validUntil',n]}]},'EXPIRED','$status']} }},{$group:{_id:'$effectiveStatus',count:{$sum:1}}}]),
   counts(ReservationModel,period),counts(MaintenanceModel,period),
   ReservationModel.countDocuments({status:'IN_PROGRESS',endDate:{$lt:todayStart}}),ReservationModel.countDocuments({cancellationRequestStatus:'PENDING'}),
   ReservationModel.countDocuments({status:'CONFIRMED',startDate:{$gte:todayStart,$lt:nextWeek}}),ReservationModel.countDocuments({status:'IN_PROGRESS',endDate:{$gte:todayStart,$lt:nextWeek}}),
   MaintenanceModel.countDocuments({status:'IN_PROGRESS',endDate:{$lt:todayStart}}),MaintenanceModel.countDocuments({status:'SCHEDULED',startDate:{$gte:todayStart,$lt:nextWeek}}),
  ]);
  // Aggregate results differ by collection; normalize into stable, zero-filled DTOs.
  const quoteMap=Object.fromEntries(quoteCounts.map(x=>[x._id,x.count]));const resMap=reservationCounts;const maintMap=maintenanceCounts;
  const quotes=Object.fromEntries(STATUSES.quotes.map(s=>[s.toLowerCase(),quoteMap[s]||0]));const reservations=Object.fromEntries(STATUSES.reservations.map(s=>[s==='IN_PROGRESS'?'inProgress':s.toLowerCase(),resMap[s]||0]));const maintenances=Object.fromEntries(STATUSES.maintenances.map(s=>[s==='IN_PROGRESS'?'inProgress':s.toLowerCase(),maintMap[s]||0]));
  quotes.total=Object.values(quotes).reduce((a,b)=>a+b,0);quotes.acceptanceRate=(quotes.accepted+quotes.rejected)?quotes.accepted/(quotes.accepted+quotes.rejected):0;
  reservations.total=Object.values(reservations).reduce((a,b)=>a+b,0);reservations.pendingCancellationRequests=pendingCancellation;reservations.overdue=overdueRentals;reservations.upcomingDeliveries=nextDeliveries;reservations.upcomingReturns=nextReturns;
  maintenances.total=Object.values(maintenances).reduce((a,b)=>a+b,0);maintenances.overdue=overdueMaintenance;maintenances.upcoming=upcomingMaintenance;
  const machines={total:machineTotal,active:activeMachines,inactive:inactiveMachines,availableToday:availableRows[0]?.count||0,rented:rented[0]?.count||0,maintenance:maintaining,outOfService,byCategory:categoryDistribution};
  const result={period:{startDate:range.startDate,endDate:range.endDate,countsBy:'createdAt'},machines,quotes,reservations,maintenances,series:await this.monthlySeries(range,role)};
  if(role==='ADMIN')result.financial=await this.financialSummary(range);
  return result;
 },
 async financialSummary(range){
  const dateField={$switch:{branches:[{case:{$eq:['$status','CONFIRMED']},then:'$confirmedAt'},{case:{$eq:['$status','IN_PROGRESS']},then:'$startedAt'},{case:{$eq:['$status','COMPLETED']},then:'$completedAt'},{case:{$eq:['$status','CANCELLED']},then:'$cancelledAt'}],default:'$createdAt'}};
  const rows=await ReservationModel.aggregate([{$match:{status:{$in:['CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED']}}},{$addFields:{periodDate:dateField}},{$match:{periodDate:{$gte:range.start,$lt:range.end}}},{$group:{_id:'$status',amountCents:{$sum:'$totalCents'},count:{$sum:1},averageCents:{$avg:'$totalCents'}}}]);
  const by=Object.fromEntries(rows.map(x=>[x._id,x]));const maintenance=await MaintenanceModel.aggregate([{$match:{status:'COMPLETED',completedAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:null,costCents:{$sum:'$costCents'},count:{$sum:1}}}]);
  const sum= (s)=>by[s]?.amountCents||0;
  const [monthlyCompleted,monthlyMaintenance,categoryAmounts,machineAmounts]=await Promise.all([
   ReservationModel.aggregate([{$match:{status:'COMPLETED',completedAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:{$dateToString:{format:'%Y-%m',date:'$completedAt',timezone:'America/Lima'}},amountCents:{$sum:'$totalCents'},count:{$sum:1}}},{$sort:{_id:1}}]),
   MaintenanceModel.aggregate([{$match:{status:'COMPLETED',completedAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:{$dateToString:{format:'%Y-%m',date:'$completedAt',timezone:'America/Lima'}},costCents:{$sum:'$costCents'},count:{$sum:1}}},{$sort:{_id:1}}]),
   ReservationModel.aggregate([{$match:{status:'COMPLETED',completedAt:{$gte:range.start,$lt:range.end}}},{$lookup:{from:'machines',localField:'machineId',foreignField:'_id',as:'machine'}},{$unwind:'$machine'},{$lookup:{from:'categories',localField:'machine.categoryId',foreignField:'_id',as:'category'}},{$unwind:{path:'$category',preserveNullAndEmptyArrays:true}},{$group:{_id:'$category._id',name:{$first:{$ifNull:['$category.name','Sin categoría']}},amountCents:{$sum:'$totalCents'}}},{$sort:{amountCents:-1}},{$limit:20}]),
   ReservationModel.aggregate([{$match:{status:'COMPLETED',completedAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:'$machineId',amountCents:{$sum:'$totalCents'},count:{$sum:1}}},{$lookup:{from:'machines',localField:'_id',foreignField:'_id',as:'machine'}},{$unwind:{path:'$machine',preserveNullAndEmptyArrays:true}},{$project:{machineId:'$_id',name:{$ifNull:['$machine.name','Maquinaria eliminada']},amountCents:1,count:1}},{$sort:{amountCents:-1}},{$limit:20}]),
  ]);
  const months=monthKeys(range), fill=(rows,key)=>months.map(month=>({month,[key]:rows.find(row=>row._id===month)?.[key]||0}));
  return {currency:'PEN',reservations:{confirmedContracted:centsToSoles(sum('CONFIRMED')),inProgressContracted:centsToSoles(sum('IN_PROGRESS')),completedRentalAmounts:centsToSoles(sum('COMPLETED')),cancelledContractedSeparate:centsToSoles(sum('CANCELLED')),completedAverage:centsToSoles(Math.round(by.COMPLETED?.averageCents||0))},completedMaintenanceCosts:centsToSoles(maintenance[0]?.costCents||0),maintenanceCompletedCount:maintenance[0]?.count||0,monthlyCompleted:fill(monthlyCompleted,'amountCents').map(x=>({...x,amount:centsToSoles(x.amountCents),amountCents:undefined})),monthlyMaintenanceCosts:fill(monthlyMaintenance,'costCents').map(x=>({...x,cost:centsToSoles(x.costCents),costCents:undefined})),completedByCategory:categoryAmounts.map(x=>({categoryId:x._id,name:x.name,amount:centsToSoles(x.amountCents)})),completedByMachine:machineAmounts.map(x=>({machineId:x.machineId,name:x.name,amount:centsToSoles(x.amountCents),count:x.count})),accountingNote:'Importes contratados, no pagos recibidos; no representan facturación ni utilidad neta.',attribution:{CONFIRMED:'confirmedAt',IN_PROGRESS:'startedAt',COMPLETED:'completedAt',CANCELLED:'cancelledAt',maintenance:'completedAt'}};
 },
 async monthlySeries(range,role){
  const [quotes,reservations,completed]=await Promise.all([QuoteModel.aggregate([{$match:{createdAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:{$dateToString:{format:'%Y-%m',date:'$createdAt',timezone:'America/Lima'}},count:{$sum:1}}}]),ReservationModel.aggregate([{$match:{createdAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:{$dateToString:{format:'%Y-%m',date:'$createdAt',timezone:'America/Lima'}},count:{$sum:1}}}]),ReservationModel.aggregate([{$match:{status:'COMPLETED',completedAt:{$gte:range.start,$lt:range.end}}},{$group:{_id:{$dateToString:{format:'%Y-%m',date:'$completedAt',timezone:'America/Lima'}},count:{$sum:1},amountCents:{$sum:'$totalCents'}}}])]);
  const months=monthKeys(range),fill=(rows,key)=>months.map(month=>({month,[key]:rows.find(x=>x._id===month)?.[key]||0}));
  const result={quotes:fill(quotes,'count'),reservations:fill(reservations,'count'),completedRentals:fill(completed,'count')};
  if(role==='ADMIN')result.completedRentalAmounts=fill(completed,'amountCents').map(x=>({month:x.month,amount:centsToSoles(x.amountCents)}));
  return result;
 },
 async my(userId){
  const n=now(),period={userId};const [quoteRows,reservationCounts,latestQuotes,latestReservations,nextReservations]=await Promise.all([QuoteModel.aggregate([{$match:period},{$project:{status:{$cond:[{$and:[{$eq:['$status','QUOTED']},{$lt:['$validUntil',n]}]},'EXPIRED','$status']}}},{$group:{_id:'$status',count:{$sum:1}}}]),counts(ReservationModel,period),QuoteModel.find(period).sort({createdAt:-1,_id:1}).limit(5).populate({path:'machineId',select:'name brand model code'}),ReservationModel.find(period).sort({createdAt:-1,_id:1}).limit(5).populate({path:'machineId',select:'name brand model code'}),ReservationModel.find({userId,status:'CONFIRMED',startDate:{$gte:parseBusinessDate(formatBusinessDate(n))}}).sort({startDate:1,_id:1}).limit(5).populate({path:'machineId',select:'name brand model code'})]);
  const qMap=Object.fromEntries(quoteRows.map(x=>[x._id,x.count]));const q=Object.fromEntries(STATUSES.quotes.map(s=>[s.toLowerCase(),qMap[s]||0]));q.total=Object.values(q).reduce((a,b)=>a+b,0);q.requiresDecision=q.quoted;
  const r=Object.fromEntries(STATUSES.reservations.map(s=>[s==='IN_PROGRESS'?'inProgress':s.toLowerCase(),reservationCounts[s]||0]));r.total=Object.values(r).reduce((a,b)=>a+b,0);
  return {quotes:q,reservations:r,upcomingReservations:nextReservations.map(x=>serializeReservation(x)),recentQuotes:latestQuotes.map(x=>serializeQuote(x)),recentReservations:latestReservations.map(x=>serializeReservation(x))};
 },
};}
export const dashboardService=createDashboardService();
