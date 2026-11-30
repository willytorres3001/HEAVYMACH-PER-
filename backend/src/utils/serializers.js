import { centsToSoles } from './money.js';
export function serializeUser(user) {
  const value = user?.toObject ? user.toObject() : { ...user };
  for (const key of ['password', '__v', 'passwordChangedAt']) delete value[key];
  return value;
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
