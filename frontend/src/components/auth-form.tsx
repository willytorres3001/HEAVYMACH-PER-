"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useRef, useState } from "react"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { signIn } from "next-auth/react"
import { z } from "zod"
import { loginSchema, signupSchema } from "@/lib/schemas"
import { useClientReady } from "@/hooks/use-client-ready"
import { ServiceError } from "@/lib/errors"
import { api } from "@/services/client"

const zodText = z.string()
const zodBoolean = z.boolean()
type Signup = z.infer<typeof signupSchema>
const registrationFields = ["firstName", "lastName", "email", "phone", "password"] as const
const loginErrors: Record<string, string> = {
  CredentialsSignin: "Correo o contraseña incorrectos.",
  ACCOUNT_INACTIVE: "Tu cuenta está desactivada. Contacta con el administrador.",
  INVALID_INPUT: "Revisa el correo electrónico y la contraseña.",
  RATE_LIMIT: "Demasiados intentos. Vuelve a intentarlo en unos minutos.",
  SERVICE_UNAVAILABLE: "El servicio de autenticación no está disponible. Intenta nuevamente.",
}

export function AuthForm({ signup, callback, google, oauthError }: {
  signup: boolean; callback?: string; google?: "enabled" | "demo" | "unconfigured" | "backend-pending"; oauthError?: string
}) {
  const router = useRouter()
  const ready = useClientReady()
  const [reveal, setReveal] = useState(false)
  const [failure, setFailure] = useState("")
  const [done, setDone] = useState(false)
  const [googleBusy, setGoogleBusy] = useState(false)
  const busy = useRef(false)
  const registered = useRef(false)
  const form = useForm<Signup>({
    resolver: zodResolver(signup ? signupSchema : loginSchema.extend({
      firstName: zodText, lastName: zodText, phone: zodText, confirmPassword: zodText, terms: zodBoolean
    })),
    defaultValues: { firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "", terms: false }
  })
  const { register, formState: { errors, isSubmitting }, setError } = form
  const msg = (name: keyof Signup) => errors[name]?.message &&
    <span id={name + "-error"} className="field-error" role="alert">{errors[name]?.message}</span>
  const field = (name: keyof Signup) => ({
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? name + "-error" : undefined,
    ...register(name),
  })
  function showRegistrationError(error: unknown) {
    const status = error instanceof ServiceError ? error.status : 503
    if (status === 409) {
      setError("email", { message: "Ya existe una cuenta con ese correo electrónico." }, { shouldFocus: true })
      return
    }
    if (status === 400 || status === 422) {
      setFailure("Revisa los datos ingresados.")
      const fields = error instanceof ServiceError ? error.fields : undefined
      let focused = false
      for (const name of registrationFields) {
        const messages = fields?.[name]
        if (Array.isArray(messages) && typeof messages[0] === "string") {
          setError(name, { message: messages[0] }, { shouldFocus: !focused })
          focused = true
        }
      }
      return
    }
    setFailure(status === 429 ? "Demasiados intentos. Vuelve a intentarlo en unos minutos." :
      "El servicio de registro no está disponible temporalmente. Intenta nuevamente.")
  }
  const refQuery = callback ? { callbackUrl: callback } : undefined
  const googleHint = google === "demo" ? "Google requiere el modo API." :
    google === "unconfigured" ? "Faltan las credenciales de Google OAuth." :
      google === "backend-pending" ? "El acceso con Google está pendiente de integración con Express." : undefined
  async function continueWithGoogle() {
    if (busy.current || google !== "enabled") return
    busy.current = true
    setGoogleBusy(true)
    setFailure("")
    try {
      const returnTo = refQuery ? "/login?" + new URLSearchParams(refQuery) : "/login"
      await signIn("google", { callbackUrl: returnTo })
    } catch {
      setFailure("No se pudo iniciar el acceso con Google. Intenta nuevamente.")
    } finally {
      busy.current = false
      setGoogleBusy(false)
    }
  }
  return <section className="auth-card panel">
    <h1>{signup ? "Crear cuenta" : "Iniciar sesión"}</h1>
    <p className="muted">{signup ? "Regístrate para solicitar cotizaciones y consultar tus reservas." : "Accede a tu cuenta de HeavyMach Perú."}</p>
    <form className="stack" method="post" noValidate onSubmit={form.handleSubmit(async values => {
      if (busy.current || registered.current) return
      busy.current = true
      setFailure("")
      try {
        if (signup) {
          const { firstName, lastName, email, password, phone } = values
          const result = await api<{ role: string }>("auth/register", "POST", {
            firstName, lastName, email, password, ...(phone ? { phone } : {}),
          })
          if (result.data?.role !== "CLIENT") throw new ServiceError(503)
          registered.current = true
          setDone(true)
          router.replace("/login?" + new URLSearchParams({ registered: "1", ...(refQuery || {}) }))
          return
        }
        const result = await signIn("credentials", { email: values.email, password: values.password, redirect: false })
        if (!result?.ok || result.error) {
          setFailure(loginErrors[result?.error ?? ""] || loginErrors.SERVICE_UNAVAILABLE)
          return
        }
        setDone(true)
        const params = new URLSearchParams({ signedIn: "1", ...refQuery })
        window.location.replace("/login?" + params)
      } catch (error) {
        if (signup) showRegistrationError(error)
        else setFailure(loginErrors.SERVICE_UNAVAILABLE)
      } finally { busy.current = false }
    })}>
      {signup && <div className="form-grid">
        <label className="field">Nombres<input autoComplete="given-name" required {...field("firstName")} />{msg("firstName")}</label>
        <label className="field">Apellidos<input autoComplete="family-name" required {...field("lastName")} />{msg("lastName")}</label>
      </div>}
      <label className="field">Correo electrónico<input type="email" autoComplete="email" spellCheck={false} required {...field("email")} />{msg("email")}</label>
      {signup && <label className="field">Teléfono (opcional)<input type="tel" autoComplete="tel" {...field("phone")} />{msg("phone")}</label>}
      <div className="field"><label htmlFor="password">Contraseña</label><div className="password-group">
        <input id="password" type={reveal ? "text" : "password"} autoComplete={signup ? "new-password" : "current-password"} required {...field("password")} />
        <button type="button" className="button secondary" aria-pressed={reveal} onClick={() => setReveal(!reveal)}>{reveal ? "Ocultar" : "Mostrar"}</button>
      </div>{msg("password")}</div>
      {signup && <>
        <label className="field">Confirmar contraseña<input type={reveal ? "text" : "password"} autoComplete="new-password" required {...field("confirmPassword")} />{msg("confirmPassword")}</label>
        <div><label className="field"><input type="checkbox" required {...field("terms")} />Acepto los términos y la política de privacidad.</label>{msg("terms")}
        <div className="actions text-sm"><Link href="/terminos">Leer términos</Link><Link href="/privacidad">Leer privacidad</Link></div></div>
      </>}
      <div aria-live="polite">{(failure || oauthError) && <div className="inline-error">{failure || oauthError}</div>}</div>
      <button className="button" disabled={!ready || isSubmitting || done || googleBusy}>{isSubmitting || done ? "Procesando…" : signup ? "Crear cuenta" : "Ingresar"}</button>
    </form>
    {!signup && google && <div className="stack mt-4">
      <div className="flex items-center gap-3 text-sm muted">
        <span aria-hidden="true" className="grow border-t border-slate-300" />
        <span>o</span>
        <span aria-hidden="true" className="grow border-t border-slate-300" />
      </div>
        <button type="button" className="button secondary" onClick={continueWithGoogle}
          disabled={!ready || google !== "enabled" || isSubmitting || done || googleBusy}
          aria-describedby={googleHint ? "google-hint" : undefined}>
          {googleBusy ? "Abriendo Google…" : "Continuar con Google"}
        </button>
        {googleHint && <p id="google-hint" className="muted mb-0 text-sm">{googleHint}</p>}
      </div>}
    <p className="mt-4 mb-0">{signup ? "¿Ya tienes cuenta? " : "¿No tienes cuenta? "}<Link href={{ pathname: signup ? "/login" : "/registro", query: refQuery }}>{signup ? "Inicia sesión" : "Regístrate"}</Link></p>
  </section>
}
