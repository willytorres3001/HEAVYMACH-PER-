import { OAuth2Client } from 'google-auth-library';
import { z } from 'zod';
import AppError from './AppError.js';

const google = new OAuth2Client();
const verifiedClaims = z.object({
  sub: z.string().min(1).max(255),
  email: z.email().transform((email) => email.toLowerCase()),
  email_verified: z.literal(true),
  exp: z.number().int().refine((exp) => exp > Date.now() / 1000),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
});

function displayName(value, fallback, limit) {
  const name = value?.trim().slice(0, limit);
  return name && name.length >= 2 ? name : fallback;
}

export async function verifyGoogleIdentity(idToken, { audience = process.env.GOOGLE_CLIENT_ID?.trim(), client = google } = {}) {
  if (!audience) throw new AppError('El acceso con Google no está configurado.', 503);
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(idToken)) {
    throw new AppError('La identidad de Google no es válida.', 401);
  }
  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    payload = ticket.getPayload();
  } catch (error) {
    if (error?.response || error?.code) throw new AppError('No se pudo verificar Google temporalmente.', 503);
    throw new AppError('La identidad de Google no es válida.', 401);
  }
  const claims = verifiedClaims.safeParse(payload);
  if (!claims.success) throw new AppError('La identidad de Google no es válida.', 401);
  const { sub, email, given_name, family_name } = claims.data;
  return {
    subject: sub,
    email,
    firstName: displayName(given_name, 'Cliente', 80),
    lastName: displayName(family_name, 'Google', 100),
  };
}
