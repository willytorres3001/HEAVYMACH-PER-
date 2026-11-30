import { z } from 'zod';
import { loadEnv } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from '../config/database.js';
import User from '../models/User.js';
import { ROLES } from '../constants/roles.js';
import { hashPassword } from '../utils/password.js';

function readHidden(prompt) {
  if (!process.stdin.isTTY || typeof process.stdin.setRawMode !== 'function') throw new Error('Ejecute este script desde una terminal interactiva para ingresar la contraseña de forma oculta.');
  process.stdout.write(prompt);
  const input = process.stdin;
  input.setEncoding('utf8');
  input.setRawMode(true);
  input.resume();
  return new Promise((resolve, reject) => {
    let value = '';
    const finish = (error) => {
      input.setRawMode(false);
      input.pause();
      input.removeListener('data', onData);
      process.stdout.write('\n');
      error ? reject(error) : resolve(value);
    };
    const onData = (chunk) => {
      for (const character of chunk) {
        if (character === '\u0003') return finish(new Error('Ejecución cancelada.'));
        if (character === '\r' || character === '\n') return finish();
        if (character === '\u007f' || character === '\b') value = value.slice(0, -1);
        else value += character;
      }
    };
    input.on('data', onData);
  });
}

async function main() {
  const env = loadEnv();
  const input = z.object({ firstName: z.string().trim().min(2).max(80), lastName: z.string().trim().min(2).max(100), email: z.string().trim().toLowerCase().email() }).safeParse({ firstName: process.env.ADMIN_FIRST_NAME, lastName: process.env.ADMIN_LAST_NAME, email: process.env.ADMIN_EMAIL });
  if (!input.success) throw new Error('Defina ADMIN_FIRST_NAME, ADMIN_LAST_NAME y ADMIN_EMAIL válidos antes de ejecutar el script.');
  const password = await readHidden('Contraseña inicial del administrador (entrada oculta): ');
  await connectDatabase(env.MONGODB_URI);
  try {
    if (await User.exists({ email: input.data.email })) throw new Error('Ya existe una cuenta con ese correo; no se realizaron cambios.');
    const hashedPassword = await hashPassword(password, env.BCRYPT_ROUNDS);
    await User.create({ ...input.data, password: hashedPassword, role: ROLES.ADMIN, active: true });
    console.info('Administrador creado correctamente.');
  } finally {
    await disconnectDatabase();
  }
}

main().catch((error) => {
  console.error(`No se pudo crear el administrador: ${error.message}`);
  process.exitCode = 1;
});
