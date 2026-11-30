import {asyncHandler} from '../utils/asyncHandler.js';
import {sendPaginated,sendSuccess} from '../utils/apiResponse.js';
import {auditService} from '../services/audit.service.js';
export function createAuditController(service=auditService){return {list:asyncHandler(async(req,res)=>{const result=await service.list(req.validated.query);return sendPaginated(res,{message:'Registros de auditoría obtenidos.',data:result.rows,...result});}),get:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Registro de auditoría obtenido.',data:await service.get(req.params.id)}))};}
export const auditController=createAuditController();
