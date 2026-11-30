import {Router} from 'express';
import {authenticate as defaultAuth} from '../middlewares/auth.middleware.js';
import {authorizeRoles} from '../middlewares/authorize.middleware.js';
import {validateRequest} from '../middlewares/validate.middleware.js';
import {auditQuery} from '../validators/audit.validator.js';
import {auditController as c} from '../controllers/audit.controller.js';
export function createAuditRouter({controller=c,authenticate=defaultAuth}={}){const router=Router();router.get('/audit-logs',authenticate,authorizeRoles('ADMIN'),validateRequest(auditQuery,'query'),controller.list);router.get('/audit-logs/:id',authenticate,authorizeRoles('ADMIN'),controller.get);return router;}
export default createAuditRouter();
