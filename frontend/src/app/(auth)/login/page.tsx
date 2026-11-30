import { redirect } from "next/navigation"
import { AuthForm } from "@/components/auth-form"
import { Notice } from "@/components/shared"
import { googleStatus, identity } from "@/lib/auth"
import { destination, protectedCallback } from "@/lib/permissions"
import type { Query } from "@/types/domain"
export const metadata = { title: "Iniciar sesión" }
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { callbackUrl, registered, error, signedIn } = await searchParams
  const callback = protectedCallback(callbackUrl)
  const session = await identity().catch(() => undefined)
  if (session) redirect(destination(session.user.role, callback))
  const oauthError = error === "OAuthCallback" || error === "Callback" ? "No se pudo completar el acceso con Google. Verifica que el servicio de autenticación de HeavyMach esté disponible o inicia sesión con tu contraseña." :
    error === "OAuthSignin" || error === "AccessDenied" ? "El acceso con Google se canceló o fue rechazado. Puedes volver a intentarlo." : undefined
  const sessionIssue = session === undefined ? "No se pudo verificar la sesión. El servicio de autenticación no está disponible temporalmente." :
    signedIn === "1" ? "La sesión ya no es válida. Vuelve a iniciar sesión." : undefined
  return <div className="stack">{sessionIssue && <Notice error>{sessionIssue}</Notice>}{registered === "1" && <Notice>Tu cuenta está lista. Inicia sesión con tus credenciales.</Notice>}<AuthForm signup={false} callback={callback} google={googleStatus} oauthError={oauthError} /></div>
}
