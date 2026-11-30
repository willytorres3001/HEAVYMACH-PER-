import { Router } from 'express';
import { resourcesController as c } from '../controllers/resources.controller.js';
import { authenticate as defaultAuthenticate, createOptionalAuthenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/authorize.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { auditMutation } from '../middlewares/audit-mutation.middleware.js';
import { auditService } from '../services/audit.service.js';
import { profileSchema, passwordChangeSchema, adminUserCreateSchema, adminUserUpdateSchema, roleSchema, statusSchema, categoryCreateSchema, categoryUpdateSchema, machineCreateSchema, machineUpdateSchema, availabilitySchema } from '../validators/resource.validator.js';

const admin = authorizeRoles('ADMIN');
const staff = authorizeRoles('ADMIN', 'STAFF');
export function createResourceRouter({ controller = c, authenticate = defaultAuthenticate, audit = auditService } = {}) {
  const auditFor=(options)=>auditMutation({...options,service:audit});
  const router = Router(); const optionalAuth = createOptionalAuthenticate(authenticate);
  router.patch('/users/me', authenticate, validateRequest(profileSchema), auditFor({action:'UPDATE',resourceType:'USER',description:'Perfil propio actualizado.'}), controller.updateMe);
  router.patch('/users/me/password', authenticate, validateRequest(passwordChangeSchema), auditFor({action:'UPDATE',resourceType:'USER',description:'Contraseña propia modificada.'}), controller.changePassword);
  router.get('/users', authenticate, admin, controller.usersList);
  router.post('/users', authenticate, admin, validateRequest(adminUserCreateSchema), auditFor({action:'CREATE',resourceType:'USER',description:'Usuario creado administrativamente.'}), controller.userCreate);
  router.get('/users/:id', authenticate, admin, controller.userGet);
  router.patch('/users/:id', authenticate, admin, validateRequest(adminUserUpdateSchema), auditFor({action:'UPDATE',resourceType:'USER',description:'Datos de usuario actualizados.'}), controller.userUpdate);
  router.patch('/users/:id/role', authenticate, admin, validateRequest(roleSchema), auditFor({action:'ROLE_CHANGE',resourceType:'USER',description:'Rol de usuario modificado.',transactional:true}), controller.userRole);
  router.patch('/users/:id/status', authenticate, admin, validateRequest(statusSchema), auditFor({action:(req)=>req.validated.body.active?'ACTIVATE':'DEACTIVATE',resourceType:'USER',description:'Estado de usuario modificado.',transactional:true}), controller.userStatus);
  router.get('/categories', optionalAuth, controller.categoriesList);
  router.get('/categories/:id', optionalAuth, controller.categoryGet);
  router.post('/categories', authenticate, admin, validateRequest(categoryCreateSchema), auditFor({action:'CREATE',resourceType:'CATEGORY',description:'Categoría creada.'}), controller.categoryCreate);
  router.put('/categories/:id', authenticate, admin, validateRequest(categoryUpdateSchema), auditFor({action:(req)=>req.validated.body.active===true?'ACTIVATE':req.validated.body.active===false?'DEACTIVATE':'UPDATE',resourceType:'CATEGORY',description:'Categoría actualizada.'}), controller.categoryUpdate);
  router.delete('/categories/:id', authenticate, admin, auditFor({action:'DEACTIVATE',resourceType:'CATEGORY',description:'Categoría desactivada.'}), controller.categoryRemove);
  router.get('/machines', optionalAuth, controller.machinesPublicList);
  router.get('/machines/:id/availability', validateRequest(availabilitySchema, 'query'), controller.machineAvailability);
  router.get('/machines/:id', optionalAuth, controller.machinePublicGet);
  router.post('/machines', authenticate, staff, validateRequest(machineCreateSchema), auditFor({action:'CREATE',resourceType:'MACHINE',description:'Maquinaria creada.'}), controller.machineCreate);
  router.put('/machines/:id', authenticate, staff, validateRequest(machineUpdateSchema), auditFor({action:(req)=>req.validated.body.operationalStatus?'STATUS_CHANGE':req.validated.body.active===true?'ACTIVATE':req.validated.body.active===false?'DEACTIVATE':'UPDATE',resourceType:'MACHINE',description:'Maquinaria actualizada.'}), controller.machineUpdate);
  router.delete('/machines/:id', authenticate, admin, auditFor({action:'DEACTIVATE',resourceType:'MACHINE',description:'Maquinaria desactivada.'}), controller.machineRemove);
  return router;
}
export default createResourceRouter();
