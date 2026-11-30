const MAX = Number.MAX_SAFE_INTEGER;
export function solesToCents(value, { allowNegative = false } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new TypeError('El importe debe ser un número finito.');
  if (!allowNegative && value < 0) throw new RangeError('El importe no puede ser negativo.');
  const scaled = value * 100;
  if (!Number.isSafeInteger(Math.round(scaled)) || Math.abs(scaled) > MAX) throw new RangeError('El importe excede el rango seguro.');
  if (Math.abs(scaled - Math.round(scaled)) > 1e-8) throw new RangeError('El importe no puede tener más de dos decimales.');
  return Math.round(scaled);
}
export function centsToSoles(cents) {
  if (!Number.isSafeInteger(cents)) throw new TypeError('Los céntimos deben ser un entero seguro.');
  return cents / 100;
}
export function isValidCents(value, { allowZero = true, allowNegative = false } = {}) {
  return Number.isSafeInteger(value) && (allowNegative || value >= (allowZero ? 0 : 1));
}
