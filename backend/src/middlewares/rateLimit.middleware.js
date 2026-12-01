import { rateLimit } from 'express-rate-limit';

function json429(_req, res) { res.status(429).json({ success: false, message: 'Demasiadas solicitudes. Inténtelo nuevamente más tarde.' }); }
export function createAuthRateLimiters({ loginLimit = Number(process.env.AUTH_LOGIN_LIMIT || 10), loginWindowMs = Number(process.env.AUTH_LOGIN_WINDOW_MS || 15 * 60 * 1000), registerLimit = Number(process.env.AUTH_REGISTER_LIMIT || 5), registerWindowMs = Number(process.env.AUTH_REGISTER_WINDOW_MS || 60 * 60 * 1000) } = {}) {
  return {
    login: rateLimit({ windowMs: loginWindowMs, limit: loginLimit, standardHeaders: 'draft-7', legacyHeaders: false, handler: json429 }),
    google: rateLimit({ windowMs: loginWindowMs, limit: loginLimit, standardHeaders: 'draft-7', legacyHeaders: false, handler: json429 }),
    register: rateLimit({ windowMs: registerWindowMs, limit: registerLimit, standardHeaders: 'draft-7', legacyHeaders: false, handler: json429 }),
  };
}
