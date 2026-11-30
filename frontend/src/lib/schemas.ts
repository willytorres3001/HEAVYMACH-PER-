import { z } from "zod"
export const profileSchema = z.object({
  firstName: z.string().trim().min(2, "Ingresa al menos dos caracteres."),
  lastName: z.string().trim().min(2, "Ingresa al menos dos caracteres."),
  email: z.email("Ingresa un correo válido.").trim().toLowerCase(),
  phone: z.string().trim().regex(/^(?:\+51[ -]?)?(?:9\d{8}|0?1[ -]?\d{7}|0?[4-8]\d[ -]?\d{6})$/, "Ingresa un número peruano válido."),
})
export const passwordSchema = z.string().min(8, "Usa al menos ocho caracteres.").max(128)
export const registerSchema = profileSchema.extend({ password: passwordSchema })
export const signupSchema = registerSchema.extend({
  confirmPassword: z.string(),
  terms: z.boolean().refine(Boolean, "Debes aceptar los términos."),
}).refine(values => values.password === values.confirmPassword, { path: ["confirmPassword"], message: "Las contraseñas deben coincidir." })
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Ingresa un correo válido.")),
  password: z.string().min(1, "Ingresa tu contraseña.").refine(
    value => new TextEncoder().encode(value).length <= 72, "La contraseña no puede superar 72 bytes."
  ),
})
