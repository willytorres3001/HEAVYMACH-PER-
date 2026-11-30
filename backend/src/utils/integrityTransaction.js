import mongoose from 'mongoose';
import IntegrityLock from '../models/IntegrityLock.js';

// Atlas replica sets / sharded clusters provide the cross-process serialization point.
export async function withIntegrityTransaction(lockNames, operation) {
  const names = [...new Set(Array.isArray(lockNames) ? lockNames : [lockNames])].sort();
  if (!names.length || names.some((name) => typeof name !== 'string' || !name)) throw new TypeError('Se requiere al menos un candado de integridad válido.');
  for (const name of names) {
    try { await IntegrityLock.updateOne({ _id: name }, { $setOnInsert: { version: 0 } }, { upsert: true }); }
    catch (error) { if (error?.code !== 11000) throw error; }
  }
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      // Sequential writes in a stable order make all cross-resource operations serialize safely.
      for (const name of names) await IntegrityLock.updateOne({ _id: name }, { $inc: { version: 1 } }, { session });
      result = await operation(session);
    });
    return result;
  } finally { await session.endSession(); }
}
