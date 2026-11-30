import { z } from "zod"
export const profileSchema = z.object({
  firstName: z.string().trim().min(2, "Ingresa al menos dos caracteres."),
  lastName: z.string().trim().min(2, "Ingresa al menos dos caracteres."),
  email: z.email("Ingresa un correo válido.").trim().toLowerCase(),
  phone: z.string().trim().regex(/^(?:\+51[ -]?)?(?:9\d{8}|0?1[ -]?\d{7}|0?[4-8]\d[ -]?\d{6})$/, "Ingresa un número peruano válido."),
})
export const passwordSchema = z.string().min(8, "Usa al menos ocho caracteres.").max(128)
export const registerSchema = profileSchema.extend({ password: passwordSchema })
const registrationPhone = z.string().trim().regex(/^\+?[0-9 ()-]{7,20}$/, "Ingresa un teléfono válido.")
const email = z.string().trim().toLowerCase().pipe(z.email("Ingresa un correo válido."))
const fitsPasswordLimit = (value: string) => new TextEncoder().encode(value).length <= 72
export const clientRegistrationSchema = z.strictObject({
  firstName: z.string().trim().min(2, "Ingresa al menos dos caracteres.").max(80, "Usa hasta 80 caracteres."),
  lastName: z.string().trim().min(2, "Ingresa al menos dos caracteres.").max(100, "Usa hasta 100 caracteres."),
  email,
  phone: registrationPhone.optional(),
  password: z.string().refine(value => [...value].length >= 8, "Usa al menos ocho caracteres.")
    .refine(fitsPasswordLimit, "La contraseña no puede superar 72 bytes."),
})
export const signupSchema = clientRegistrationSchema.extend({
  phone: z.string().trim().pipe(z.union([z.literal(""), registrationPhone], { error: "Ingresa un teléfono válido." })),
  confirmPassword: z.string(),
  terms: z.boolean().refine(Boolean, "Debes aceptar los términos."),
}).refine(values => values.password === values.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas deben coincidir." })
export const loginSchema = z.object({
  email,
  password: z.string().min(1, "Ingresa tu contraseña.").refine(
    fitsPasswordLimit, "La contraseña no puede superar 72 bytes."
  ),
})
