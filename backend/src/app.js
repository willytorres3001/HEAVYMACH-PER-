import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import apiRoutes from './routes/index.js';
import { errorMiddleware } from './middlewares/error.middleware.js';
import { notFoundMiddleware } from './middlewares/notFound.middleware.js';

export function createApp({ frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000', frontendUrls = process.env.FRONTEND_URLS || '', apiRoutes: routes = apiRoutes, globalRateLimitOptions = {} } = {}) {
  const app = express();
  app.disable('x-powered-by');
  // Render terminates one trusted proxy hop in front of the service.
  if (process.env.NODE_ENV === 'production') app.set('trust proxy', 1);
  app.use(helmet());
  const allowedOrigins = new Set([frontendUrl, ...frontendUrls.split(',').map((value) => value.trim()).filter(Boolean)]);
  app.use(cors({ origin(origin, callback) { callback(null, !origin || allowedOrigins.has(origin)); } }));
  app.use(express.json({ limit: '100kb' }));
  app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    ...globalRateLimitOptions,
    skip: (req) => req.method === 'GET' && req.baseUrl === '/api' && req.path === '/health',
  }));
  app.use('/api', routes);
  app.use(notFoundMiddleware);
  app.use(errorMiddleware);
  return app;
}

export default createApp();
