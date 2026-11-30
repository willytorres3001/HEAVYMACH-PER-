import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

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
 } finally { await Probe.deleteMany({runId});await mongoose.disconnect(); }
});
