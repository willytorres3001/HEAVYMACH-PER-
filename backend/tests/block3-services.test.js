import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuotesService} from '../src/services/quotes.service.js';
import {createReservationsService} from '../src/services/reservations.service.js';
import {createMaintenanceService} from '../src/services/maintenance.service.js';
import {quoteCreateSchema,quoteResponseSchema,maintenanceCreateSchema} from '../src/validators/rental.validators.js';

const oid='507f1f77bcf86cd799439011';
const future={startDate:'2099-01-02',endDate:'2099-01-04'};
const query=(value)=>({session(){return this;},then(resolve,reject){return Promise.resolve(value).then(resolve,reject);}});
const cleanAvailability={check:async()=>({available:true,machine:{_id:oid,dailyRateCents:30000},start:new Date('2099-01-02T05:00:00Z'),end:new Date('2099-01-04T05:00:00Z'),days:2}),assertAvailable(result){if(!result.available)throw Object.assign(new Error('conflict'),{statusCode:409});}};

test('quote creation snapshots the server rate and calculates estimated cents',async()=>{
 let inserted;const service=createQuotesService({UserModel:{findById:async()=>({_id:oid,active:true})},availability:cleanAvailability,QuoteModel:{create:async([data])=>[inserted={_id:oid,...data}]}});
 const result=await service.create({machineId:oid,...future,projectLocation:'Lima',workType:'Excavación',dailyHours:8},oid);
 assert.equal(inserted.estimatedTotalCents,60000);assert.equal(inserted.dailyRateCents,30000);assert.equal(result.estimatedTotal,600);assert.equal(inserted.status,'PENDING');
});

test('quote input rejects client supplied price and user fields; bad calendar dates fail',()=>{
 const good={machineId:oid,...future,projectLocation:'Lima',workType:'Carga',dailyHours:8};assert.equal(quoteCreateSchema.safeParse(good).success,true);assert.equal(quoteCreateSchema.safeParse({...good,userId:oid}).success,false);assert.equal(quoteCreateSchema.safeParse({...good,dailyRate:1}).success,false);assert.equal(quoteCreateSchema.safeParse({...good,startDate:'2099-02-30'}).success,false);
});

test('quote response computes operator and transport charges in integer cents',async()=>{
 const row={_id:oid,userId:oid,machineId:oid,status:'PENDING',includeOperator:true,includeTransport:true,rentalDays:2,dailyRateCents:30000,startDate:new Date('2099-01-02T05:00:00Z')};let update;
 const service=createQuotesService({QuoteModel:{findById:async()=>row,findOneAndUpdate:async(_f,u)=>{update=u.$set;return {...row,...u.$set};}}});
 await service.respond(oid,{operatorRate:100.5,transportCost:50,finalTotal:851,validUntil:'2099-01-01'},oid);
 assert.equal(update.finalTotalCents,85100);assert.equal(update.operatorRateCents,10050);assert.equal(update.transportCostCents,5000);assert.equal(quoteResponseSchema.safeParse({validUntil:'2099-01-01',finalTotal:1,unexpected:1}).success,false);
});

test('quote acceptance checks availability inside the machine integrity lock',async()=>{
 let lock,checkSession,update;const quote={_id:oid,userId:oid,machineId:oid,status:'QUOTED',validUntil:new Date('2099-01-01T23:59:59Z'),startDate:new Date('2099-01-02T05:00:00Z'),endDate:new Date('2099-01-04T05:00:00Z'),finalTotalCents:60000,respondedAt:new Date()};
 const service=createQuotesService({QuoteModel:{findOne:async()=>quote,findOneAndUpdate:async(_f,u,o)=>{update=u.$set;return {...quote,...u.$set};}},availability:{...cleanAvailability,check:async(args)=>(checkSession=args.session,{available:true})},withTransaction:async(name,fn)=>(lock=name,fn({sid:1}))});
 const accepted=await service.decide(oid,'ACCEPTED',oid);assert.equal(lock,`machine:${oid}`);assert.deepEqual(checkSession,{sid:1});assert.equal(update.status,'ACCEPTED');assert.equal(accepted.status,'ACCEPTED');
});

test('reservation conversion is idempotent and copies accepted quote total',async()=>{
 let created=0,stored=null,lock;const quote={_id:oid,userId:oid,machineId:oid,status:'ACCEPTED',startDate:new Date('2099-01-02T05:00:00Z'),endDate:new Date('2099-01-04T05:00:00Z'),rentalDays:2,finalTotalCents:85100};
 const service=createReservationsService({QuoteModel:{findOne:async()=>quote},ReservationModel:{findOne:()=>query(stored),create:async([data])=>{created++;stored={_id:oid,...data};return [stored];}},availability:cleanAvailability,withTransaction:async(name,fn)=>(lock=name,fn({}))});
 const a=await service.create(oid,oid),b=await service.create(oid,oid);assert.equal(created,1);assert.equal(a.total,851);assert.equal(b.total,851);assert.equal(lock,`machine:${oid}`);
});

test('reservation conversion rejects another customer and a quote not accepted',async()=>{
 const service=createReservationsService({QuoteModel:{findOne:async()=>null}});await assert.rejects(service.create(oid,oid),{statusCode:404});
 const other=createReservationsService({QuoteModel:{findOne:async()=>({_id:oid,userId:oid,status:'QUOTED'})}});await assert.rejects(other.create(oid,oid),{statusCode:409});
});

test('reservation state machine rejects impossible transitions before opening a transaction',async()=>{
 const service=createReservationsService({ReservationModel:{findById:async()=>({_id:oid,machineId:oid,status:'PENDING'})},withTransaction:async()=>{throw new Error('transaction should not run');}});
 await assert.rejects(service.changeStatus(oid,'COMPLETED',{},oid),{statusCode:409});
});

test('maintenance stores price in cents and uses the shared machine lock',async()=>{
 let lock,inserted;const service=createMaintenanceService({availability:cleanAvailability,withTransaction:async(name,fn)=>(lock=name,fn({})),MaintenanceModel:{create:async([data])=>[inserted={_id:oid,...data}]}});
 const output=await service.create({machineId:oid,type:'CORRECTIVE',startDate:'2099-01-02',endDate:'2099-01-03',description:'Reparación',cost:250.25},oid);
 assert.equal(lock,`machine:${oid}`);assert.equal(inserted.costCents,25025);assert.equal(output.cost,250.25);assert.equal(maintenanceCreateSchema.safeParse({machineId:oid,type:'BAD',startDate:future.startDate,endDate:future.endDate,description:'Falla'}).success,false);
});

test('maintenance rejects overlapping schedules and invalid terminal transitions',async()=>{
 const conflict=createMaintenanceService({availability:{...cleanAvailability,check:async()=>({available:false,reason:'RESERVATION_CONFLICT'}),assertAvailable(){throw Object.assign(new Error('conflict'),{statusCode:409});}},withTransaction:async(_key,fn)=>fn({})});
 await assert.rejects(conflict.create({machineId:oid,type:'PREVENTIVE',startDate:future.startDate,endDate:future.endDate,description:'Servicio'},oid),{statusCode:409});
 const completed=createMaintenanceService({MaintenanceModel:{findById:()=>query({_id:oid,machineId:oid,status:'COMPLETED'})},withTransaction:async(_key,fn)=>fn({})});await assert.rejects(completed.changeStatus(oid,'IN_PROGRESS',{},oid),{statusCode:409});
});
