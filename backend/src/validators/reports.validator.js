import { z } from 'zod';
import {parseBusinessDate} from '../utils/dates.js';
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{try{parseBusinessDate(v);return true;}catch{return false;}},'La fecha de calendario no existe.');
const base={startDate:date.optional(),endDate:date.optional(),categoryId:z.string().regex(/^[a-f\d]{24}$/i).optional(),machineId:z.string().regex(/^[a-f\d]{24}$/i).optional()};
const paging={page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(100).default(20)};
export const reportRange=z.object(base).strict().refine(v=>(v.startDate===undefined)===(v.endDate===undefined),'Debe enviar startDate y endDate juntos.');
export const operationalReportQuery=z.object({...base,location:z.string().trim().max(160).optional()}).strict().refine(v=>(v.startDate===undefined)===(v.endDate===undefined),'Debe enviar startDate y endDate juntos.');
export const financialReportQuery=z.object(base).strict().refine(v=>(v.startDate===undefined)===(v.endDate===undefined),'Debe enviar startDate y endDate juntos.');
export const reservationReportQuery=z.object({...base,...paging,status:z.enum(['PENDING','CONFIRMED','IN_PROGRESS','COMPLETED','CANCELLED']).optional(),userId:z.string().regex(/^[a-f\d]{24}$/i).optional(),code:z.string().trim().max(40).optional()}).strict().refine(v=>(v.startDate===undefined)===(v.endDate===undefined),'Debe enviar startDate y endDate juntos.');
