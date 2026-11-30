import bcrypt from 'bcryptjs';

export function validatePassword(password) {
  if (typeof password !== 'string') throw new TypeError('La contraseña debe ser texto.');
  if ([...password].length < 8) throw new RangeError('La contraseña debe tener al menos 8 caracteres.');
  if (Buffer.byteLength(password, 'utf8') > 72) throw new RangeError('La contraseña no puede superar 72 bytes UTF-8.');
  return password;
}

export function validateRounds(rounds = 12) {
  if (!Number.isInteger(rounds) || rounds < 8 || rounds > 14) throw new RangeError('El factor bcrypt debe estar entre 8 y 14.');
  return rounds;
}

export async function hashPassword(password, rounds = 12) {
  validatePassword(password);
  validateRounds(rounds);
  if (/^\$2[aby]\$\d\d\$/.test(password)) throw new RangeError('No se acepta un hash como contraseña de entrada.');
  return bcrypt.hash(password, rounds);
}

export async function comparePassword(password, hashedPassword) {
  if (typeof password !== 'string' || typeof hashedPassword !== 'string') return false;
  return bcrypt.compare(password, hashedPassword);
}
