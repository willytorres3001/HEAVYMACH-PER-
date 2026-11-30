import { ROLES } from '../constants/roles.js';
import { PERMISSIONS } from '../constants/permissions.js';

export function authorizeRoles(...allowed) {
  const roles = allowed.flat();
  if (roles.some((role) => !Object.values(ROLES).includes(role))) throw new TypeError('Se configuró un rol no reconocido.');
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Autenticación requerida.' });
    return roles.includes(req.user.role) ? next() : res.status(403).json({ success: false, message: 'No tiene permisos para esta operación.' });
  };
}

export function authorizePermission(permission) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, message: 'Autenticación requerida.' });
    const grants = PERMISSIONS[req.user.role] || [];
    const allowed = grants.some((grant) => grant === permission || (grant.endsWith(':*') && permission.startsWith(grant.slice(0, -1))));
    return allowed ? next() : res.status(403).json({ success: false, message: 'No tiene permisos para esta operación.' });
  };
}
