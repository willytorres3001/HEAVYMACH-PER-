import {auditService} from '../services/audit.service.js';
export async function auditRequest(req,{action,resourceType,resourceId,description,changes,metadata,actorId=req.user?._id,actorRole=req.user?.role,service=auditService}){return service.record({actorId,actorRole,action,resourceType,resourceId,description,changes,metadata,ipAddress:req.ip,userAgent:req.get?.('user-agent')});}
