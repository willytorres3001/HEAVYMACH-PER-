import { createServer } from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';
import { loadEnv } from './config/env.js';

async function startServer() {
  const env = loadEnv();
  await connectDatabase(env.MONGODB_URI);

  const server = createServer(createApp({ frontendUrl: env.FRONTEND_URL }));
  server.on('error', async (error) => {
    if (error.code === 'EADDRINUSE') console.error(`El puerto ${env.PORT} ya está en uso. Libérelo manualmente para iniciar HeavyMach API.`);
    else console.error(`Error del servidor HTTP: ${error.message}`);
    try { await disconnectDatabase(); } catch (closeError) { console.error(`No se pudo cerrar MongoDB: ${closeError.message}`); }
    process.exitCode = 1;
  });
  server.listen(env.PORT, '0.0.0.0', () => console.info(`HeavyMach API escuchando en el puerto ${env.PORT}.`));

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.info(`Señal ${signal} recibida; cerrando el servidor...`);
    const forceExit = setTimeout(() => {
      console.error('Tiempo de cierre agotado.');
      process.exit(1);
    }, 10000);
    forceExit.unref();

    server.close(async (error) => {
      try {
        await disconnectDatabase();
        if (error) throw error;
        process.exitCode = 0;
      } catch (shutdownError) {
        console.error(`Error al cerrar el servidor: ${shutdownError.message}`);
        process.exitCode = 1;
      } finally {
        clearTimeout(forceExit);
      }
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch(async (error) => {
  console.error(`No se pudo iniciar HeavyMach API: ${error.message}`);
  try { await disconnectDatabase(); } catch (closeError) {
    console.error(`No se pudo cerrar MongoDB: ${closeError.message}`);
  }
  process.exitCode = 1;
});
