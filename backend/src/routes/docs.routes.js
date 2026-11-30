import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import helmet from 'helmet';
import { openApiSpec } from '../openapi/spec.js';

const router=Router();
const enabled=()=>process.env.SWAGGER_ENABLED!=='false' && !(process.env.NODE_ENV==='production'&&process.env.SWAGGER_ENABLED!=='true');
const csp={directives:{defaultSrc:["'self'"],scriptSrc:["'self'","'unsafe-inline'"],styleSrc:["'self'","'unsafe-inline'"],imgSrc:["'self'",'data:'],connectSrc:["'self'"]}};
router.get('/docs.json',(req,res)=>enabled()?res.json(openApiSpec):res.status(404).json({success:false,message:'Documentación no disponible.'}));
router.use('/docs', (req,res,next)=>enabled()?next():res.status(404).json({success:false,message:'Documentación no disponible.'}), helmet.contentSecurityPolicy(csp), swaggerUi.serve, swaggerUi.setup(openApiSpec,{ explorer:true, swaggerOptions:{persistAuthorization:false} }));
export default router;
