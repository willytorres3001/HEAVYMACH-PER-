import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { dashboardService } from '../services/dashboard.service.js';
export function createDashboardController(service=dashboardService){return {stats:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Estadísticas consultadas correctamente.',data:await service.stats(req.validated.query,req.user.role)})),my:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Resumen de actividad obtenido correctamente.',data:await service.my(req.user._id)}))};}
export const dashboardController=createDashboardController();
