import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import {createApp} from '../src/app.js';
import {createDashboardService} from '../src/services/dashboard.service.js';
import {createUploadsService} from '../src/services/uploads.service.js';
import {createAuditService} from '../src/services/audit.service.js';
import {toCsv} from '../src/utils/csv.js';
import {resolveRange} from '../src/utils/reportRange.js';
import {createDashboardRouter} from '../src/routes/dashboard.routes.js';
import {createReportsRouter} from '../src/routes/reports.routes.js';
import {createUploadsRouter} from '../src/routes/uploads.routes.js';
import {createAuditRouter} from '../src/routes/audit.routes.js';
import {dashboardStatsQuery} from '../src/validators/dashboard.validator.js';
import {auditMutation} from '../src/middlewares/audit-mutation.middleware.js';

const oid='507f1f77bcf86cd799439011';
const zeroModel={aggregate:async()=>[],countDocuments:async()=>0};
const auth=(req,_res,next)=>{const role=req.get('x-role');if(!role)return next(Object.assign(new Error('auth'),{statusCode:401}));req.user={_id:oid,role};next();};
const query=(value)=>({session(){return this;},then(resolve,reject){return Promise.resolve(value).then(resolve,reject);}});

test('empty dashboard returns stable zeroes and hides finance from STAFF',async()=>{
 const service=createDashboardService({MachineModel:zeroModel,CategoryModel:zeroModel,QuoteModel:zeroModel,ReservationModel:zeroModel,MaintenanceModel:zeroModel,now:()=>new Date('2026-06-15T18:00:00Z')});
 const result=await service.stats({},'STAFF');assert.equal(result.machines.availableToday,0);assert.equal(result.quotes.total,0);assert.equal(result.quotes.acceptanceRate,0);assert.equal(result.reservations.overdue,0);assert.equal('financial'in result,false);assert.equal(result.period.startDate,'2026-06-01');
});

test('ADMIN dashboard alone receives financial sums and time series',async()=>{
 const service=createDashboardService({MachineModel:zeroModel,CategoryModel:zeroModel,QuoteModel:zeroModel,ReservationModel:zeroModel,MaintenanceModel:zeroModel,now:()=>new Date('2026-06-15T18:00:00Z')});
 const result=await service.stats({},'ADMIN');assert.equal(result.financial.reservations.completedRentalAmounts,0);assert.equal(result.financial.completedMaintenanceCosts,0);assert.deepEqual(result.series.completedRentalAmounts,[{month:'2026-06',amount:0}]);
});

test('dashboard validates real dates and range helper limits long ranges',()=>{
 assert.equal(dashboardStatsQuery.safeParse({startDate:'2026-02-30',endDate:'2026-03-01'}).success,false);assert.throws(()=>resolveRange({startDate:'2024-01-01',endDate:'2026-01-01'},new Date(),366),{statusCode:422});
});

