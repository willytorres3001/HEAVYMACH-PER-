import User from '../models/User.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { serializeAuthenticatedUser } from '../utils/serializers.js';

export function createAuthenticate({ UserModel = User, verifyToken = verifyAccessToken } = {}) {
  return async function authenticate(req, res, next) {
    const header = req.get('authorization');
    const match = /^Bearer ([^\s]+)$/i.exec(header || '');
    if (!match) return res.status(401).json({ success: false, message: 'Autenticación requerida.' });
    let claims;
    try { claims = verifyToken(match[1]); } catch { return res.status(401).json({ success: false, message: 'Token inválido o expirado.' }); }
    try {
      const userQuery = UserModel.findById(claims.sub);
      const user = await (typeof userQuery?.select === 'function' ? userQuery.select('+tokenVersion') : userQuery);
      if (!user || !user.active) return res.status(401).json({ success: false, message: 'La identidad ya no es válida.' });
      if (claims.ver !== undefined ? claims.ver !== (user.tokenVersion ?? 0) : user.passwordChangedAt && (!Number.isInteger(claims.iat) || claims.iat <= Math.floor(user.passwordChangedAt.getTime() / 1000))) return res.status(401).json({ success: false, message: 'Token inválido o expirado.' });
      req.user = serializeAuthenticatedUser(user);
      req.auth = { subject: String(user._id) };
      return next();
    } catch (error) { return next(error); }
  };
}

export const authenticate = createAuthenticate();

export function createOptionalAuthenticate(authenticator = authenticate) {
  return (req, res, next) => req.get('authorization') ? authenticator(req, res, next) : next();
}
