import mongoose from 'mongoose';
export const { Schema } = mongoose;
export const objectId = Schema.Types.ObjectId;
export const safeJson = { virtuals: true, transform(_doc, ret) { delete ret.__v; delete ret.password; delete ret.passwordChangedAt; return ret; } };
export const timestamps = { timestamps: true, toJSON: safeJson, toObject: { virtuals: true } };
export const cents = { type: Number, validate: { validator: Number.isSafeInteger, message: 'El importe debe expresarse en cÃ©ntimos enteros seguros.' } };
export function dateOrder(schema, start = 'startDate', end = 'endDate') {
  schema.path(end).validate(function isAfterStart(value) { return !this[start] || !value || value > this[start]; }, 'La fecha de devolución debe ser posterior al inicio.');
}
export function model(name, schema, collection) { return mongoose.models[name] || mongoose.model(name, schema, collection); }

