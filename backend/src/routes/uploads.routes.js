import {Router} from 'express';
import {authenticate as defaultAuth} from '../middlewares/auth.middleware.js';
import {authorizeRoles} from '../middlewares/authorize.middleware.js';
import {receiveImage} from '../middlewares/upload.middleware.js';
import {uploadsController as c} from '../controllers/uploads.controller.js';
export function createUploadsRouter({controller=c,authenticate=defaultAuth}={}){const router=Router();router.post('/uploads/images',authenticate,authorizeRoles('ADMIN','STAFF'),receiveImage,controller.create);router.delete('/uploads/images/:id',authenticate,authorizeRoles('ADMIN'),controller.remove);return router;}
export default createUploadsRouter();
