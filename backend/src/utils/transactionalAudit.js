import { auditService } from '../services/audit.service.js';

const FIELDS = {
  USER: ['role', 'active'], MACHINE: ['active', 'operationalStatus', 'categoryId'],
  QUOTE: ['status'], RESERVATION: ['status', 'cancellationRequestStatus'],
  MAINTENANCE: ['status'], CATEGORY: ['active'],
};

export async function recordTransactionalAudit(session, { actorId, actorRole, action, resourceType, resourceId, description, before, after }) {
  if (!actorRole) return;
  const allowed = FIELDS[resourceType] || [];
  const changes = {};
  for (const [key, values] of Object.entries({ before, after })) {
    if (!values) continue;
    const safe = Object.fromEntries(allowed.filter((field) => values[field] !== undefined).map((field) => [field, values[field]]));
    if (Object.keys(safe).length) changes[key] = safe;
  }
  await auditService.record({ actorId, actorRole, action, resourceType, resourceId, description, changes }, { session });
}
