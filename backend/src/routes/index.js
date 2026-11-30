import { Router } from 'express';
import healthRoutes from './health.routes.js';
import authRoutes from './auth.routes.js';
import resourceRoutes from './resource.routes.js';
import rentalRoutes from './rental.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import uploadRoutes from './uploads.routes.js';
import reportRoutes from './reports.routes.js';
import auditRoutes from './audit.routes.js';
import docsRoutes from './docs.routes.js';

const router = Router();
router.use(docsRoutes);
router.use(healthRoutes);
router.use('/auth', authRoutes);
router.use(resourceRoutes);
router.use(rentalRoutes);
router.use(dashboardRoutes);
router.use(uploadRoutes);
router.use(reportRoutes);
router.use(auditRoutes);

export default router;
