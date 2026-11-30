import { Router } from 'express';
import { resourcesController as c } from '../controllers/resources.controller.js';
import { authenticate as defaultAuthenticate, createOptionalAuthenticate } from '../middlewares/auth.middleware.js';
import { authorizeRoles } from '../middlewares/authorize.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { profileSchema, passwordChangeSchema, adminUserCreateSchema, adminUserUpdateSchema, roleSchema, statusSchema, categoryCreateSchema, categoryUpdateSchema, machineCreateSchema, machineUpdateSchema, availabilitySchema } from '../validators/resource.validator.js';

const admin = authorizeRoles('ADMIN');
const staff = authorizeRoles('ADMIN', 'STAFF');
export function createResourceRouter({ controller = c, authenticate = defaultAuthenticate } = {}) {
  const router = Router(); const optionalAuth = createOptionalAuthenticate(authenticate);
  router.patch('/users/me', authenticate, validateRequest(profileSchema), controller.updateMe);
  router.patch('/users/me/password', authenticate, validateRequest(passwordChangeSchema), controller.changePassword);
  router.get('/users', authenticate, admin, controller.usersList);
  router.post('/users', authenticate, admin, validateRequest(adminUserCreateSchema), controller.userCreate);
  router.get('/users/:id', authenticate, admin, controller.userGet);
  router.patch('/users/:id', authenticate, admin, validateRequest(adminUserUpdateSchema), controller.userUpdate);
  router.patch('/users/:id/role', authenticate, admin, validateRequest(roleSchema), controller.userRole);
  router.patch('/users/:id/status', authenticate, admin, validateRequest(statusSchema), controller.userStatus);
  router.get('/categories', optionalAuth, controller.categoriesList);
  router.get('/categories/:id', optionalAuth, controller.categoryGet);
  router.post('/categories', authenticate, admin, validateRequest(categoryCreateSchema), controller.categoryCreate);
  router.put('/categories/:id', authenticate, admin, validateRequest(categoryUpdateSchema), controller.categoryUpdate);
  router.delete('/categories/:id', authenticate, admin, controller.categoryRemove);
  router.get('/machines', optionalAuth, controller.machinesPublicList);
  router.get('/machines/:id/availability', validateRequest(availabilitySchema, 'query'), controller.machineAvailability);
  router.get('/machines/:id', optionalAuth, controller.machinePublicGet);
  router.post('/machines', authenticate, staff, validateRequest(machineCreateSchema), controller.machineCreate);
  router.put('/machines/:id', authenticate, staff, validateRequest(machineUpdateSchema), controller.machineUpdate);
  router.delete('/machines/:id', authenticate, admin, controller.machineRemove);
  return router;
}
export default createResourceRouter();
