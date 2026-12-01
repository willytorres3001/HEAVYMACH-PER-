import { z } from 'zod';

const optionalPhone = z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, 'El teléfono no es válido.').optional();
export const registerSchema = z.object({
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email('El correo electrónico no es válido.'),
  phone: optionalPhone,
  password: z.string().min(8, 'La contraseña debe tener al menos 8 caracteres.').refine((value) => [...value].length >= 8, 'La contraseña debe tener al menos 8 caracteres.').refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'La contraseña no puede superar 72 bytes UTF-8.'),
  companyName: z.string().trim().max(160).optional(),
  documentType: z.enum(['DNI', 'RUC', 'CE']).optional(),
  documentNumber: z.string().trim().max(20).optional(),
}).strict();

export const googleLoginSchema = z.object({ idToken: z.string().min(1).max(8192) }).strict();

export const loginSchema = z.object({ email: z.string().trim().toLowerCase().email('El correo electrónico no es válido.'), password: z.string().min(1, 'La contraseña es obligatoria.').refine((value) => Buffer.byteLength(value, 'utf8') <= 72, 'La contraseña no puede superar 72 bytes UTF-8.') }).strict();
