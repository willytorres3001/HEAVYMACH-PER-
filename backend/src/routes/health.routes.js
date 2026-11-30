import { Router } from 'express';
import { isDatabaseConnected } from '../config/database.js';
import { sendSuccess } from '../utils/apiResponse.js';

const router = Router();

router.get('/health', (req, res) => {
  const connected = isDatabaseConnected();
  const data = {
    service: 'heavymach-backend',
    status: connected ? 'ok' : 'unavailable',
    database: connected ? 'connected' : 'disconnected',
    version: '1.0.0',
  };

  if (!connected) {
    return res.status(503).json({ success: false, message: 'La base de datos no está disponible.', data });
  }
  return sendSuccess(res, { message: 'HeavyMach API funcionando correctamente', data });
});

export default router;
