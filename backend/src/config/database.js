import mongoose from 'mongoose';

export async function connectDatabase(uri) {
  mongoose.connection.on('error', (error) => {
    console.error(`Error de conexión con MongoDB: ${error.message}`);
  });

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.info('Conexión con MongoDB establecida.');
  return mongoose.connection;
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.info('Conexión con MongoDB cerrada.');
  }
}

export function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}
