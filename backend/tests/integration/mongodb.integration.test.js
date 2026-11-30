import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import express from 'express';
import request from 'supertest';
import Quote from '../../src/models/Quote.js';
import { createRentalController } from '../../src/controllers/rental.controller.js';
import { createRentalRouter } from '../../src/routes/rental.routes.js';
import { createQuotesService } from '../../src/services/quotes.service.js';
import { errorMiddleware } from '../../src/middlewares/error.middleware.js';

const uri=process.env.MONGODB_TEST_URI;
function assertIsolatedTestUri(value){
 if(!value)throw new Error('MONGODB_TEST_URI is required.');
 const database=new URL(value).pathname.replace(/^\//,'').split('?')[0];
 if(!/^heavymach_test(?:_[a-z0-9]+)?$/i.test(database)||database.toLowerCase()==='heavymach_db')throw new Error('Integration tests only accept a database named heavymach_test or heavymach_test_<suffix>.');
 if(process.env.NODE_ENV!=='test')throw new Error('Integration tests require NODE_ENV=test.');
 return database;
}

test('MongoDB isolated integration (MONGODB_TEST_URI)',{skip:uri?'': 'MONGODB_TEST_URI not set; real database integration not run'},async(t)=>{
 assertIsolatedTestUri(uri);
 await mongoose.connect(uri,{serverSelectionTimeoutMS:5000});
 const hello=await mongoose.connection.db.admin().command({hello:1});
 const replica=Boolean(hello.setName||hello.msg==='isdbgrid');
 const schema=new mongoose.Schema({runId:{type:String,required:true},key:{type:String,required:true}});
 schema.index({runId:1,key:1},{unique:true});
 const Probe=mongoose.models.HeavyMachIntegrationProbe||mongoose.model('HeavyMachIntegrationProbe',schema,'heavymach_integration_probes');
 await Probe.init();
 const runId=`run-${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
 try{
  await t.test('unique index rejects duplicate isolated probe keys',async()=>{
   await Probe.create({runId,key:'unique'});
   await assert.rejects(Probe.create({runId,key:'unique'}),(error)=>error?.code===11000);
  });
  await t.test('transaction rolls back a probe write on replica set', {skip:replica?'':'MongoDB is not a replica set or sharded cluster'}, async()=>{
   const session=await mongoose.startSession();
   try{await assert.rejects(session.withTransaction(async()=>{await Probe.create([{runId,key:'rollback'}],{session});throw new Error('intentional rollback');}),/intentional rollback/);assert.equal(await Probe.countDocuments({runId,key:'rollback'}),0);}
   finally{await session.endSession();}
  });
  await t.test('commercial response persists and is readable by the quote owner', async () => {
    const ownerId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();
    const otherId = new mongoose.Types.ObjectId();
    const respondedAt = new Date('2026-11-30T17:00:00Z');
    const row = await Quote.create({
      code: runId, userId: ownerId, machineId: new mongoose.Types.ObjectId(),
      startDate: new Date('2026-12-05T05:00:00Z'), endDate: new Date('2026-12-08T05:00:00Z'),
      projectLocation: 'Lima', workType: 'Excavación', dailyHours: 8, rentalDays: 3,
      dailyRateCents: 152500, estimatedTotalCents: 457500
    });
    const actors = {
      admin: { _id: adminId, role: 'ADMIN' },
      owner: { _id: ownerId, role: 'CLIENT' },
      other: { _id: otherId, role: 'CLIENT' },
    };
    const app = express();
    app.use(express.json());
    app.use(createRentalRouter({
      controller: createRentalController({ quotes: createQuotesService({ now: () => respondedAt }) }),
      authenticate: (req, _res, next) => { req.user = actors[req.get('x-test-actor')]; next(); },
      audit: { record: async () => {} },
    }));
    app.use(errorMiddleware);

    const path = '/quotes/' + row._id;
    const staffObservations = 'Alquiler por 3 días, con 8 horas diarias. No incluye operador ni transporte.';
    const payload = { finalTotal: 4575, validUntil: '2026-12-04', staffObservations };
    try {
      await request(app).patch(path + '/respond').set('x-test-actor', 'admin')
        .send({ ...payload, respondedAt: respondedAt.toISOString() }).expect(422);
      await assert.rejects(Quote.findOneAndUpdate({ _id: row._id }, {
        $set: { status: 'QUOTED', finalTotalCents: 457500, validUntil: new Date('2026-12-05T04:59:59.999Z') },
      }, { runValidators: true }), { name: 'ValidationError' });
      const response = await request(app).patch(path + '/respond').set('x-test-actor', 'admin').send(payload).expect(200);
      assert.equal(response.body.data.staffObservations, staffObservations);
      const stored = await Quote.findById(row._id).lean();
      assert.equal(stored.status, 'QUOTED');
      assert.equal(stored.finalTotalCents, 457500);
      assert.equal(stored.validUntil.toISOString(), '2026-12-05T04:59:59.999Z');
      assert.equal(stored.staffObservations, staffObservations);
      assert.equal(stored.respondedAt.toISOString(), respondedAt.toISOString());
      assert.equal(String(stored.respondedBy), String(adminId));

      const { body } = await request(app).get(path).set('x-test-actor', 'owner').expect(200);
      assert.equal(body.data.status, 'QUOTED');
      assert.equal(body.data.finalTotal, 4575);
      assert.equal(body.data.validUntil, '2026-12-04');
      assert.equal(body.data.respondedAt, respondedAt.toISOString());
      assert.equal('staffObservations' in body.data, false);
      await request(app).get(path).set('x-test-actor', 'other').expect(404);
      await request(app).patch(path + '/respond').set('x-test-actor', 'admin').send(payload).expect(409);
    } finally {
      await Quote.deleteOne({ _id: row._id });
    }
  });
 } finally { await Probe.deleteMany({runId});await mongoose.disconnect(); }
});
