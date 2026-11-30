import mongoose from 'mongoose';
export const objectIdValidator = (value) => mongoose.isValidObjectId(value);
export const BUSINESS_DATE_TIMEZONE = 'America/Lima';
export function validateDateRange(start, end) {
  return start instanceof Date && end instanceof Date && Number.isFinite(start.getTime()) && Number.isFinite(end.getTime()) && end > start;
}
