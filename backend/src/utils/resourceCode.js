import { randomBytes } from 'node:crypto';

export function generateResourceCode(prefix, date = new Date()) {
  if (!/^[A-Z]{3}$/.test(prefix)) throw new TypeError('El prefijo de código no es válido.');
  return `${prefix}-${date.getUTCFullYear()}-${randomBytes(6).toString('hex').toUpperCase()}`;
}

export async function createWithUniqueCode(Model, prefix, document, { attempts = 3, session } = {}) {
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const payload = { ...document, code: generateResourceCode(prefix) };
      const [created] = await Model.create([payload], session ? { session } : undefined);
      return created;
    } catch (error) {
      if (error?.code !== 11000 || attempt === attempts - 1) throw error;
    }
  }
  throw new Error('No se pudo generar un código único.');
}
