"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { signIn, getSession, signOut } from "next-auth/react"
import { z } from "zod"
import { loginSchema, signupSchema } from "@/lib/schemas"
import { destination } from "@/lib/permissions"
import { useClientReady } from "@/hooks/use-client-ready"
import { ServiceError } from "@/lib/errors"
import { api } from "@/services/client"
import { Notice } from "./shared"

const zodText = z.string()
const zodBoolean = z.boolean()
type Signup = z.infer<typeof signupSchema>

export function AuthForm({ signup, callback }: { signup: boolean; callback?: string }) {
  const router = useRouter()
  const ready = useClientReady()
  const [reveal, setReveal] = useState(false)
  const [failure, setFailure] = useState("")
  const [done, setDone] = useState(false)
  const busy = useRef(false)
  const form = useForm<Signup>({
    resolver: zodResolver(signup ? signupSchema : loginSchema.extend({
      firstName: zodText, lastName: zodText, phone: zodText, confirmPassword: zodText, terms: zodBoolean
    })),
    defaultValues: { firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "", terms: false }
  })
  const { register, formState: { errors, isSubmitting }, setError } = form
  const msg = (name: keyof Signup) => errors[name]?.message && <span className="field-error" role="alert">{errors[name]?.message}</span>
  const refQuery = callback ? { callbackUrl: callback } : undefined
  return <section className="auth-card panel">
    <h1>{signup ? "Crear cuenta" : "Iniciar sesión"}</h1>
    <p className="muted">{signup ? "Regístrate para solicitar cotizaciones y consultar tus reservas." : "Accede a tu cuenta de HeavyMach Perú."}</p>
    <form className="stack" method="post" noValidate onSubmit={form.handleSubmit(async values => {
      if (busy.current) return
      busy.current = true
      setFailure("")
      try {
        if (signup) {
          await api("auth/register", "POST", values)
          setDone(true)
          router.replace("/login?" + new URLSearchParams({ registered: "1", ...(refQuery || {}) }))
          return
        }
        const result = await signIn("credentials", { email: values.email, password: values.password, redirect: false })
        if (!result?.ok || result.error) {
          throw new Error(result?.error === "RATE_LIMIT" ? "Demasiados intentos. Vuelve a intentarlo en unos minutos." :
            result?.error === "SERVICE_UNAVAILABLE" ? "El servicio de autenticación no está disponible." : "Correo o contraseña incorrectos, o cuenta inactiva.")
        }
        const session = await getSession()
        if (!session?.user?.role) {
          await signOut({ redirect: false })
          throw new Error("No se pudo verificar la sesión. Intenta nuevamente.")
        }
        setDone(true)
        window.location.assign(destination(session.user.role, callback))
      } catch (error) {
        setFailure((error as Error).message)
        if (error instanceof ServiceError && error.fields) {
          for (const [key, messages] of Object.entries(error.fields)) {
            if (key in values && messages[0]) setError(key as keyof Signup, { message: messages[0] })
          }
        }
      } finally { busy.current = false }
    })}>
      {signup && <div className="form-grid">
        <label className="field">Nombres<input autoComplete="given-name" aria-invalid={!!errors.firstName} {...register("firstName")} />{msg("firstName")}</label>
        <label className="field">Apellidos<input autoComplete="family-name" aria-invalid={!!errors.lastName} {...register("lastName")} />{msg("lastName")}</label>
      </div>}
      <label className="field">Correo electrónico<input type="email" autoComplete="email" spellCheck={false} aria-invalid={!!errors.email} {...register("email")} />{msg("email")}</label>
      {signup && <label className="field">Teléfono<input type="tel" autoComplete="tel" aria-invalid={!!errors.phone} {...register("phone")} />{msg("phone")}</label>}
      <div className="field"><label htmlFor="password">Contraseña</label><div className="password-group">
        <input id="password" type={reveal ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} aria-invalid={!!errors.password} {...register("password")} />
        <button type="button" className="button secondary" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>{reveal ? "Ocultar" : "Mostrar"}</button>
      </div>{msg("password")}</div>
      {signup && <>
        <label className="field">Confirmar contraseña<input type={reveal ? "text" : "password"} autoComplete="new-password" aria-invalid={!!errors.confirmPassword} {...register("confirmPassword")} />{msg("confirmPassword")}</label>
        <div><label className="field"><input type="checkbox" aria-invalid={!!errors.terms} {...register("terms")} />Acepto los términos y la política de privacidad.</label>{msg("terms")}
        <div className="actions text-sm"><Link href="/terminos">Leer términos</Link><Link href="/privacidad">Leer privacidad</Link></div></div>
      </>}
      {failure && <Notice error>{failure}</Notice>}
      <button className="button" disabled={!ready || isSubmitting || done}>{isSubmitting || done ? "Procesando…" : signup ? "Crear cuenta" : "Ingresar"}</button>
      <p className="mb-0">{signup ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}<Link href={{ pathname: signup ? "/login" : "/registro", query: refQuery }}>{signup ? "Inicia sesión" : "Regístrate"}</Link></p>
    </form>
  </section>
}
