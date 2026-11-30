import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import resourceRoutes from './resource.routes.js';

const router = Router();
router.use(healthRoutes);
router.use('/auth', authRoutes);
router.use(resourceRoutes);

export default router;
