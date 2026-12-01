import { redirect } from "next/navigation"
import { AuthForm } from "@/components/auth-form"
import { Notice } from "@/components/shared"
import { googleStatus, identity } from "@/lib/auth"
import { ServiceError } from "@/lib/errors"
import { sessionLocation } from "@/lib/session-paths"
import { destination, protectedCallback } from "@/lib/permissions"
import type { Query } from "@/types/domain"
export const metadata = { title: "Iniciar sesión" }
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { callbackUrl, registered, error, signedIn } = await searchParams
  const callback = protectedCallback(callbackUrl)
  const session = await identity().catch(cause => {
    if (error === "SessionExpired") return null
    const reason = cause instanceof ServiceError && cause.status === 429 ? "rate-limited" : "unavailable"
    redirect(sessionLocation(reason, callback))
  })
  if (session && error !== "SessionExpired") redirect(destination(session.user.role, callback))
  const oauthError = error === "OAuthCallback" || error === "Callback" ? "No se pudo completar el acceso con Google. Verifica que el servicio de autenticación de HeavyMach esté disponible o inicia sesión con tu contraseña." :
    error === "OAuthSignin" || error === "AccessDenied" ? "El acceso con Google se canceló o fue rechazado. Puedes volver a intentarlo." : undefined
  const sessionIssue = error === "SessionExpired" || signedIn === "1"
    ? "La sesión venció o dejó de ser válida. Vuelve a iniciar sesión." : undefined
  return <div className="stack">{sessionIssue && <Notice error>{sessionIssue}</Notice>}{registered === "1" && <Notice>Tu cuenta está lista. Inicia sesión con tus credenciales.</Notice>}<AuthForm signup={false} callback={callback} google={googleStatus} oauthError={oauthError} /></div>
}
