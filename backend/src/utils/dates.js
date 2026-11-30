const DAY = 86400000;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
export function parseBusinessDate(value) {
  if (value instanceof Date) {
    if (!Number.isFinite(value.getTime())) throw new TypeError('La fecha no es válida.');
    return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()) + 5 * 60 * 60 * 1000);
  }
  if (typeof value !== 'string') throw new TypeError('La fecha debe usar el formato YYYY-MM-DD.');
  const match = DATE_PATTERN.exec(value);
  if (!match) throw new TypeError('La fecha debe usar el formato YYYY-MM-DD.');
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) throw new RangeError('La fecha de calendario no existe.');
  // A medianoche comercial de Lima (UTC-05:00), independiente del host.
  return new Date(date.getTime() + 5 * 60 * 60 * 1000);
}
export function formatBusinessDate(value) {
  const date = parseBusinessDate(value);
  return new Date(date.getTime() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
export function rentalDays(start, end) {
  const from = parseBusinessDate(start); const to = parseBusinessDate(end);
  const days = (to - from) / DAY;
  if (!Number.isInteger(days) || days < 1) throw new RangeError('La devolución debe ser posterior al inicio por al menos un día.');
  return days;
}
export function overlaps(startA, endA, startB, endB) {
  return parseBusinessDate(startA) < parseBusinessDate(endB) && parseBusinessDate(endA) > parseBusinessDate(startB);
}
