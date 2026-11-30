import { asyncHandler } from '../utils/asyncHandler.js';
import { sendPaginated, sendSuccess } from '../utils/apiResponse.js';
import { quotesService } from '../services/quotes.service.js';
import { reservationsService } from '../services/reservations.service.js';
import { maintenanceService } from '../services/maintenance.service.js';
export function createRentalController({quotes=quotesService,reservations=reservationsService,maintenance=maintenanceService}={}) { return {
 quoteCreate:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Solicitud de cotización creada.',data:await quotes.create(req.validated.body,req.user._id),statusCode:201})),
 quoteOwnList:asyncHandler(async(req,res)=>{const x=await quotes.listOwn(req.user._id,req.validated.query);return sendPaginated(res,{message:'Cotizaciones obtenidas.',data:x.rows,...x});}),
 quoteAdminList:asyncHandler(async(req,res)=>{const x=await quotes.listAdmin(req.validated.query);return sendPaginated(res,{message:'Cotizaciones obtenidas.',data:x.rows,...x});}),
 quoteGet:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Cotización obtenida.',data:await quotes.get(req.params.id,{userId:req.user.role==='CLIENT'?req.user._id:undefined,admin:['ADMIN','STAFF'].includes(req.user.role)})})),
 quoteRespond:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Cotización respondida.',data:await quotes.respond(req.params.id,req.validated.body,req.user._id)})),
 quoteDecide:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Decisión registrada.',data:await quotes.decide(req.params.id,req.validated.body.decision,req.user._id)})),
 quoteCancel:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Cotización cancelada.',data:await quotes.cancel(req.params.id,{userId:req.user.role==='CLIENT'?req.user._id:undefined,admin:['ADMIN','STAFF'].includes(req.user.role)})})),
 reservationCreate:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Reserva creada.',data:await reservations.create(req.validated.body.quoteId,req.user._id),statusCode:201})),
 reservationOwnList:asyncHandler(async(req,res)=>{const x=await reservations.list(req.validated.query,{userId:req.user._id});return sendPaginated(res,{message:'Reservas obtenidas.',data:x.rows,...x});}),
 reservationAdminList:asyncHandler(async(req,res)=>{const x=await reservations.list(req.validated.query,{staff:true});return sendPaginated(res,{message:'Reservas obtenidas.',data:x.rows,...x});}),
 reservationGet:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Reserva obtenida.',data:await reservations.get(req.params.id,{userId:req.user.role==='CLIENT'?req.user._id:undefined,staff:['ADMIN','STAFF'].includes(req.user.role)})})),
 reservationStatus:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Estado de reserva actualizado.',data:await reservations.changeStatus(req.params.id,req.validated.body.status,req.validated.body,req.user._id,req.user.role)})),
 cancellationRequest:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Solicitud de cancelación registrada.',data:await reservations.requestCancel(req.params.id,req.user._id,req.validated.body.reason)})),
 cancellationResolve:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Solicitud de cancelación rechazada.',data:await reservations.resolveCancel(req.params.id,req.user._id,false)})),
 maintenanceCreate:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Mantenimiento programado.',data:await maintenance.create(req.validated.body,req.user._id),statusCode:201})),
 maintenanceList:asyncHandler(async(req,res)=>{const x=await maintenance.list(req.validated.query);return sendPaginated(res,{message:'Mantenimientos obtenidos.',data:x.rows,...x});}),
 maintenanceGet:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Mantenimiento obtenido.',data:await maintenance.get(req.params.id)})),
 maintenanceUpdate:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Mantenimiento actualizado.',data:await maintenance.update(req.params.id,req.validated.body,req.user._id)})),
 maintenanceStatus:asyncHandler(async(req,res)=>sendSuccess(res,{message:'Estado de mantenimiento actualizado.',data:await maintenance.changeStatus(req.params.id,req.validated.body.status,req.validated.body,req.user._id)})),
};}
export const rentalController=createRentalController();
