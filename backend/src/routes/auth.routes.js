import 'dotenv/config';
import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import { createAuthService } from '../services/auth.service.js';
import { registerSchema, loginSchema, googleLoginSchema } from '../validators/auth.validator.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { createAuthenticate } from '../middlewares/auth.middleware.js';
import { createAuthRateLimiters } from '../middlewares/rateLimit.middleware.js';

export function createAuthRouter({ service = createAuthService(), authenticate = createAuthenticate(), limiters = createAuthRateLimiters() } = {}) {
  const router = Router();
  const controller = createAuthController(service);
  router.post('/register', limiters.register, validateRequest(registerSchema), controller.register);
  router.post('/login', limiters.login, validateRequest(loginSchema), controller.login);
  router.post('/google', limiters.google ?? limiters.login, validateRequest(googleLoginSchema), controller.google);
  router.get('/me', authenticate, controller.me);
  return router;
}

export default createAuthRouter();
