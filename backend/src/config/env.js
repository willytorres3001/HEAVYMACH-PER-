import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.preprocess(
    (value) => value ?? '',
    z.string().trim().min(1, 'MONGODB_URI es obligatoria.'),
  ),
  FRONTEND_URL: z.string().url('FRONTEND_URL debe ser una URL válida.').default('http://localhost:3000'),
});

export function loadEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`).join('; ');
    throw new Error(`Configuración de entorno inválida: ${details} Revisa backend/.env.example y tu archivo .env.`);
  }
  return result.data;
}
