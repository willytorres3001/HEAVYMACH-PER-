import mongoose from 'mongoose';
import IntegrityLock from '../models/IntegrityLock.js';

// Atlas replica sets / sharded clusters provide the cross-process serialization point.
export async function withIntegrityTransaction(lockName, operation) {
  try { await IntegrityLock.updateOne({ _id: lockName }, { $setOnInsert: { version: 0 } }, { upsert: true }); }
  catch (error) { if (error?.code !== 11000) throw error; }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      await IntegrityLock.updateOne({ _id: lockName }, { $inc: { version: 1 } }, { session });
      result = await operation(session);
    });
    return result;
  } finally { await session.endSession(); }
}