test('CSV escapes separators, quotes, newlines and formula payloads without changing numbers',()=>{
 const csv=toCsv(['Name','Amount'],[['=cmd|x','A, "B"\nC'],[-42,'plain']]);assert.match(csv,/^\uFEFF/);assert.match(csv,/'=cmd\|x/);assert.match(csv,/"A, ""B""\nC"/);assert.match(csv,/-42/);assert.match(csv,/\r\n/);
});

test('upload checks PNG signature and persists a Cloudinary asset without using real credentials',async()=>{
 let sent;const provider={config(){},uploader:{upload:async(_file,options)=>(sent=options,{secure_url:'https://res.cloudinary.com/demo/image/upload/x.png',public_id:options.public_id,format:'png',bytes:8,width:1,height:1})}};
 const service=createUploadsService({isConfigured:()=>true,provider,AssetModel:{create:async(data)=>({_id:oid,...data})}});const file={mimetype:'image/png',size:8,buffer:Buffer.from([137,80,78,71,13,10,26,10])};const asset=await service.upload(file,oid);assert.equal(asset.url.startsWith('https://'),true);assert.equal(asset.format,'png');assert.equal(sent.folder,'heavymach/machines');assert.equal(sent.overwrite,false);
});

test('upload rejects unsupported MIME, false file signatures and missing Cloudinary configuration',async()=>{
 const service=createUploadsService({isConfigured:()=>true,provider:{config(){},uploader:{upload:async()=>{throw new Error('should not run');}}}});
 await assert.rejects(service.upload({mimetype:'image/svg+xml',buffer:Buffer.from('<svg/>')},oid),{statusCode:422});await assert.rejects(service.upload({mimetype:'image/jpeg',buffer:Buffer.from('not jpeg')},oid),{statusCode:422});
 const offline=createUploadsService({isConfigured:()=>false});await assert.rejects(offline.upload({mimetype:'image/png',buffer:Buffer.from([137,80,78,71,13,10,26,10])},oid),{statusCode:503});
});

test('upload deletion rejects assets used by machines and only removes owned records',async()=>{
 let destroyed=0;const asset={_id:oid,url:'https://cloud/image.png',publicId:'heavy/owned',status:'ACTIVE',async save(){}};const provider={uploader:{destroy:async()=>{destroyed++;return {result:'ok'};}}};
 const service=createUploadsService({isConfigured:()=>true,provider,AssetModel:{findById:()=>query(asset)},MachineModel:{exists:()=>query(false)},withTransaction:async(_lock,fn)=>fn({})});
 const deleted=await service.remove(oid);assert.equal(deleted.status,'DELETED');assert.equal(destroyed,1);
 asset.status='ACTIVE';const used=createUploadsService({isConfigured:()=>true,provider,AssetModel:{findById:()=>query(asset)},MachineModel:{exists:()=>query(true)},withTransaction:async(_lock,fn)=>fn({})});await assert.rejects(used.remove(oid),{statusCode:409});assert.equal(destroyed,1);
});

test('audit write uses field allowlists and removes sensitive nested keys',async()=>{
 let inserted;const service=createAuditService({Model:{create:async([data])=>[inserted=data]}});
 await service.record({actorId:oid,actorRole:'ADMIN',action:'UPDATE',resourceType:'USER',resourceId:oid,description:'perfil',changes:{before:{role:'CLIENT',password:'hash'},after:{role:'STAFF',email:'a@example.test',documentNumber:'secret',arbitrary:'x'}},metadata:{filters:{startDate:'2026-01-01'},authorization:'secret'}});
 assert.deepEqual(inserted.changes,{before:{role:'CLIENT'},after:{role:'STAFF'}});assert.deepEqual(inserted.metadata,{filters:{startDate:'2026-01-01'}});assert.equal(JSON.stringify(inserted).includes('secret'),false);
});

test('audit failure is observable but does not return a false mutation failure',async()=>{
 const events=[];let body;
 const middleware=auditMutation({action:'UPDATE',resourceType:'USER',description:'test',service:{record:async()=>{throw new Error('audit unavailable');}},logger:{error:(line)=>events.push(JSON.parse(line))}});
 const req={user:{_id:oid,role:'ADMIN'},ip:'127.0.0.1',get:()=> 'test-agent'};
 const res={statusCode:200,json:(value)=>{body=value;return value;}};
 let proceed;middleware(req,res,()=>{proceed=true;});assert.equal(proceed,true);await res.json({success:true,data:{_id:oid}});assert.equal(body.success,true);assert.equal(events[0].event,'audit_write_failed');assert.equal(events[0].resourceId,oid);
});

test('Swagger UI and JSON expose the implemented API contract',async()=>{
 const app=createApp();const json=await request(app).get('/api/docs.json').expect(200);assert.equal(json.body.openapi,'3.0.3');assert.ok(json.body.paths['/reservations/{id}/status']);assert.ok(json.body.components.securitySchemes.bearerAuth);assert.ok(Object.values(json.body.paths).reduce((n,path)=>n+Object.keys(path).length,0)>=50);
 const ui=await request(app).get('/api/docs/').expect(200);assert.match(ui.text,/swagger-ui/);assert.match(ui.headers['content-security-policy'],/unsafe-inline/);
});

test('Swagger is hidden in production unless explicitly enabled',async()=>{
 const oldNode=process.env.NODE_ENV,oldSwagger=process.env.SWAGGER_ENABLED;process.env.NODE_ENV='production';delete process.env.SWAGGER_ENABLED;
 try{await request(createApp()).get('/api/docs.json').expect(404);}finally{if(oldNode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=oldNode;if(oldSwagger===undefined)delete process.env.SWAGGER_ENABLED;else process.env.SWAGGER_ENABLED=oldSwagger;}
});

test('dashboard and reports enforce role boundaries; audit endpoints are ADMIN-only',async()=>{
 const dash={stats:(_req,res)=>res.json({success:true,data:{}}),my:(_req,res)=>res.json({success:true,data:{}})};
 const report={operational:(_req,res)=>res.json({success:true,data:{}}),financial:(_req,res)=>res.json({success:true,data:{}}),reservations:(_req,res)=>res.json({success:true,data:[],pagination:{}}),reservationCsv:(_req,res)=>res.send('csv'),financialCsv:(_req,res)=>res.send('csv')};
 const audit={list:(_req,res)=>res.json({success:true,data:[]}),get:(_req,res)=>res.json({success:true,data:{}})};
 const routes=(await import('express')).Router();routes.use(createDashboardRouter({controller:dash,authenticate:auth}));routes.use(createReportsRouter({controller:report,authenticate:auth}));routes.use(createAuditRouter({controller:audit,authenticate:auth}));
 const server=createApp({apiRoutes:routes});
 assert.equal((await request(server).get('/api/dashboard/stats').set('x-role','STAFF')).status,200);assert.equal((await request(server).get('/api/dashboard/my').set('x-role','ADMIN')).status,403);assert.equal((await request(server).get('/api/dashboard/my').set('x-role','CLIENT')).status,200);
 assert.equal((await request(server).get('/api/reports/financial').set('x-role','STAFF')).status,403);assert.equal((await request(server).get('/api/reports/operational').set('x-role','CLIENT')).status,403);assert.equal((await request(server).get('/api/audit-logs').set('x-role','STAFF')).status,403);assert.equal((await request(server).get('/api/audit-logs').set('x-role','ADMIN')).status,200);
});

test('upload endpoints authorize staff/admin before multipart parsing and keep delete ADMIN-only',async()=>{
 let creates=0,deletes=0;const controller={create:(_req,res)=>{creates++;res.json({success:true,data:{}});},remove:(_req,res)=>{deletes++;res.json({success:true,data:{}});}};const routes=createUploadsRouter({controller,authenticate:auth});const server=createApp({apiRoutes:(await import('express')).Router().use(routes)});
 assert.equal((await request(server).post('/api/uploads/images').set('x-role','CLIENT')).status,403);assert.equal((await request(server).delete(`/api/uploads/images/${oid}`).set('x-role','STAFF')).status,403);assert.equal(creates,0);assert.equal(deletes,0);
});
