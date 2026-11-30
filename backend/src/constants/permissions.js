import { ROLES } from './roles.js';
export const PERMISSIONS = Object.freeze({
  [ROLES.ADMIN]: Object.freeze(['users:*', 'roles:assign', 'users:activate', 'machines:*', 'categories:*', 'quotes:*', 'reservations:*', 'maintenance:*', 'reports:operational', 'reports:financial', 'audit:read', 'settings:*']),
  [ROLES.STAFF]: Object.freeze(['machines:create', 'machines:update', 'categories:read', 'quotes:*', 'reservations:*', 'maintenance:*', 'reports:operational']),
  [ROLES.CLIENT]: Object.freeze(['profile:own', 'quotes:create', 'quotes:read:own', 'quotes:respond:own', 'reservations:read:own', 'reservations:cancel:own']),
  GUEST: Object.freeze(['catalog:read']),
});
