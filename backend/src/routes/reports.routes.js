import {Router} from 'express';
import {authenticate as defaultAuth} from '../middlewares/auth.middleware.js';
import {authorizeRoles} from '../middlewares/authorize.middleware.js';
import {validateRequest} from '../middlewares/validate.middleware.js';
import {operationalReportQuery,financialReportQuery,reservationReportQuery} from '../validators/reports.validator.js';
import {reportsController as c} from '../controllers/reports.controller.js';
export function createReportsRouter({controller=c,authenticate=defaultAuth}={}){const router=Router();
router.get('/reports/operational',authenticate,authorizeRoles('ADMIN','STAFF'),validateRequest(operationalReportQuery,'query'),controller.operational);
router.get('/reports/financial',authenticate,authorizeRoles('ADMIN'),validateRequest(financialReportQuery,'query'),controller.financial);
router.get('/reports/reservations',authenticate,authorizeRoles('ADMIN','STAFF'),validateRequest(reservationReportQuery,'query'),controller.reservations);
router.get('/reports/reservations/export',authenticate,authorizeRoles('ADMIN','STAFF'),validateRequest(reservationReportQuery,'query'),controller.reservationCsv);
router.get('/reports/financial/export',authenticate,authorizeRoles('ADMIN'),validateRequest(financialReportQuery,'query'),controller.financialCsv);return router;}
export default createReportsRouter();
