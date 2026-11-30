import { z } from 'zod';
import {parseBusinessDate} from '../utils/dates.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'El identificador no es válido.');
const businessDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe tener formato YYYY-MM-DD.').refine((value)=>{try{parseBusinessDate(value);return true;}catch{return false;}},'La fecha de calendario no existe.');
const text = (min, max) => z.string().trim().min(min).max(max);
const money = z.number().finite().min(0).max(Number.MAX_SAFE_INTEGER / 100);
const search = z.string().trim().max(100).optional();
const pageFields = { page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(10), search, sortOrder: z.enum(['asc', 'desc']).default('desc') };

export const quoteCreateSchema = z.object({
  machineId: objectId, startDate: businessDate, endDate: businessDate, projectLocation: text(2, 200), workType: text(2, 120),
  dailyHours: z.number().finite().gt(0).max(24), includeOperator: z.boolean().default(false), includeTransport: z.boolean().default(false), observations: z.string().trim().max(2000).optional(),
}).strict();
export const quoteResponseSchema = z.object({
  operatorRate: money.optional(), transportCost: money.optional(), finalTotal: money.optional(), staffObservations: z.string().trim().max(2000).optional(), validUntil: businessDate,
}).strict();
export const quoteDecisionSchema = z.object({ decision: z.enum(['ACCEPTED', 'REJECTED']) }).strict();
export const emptyBodySchema = z.object({}).strict();
export const quoteOwnQuerySchema = z.object({ ...pageFields, status: z.enum(['PENDING', 'QUOTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED']).optional(), machineId: objectId.optional(), sortBy: z.enum(['createdAt', 'startDate', 'validUntil', 'status']).default('createdAt') }).strict();
export const quoteAdminQuerySchema = z.object({ ...pageFields, status: z.enum(['PENDING', 'QUOTED', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED']).optional(), userId: objectId.optional(), machineId: objectId.optional(), startDate: businessDate.optional(), endDate: businessDate.optional(), sortBy: z.enum(['createdAt', 'startDate', 'validUntil', 'status']).default('createdAt') }).strict();

export const reservationCreateSchema = z.object({ quoteId: objectId }).strict();
export const reservationStatusSchema = z.object({ status: z.enum(['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']), observations: z.string().trim().max(2000).optional() }).strict().superRefine((value, ctx) => {
  if (value.observations !== undefined && value.status !== 'COMPLETED') ctx.addIssue({ code: 'custom', path: ['observations'], message: 'Las observaciones solo se aceptan al registrar la devolución.' });
});
export const cancellationRequestSchema = z.object({ reason: text(3, 1000) }).strict();
export const cancellationResolutionSchema = z.object({ decision: z.literal('REJECTED') }).strict();
export const reservationOwnQuerySchema = z.object({ ...pageFields, status: z.enum(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(), machineId: objectId.optional(), sortBy: z.enum(['createdAt', 'startDate', 'endDate', 'status']).default('createdAt') }).strict();
export const reservationAdminQuerySchema = z.object({ ...pageFields, status: z.enum(['PENDING', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(), userId: objectId.optional(), machineId: objectId.optional(), startDate: businessDate.optional(), endDate: businessDate.optional(), sortBy: z.enum(['createdAt', 'startDate', 'endDate', 'status']).default('createdAt') }).strict();

export const maintenanceCreateSchema = z.object({ machineId: objectId, type: z.enum(['PREVENTIVE', 'CORRECTIVE']), startDate: businessDate, endDate: businessDate, description: text(2, 2000), cost: money.optional(), observations: z.string().trim().max(2000).optional() }).strict();
export const maintenanceUpdateSchema = z.object({ type: z.enum(['PREVENTIVE', 'CORRECTIVE']).optional(), startDate: businessDate.optional(), endDate: businessDate.optional(), description: text(2, 2000).optional(), cost: money.optional(), observations: z.string().trim().max(2000).optional() }).strict().refine((value) => Object.keys(value).length > 0, 'Debe enviar al menos un campo.');
export const maintenanceStatusSchema = z.object({ status: z.enum(['IN_PROGRESS', 'COMPLETED', 'CANCELLED']), operationalStatus: z.enum(['OPERATIONAL', 'OUT_OF_SERVICE']).optional(), cost: money.optional(), observations: z.string().trim().max(2000).optional() }).strict().superRefine((value, ctx) => {
  if (value.status === 'COMPLETED' && !value.operationalStatus) ctx.addIssue({ code: 'custom', path: ['operationalStatus'], message: 'Indique OPERATIONAL u OUT_OF_SERVICE al completar.' });
  if (value.status !== 'COMPLETED' && (value.operationalStatus !== undefined || value.cost !== undefined || value.observations !== undefined)) ctx.addIssue({ code: 'custom', message: 'Los datos de cierre solo se aceptan al completar.' });
});
export const maintenanceQuerySchema = z.object({ ...pageFields, machineId: objectId.optional(), type: z.enum(['PREVENTIVE', 'CORRECTIVE']).optional(), status: z.enum(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']).optional(), startDate: businessDate.optional(), endDate: businessDate.optional(), sortBy: z.enum(['createdAt', 'startDate', 'endDate', 'status']).default('createdAt') }).strict();
