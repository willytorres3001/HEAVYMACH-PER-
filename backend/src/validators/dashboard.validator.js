import { z } from 'zod';
import {parseBusinessDate} from '../utils/dates.js';
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(v=>{try{parseBusinessDate(v);return true;}catch{return false;}},'La fecha de calendario no existe.');
export const dashboardStatsQuery=z.object({startDate:date.optional(),endDate:date.optional()}).strict().refine(v=>(v.startDate===undefined)===(v.endDate===undefined),'Debe enviar startDate y endDate juntos.');
