import mongoose from 'mongoose';
import AppError from './AppError.js';

export function parsePagination(query) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 10);
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError('Los parámetros page y limit no son válidos (limit máximo 100).', 422);
  }
  return { page, limit, skip: (page - 1) * limit };
}

export function safeSearch(value) {
  return String(value).trim().slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function validObjectIdOrThrow(value, field = 'id') {
  if (!mongoose.isValidObjectId(value)) throw new AppError(`El identificador ${field} no es válido.`, 422);
  return value;
}

export function duplicateKeyError(error, message) {
  if (error?.code === 11000) throw new AppError(message, 409);
  throw error;
}
