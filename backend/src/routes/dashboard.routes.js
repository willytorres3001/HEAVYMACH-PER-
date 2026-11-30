import {Router} from 'express';
import {authenticate as defaultAuth} from '../middlewares/auth.middleware.js';
import {authorizeRoles} from '../middlewares/authorize.middleware.js';
import {validateRequest} from '../middlewares/validate.middleware.js';
import {dashboardStatsQuery} from '../validators/dashboard.validator.js';
import {dashboardController as c} from '../controllers/dashboard.controller.js';
export function createDashboardRouter({controller=c,authenticate=defaultAuth}={}){const router=Router();router.get('/dashboard/stats',authenticate,authorizeRoles('ADMIN','STAFF'),validateRequest(dashboardStatsQuery,'query'),controller.stats);router.get('/dashboard/my',authenticate,authorizeRoles('CLIENT'),controller.my);return router;}
export default createDashboardRouter();
