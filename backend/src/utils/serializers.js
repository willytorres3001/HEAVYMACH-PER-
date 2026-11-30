import { centsToSoles } from './money.js';
export function serializeUser(user) {
  const value = user?.toObject ? user.toObject() : { ...user };
  for (const key of ['password', '__v', 'passwordChangedAt']) delete value[key];
  return value;
}
export function serializeAuthenticatedUser(user) {
  const source = user?.toObject ? user.toObject() : user;
  const result = {};
  for (const key of ['_id', 'firstName', 'lastName', 'email', 'phone', 'role', 'active', 'createdAt', 'updatedAt']) {
    if (source?.[key] !== undefined) result[key] = source[key];
  }
  return result;
}
export function serializeMoneyFields(document, mapping) {
  const value = document?.toObject ? document.toObject() : { ...document };
  for (const [source, target] of Object.entries(mapping)) {
    if (value[source] !== undefined && value[source] !== null) value[target] = centsToSoles(value[source]);
    delete value[source];
  }
  delete value.__v;
  return value;
}
