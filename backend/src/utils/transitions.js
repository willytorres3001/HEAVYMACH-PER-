import AppError from './AppError.js';

export const STATE_TRANSITIONS = Object.freeze({
  quote: Object.freeze({ PENDING: ['QUOTED', 'CANCELLED'], QUOTED: ['ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED'], ACCEPTED: [], REJECTED: [], CANCELLED: [], EXPIRED: [] }),
  reservation: Object.freeze({ PENDING: ['CONFIRMED', 'CANCELLED'], CONFIRMED: ['IN_PROGRESS', 'CANCELLED'], IN_PROGRESS: ['COMPLETED'], COMPLETED: [], CANCELLED: [] }),
  maintenance: Object.freeze({ SCHEDULED: ['IN_PROGRESS', 'CANCELLED'], IN_PROGRESS: ['COMPLETED'], COMPLETED: [], CANCELLED: [] }),
});

export function canTransition(resource, from, to) { return STATE_TRANSITIONS[resource]?.[from]?.includes(to) ?? false; }
export function assertTransition(resource, from, to) {
  if (!canTransition(resource, from, to)) throw new AppError(`No se permite cambiar de ${from} a ${to}.`, 409);
}
