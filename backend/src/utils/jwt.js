import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';

function config(overrides = {}) {
  const value = { secret: process.env.JWT_SECRET, expiresIn: process.env.JWT_EXPIRES_IN || '1h', issuer: process.env.JWT_ISSUER || 'heavymach-backend', audience: process.env.JWT_AUDIENCE || 'heavymach-api', ...overrides };
  if (typeof value.secret !== 'string' || Buffer.byteLength(value.secret, 'utf8') < 32) throw new Error('JWT_SECRET debe tener al menos 32 bytes aleatorios.');
  return value;
}

export function expirySeconds(expiresIn = process.env.JWT_EXPIRES_IN || '1h') {
  if (Number.isInteger(expiresIn) && expiresIn > 0) return expiresIn;
  const match = /^[1-9]\d*(s|m|h|d)$/.test(expiresIn) && /^(\d+)(s|m|h|d)$/.exec(expiresIn);
  if (!match) throw new TypeError('JWT_EXPIRES_IN debe usar s, m, h o d.');
  const multipliers = { s: 1, m: 60, h: 3600, d: 86400 };
  return Number(match[1]) * multipliers[match[2]];
}

export function signAccessToken(user, overrides = {}) {
  const options = config(overrides);
  const subject = String(user?._id ?? user?.id ?? '');
  if (!mongoose.isValidObjectId(subject)) throw new TypeError('La identidad del usuario no es válida.');
  return jwt.sign({ role: user.role, ver: Number.isSafeInteger(user.tokenVersion) ? user.tokenVersion : 0 }, options.secret, { algorithm: 'HS256', expiresIn: options.expiresIn, issuer: options.issuer, audience: options.audience, subject });
}

export function verifyAccessToken(token, overrides = {}) {
  const options = config(overrides);
  const claims = jwt.verify(token, options.secret, { algorithms: ['HS256'], issuer: options.issuer, audience: options.audience });
  if (!claims || typeof claims !== 'object' || !mongoose.isObjectIdOrHexString(claims.sub)) throw new jwt.JsonWebTokenError('Identidad inválida');
  if (claims.ver !== undefined && (!Number.isSafeInteger(claims.ver) || claims.ver < 0)) throw new jwt.JsonWebTokenError('Invalid token version');
  return claims;
}

export function getTokenExpirySeconds(overrides = {}) { return expirySeconds(config(overrides).expiresIn); }
