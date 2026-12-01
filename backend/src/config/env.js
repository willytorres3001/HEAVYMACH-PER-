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
  FRONTEND_URLS: z.string().default(''),
  JWT_SECRET: z.string().optional().refine((value) => value === undefined || Buffer.byteLength(value, 'utf8') >= 32, 'JWT_SECRET debe tener al menos 32 bytes aleatorios.'),
  GOOGLE_CLIENT_ID: z.string().trim().optional(),
  JWT_EXPIRES_IN: z.string().regex(/^[1-9]\d*(s|m|h|d)$/).default('1h'),
  JWT_ISSUER: z.string().min(1).default('heavymach-backend'),
  JWT_AUDIENCE: z.string().min(1).default('heavymach-api'),
  BCRYPT_ROUNDS: z.coerce.number().int().min(8).max(14).default(12),
  AUTH_LOGIN_LIMIT: z.coerce.number().int().min(1).max(100).default(10),
  AUTH_LOGIN_WINDOW_MS: z.coerce.number().int().min(60000).max(86400000).default(900000),
  AUTH_REGISTER_LIMIT: z.coerce.number().int().min(1).max(100).default(5),
  AUTH_REGISTER_WINDOW_MS: z.coerce.number().int().min(60000).max(604800000).default(3600000),
  CLOUDINARY_CLOUD_NAME: z.string().trim().optional(),
  CLOUDINARY_API_KEY: z.string().trim().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),
  UPLOAD_MAX_SIZE_MB: z.coerce.number().int().min(1).max(10).default(5),
  SWAGGER_ENABLED: z.enum(['true', 'false']).default('true').transform((value) => value === 'true'),
});

export function loadEnv(source = process.env) {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const details = result.error.issues.map(({ path, message }) => `${path.join('.')}: ${message}`).join('; ');
    throw new Error(`Configuración de entorno inválida: ${details} Revisa backend/.env.example y tu archivo .env.`);
  }
  if (result.data.NODE_ENV !== 'test' && !result.data.JWT_SECRET) {
    throw new Error('JWT_SECRET es obligatorio fuera de pruebas y debe contener al menos 32 bytes aleatorios.');
  }
  return result.data;
}
