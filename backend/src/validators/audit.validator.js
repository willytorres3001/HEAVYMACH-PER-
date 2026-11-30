import { z } from 'zod';
import {parseBusinessDate} from '../utils/dates.js';
import { AUDIT_ACTIONS, AUDIT_RESOURCES } from '../constants/statuses.js';
const oid=z.string().regex(/^[a-f\d]{24}$/i);
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{try{parseBusinessDate(v);return true;}catch{return false;}},'La fecha de calendario no existe.');
export const auditQuery=z.object({actorId:oid.optional(),actorRole:z.enum(['ADMIN','STAFF','CLIENT']).optional(),action:z.enum(AUDIT_ACTIONS).optional(),resourceType:z.enum(AUDIT_RESOURCES).optional(),resourceId:oid.optional(),startDate:date.optional(),endDate:date.optional(),search:z.string().trim().max(100).optional(),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(25),sortBy:z.enum(['createdAt','action','resourceType']).default('createdAt'),sortOrder:z.enum(['asc','desc']).default('desc')}).strict().refine(v=>(v.startDate===undefined)===(v.endDate===undefined),'Debe enviar startDate y endDate juntos.');
