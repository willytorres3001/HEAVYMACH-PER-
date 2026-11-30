import { redirect } from "next/navigation"
import { AuthForm } from "@/components/auth-form"
import { Notice } from "@/components/shared"
import { googleStatus, identity } from "@/lib/auth"
import { destination } from "@/lib/permissions"
import type { Query } from "@/types/domain"
export const metadata = { title: "Iniciar sesión" }
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { callbackUrl, registered, error } = await searchParams
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined
  const session = await identity().catch(() => null)
  if (session) redirect(destination(session.user.role, callback))
  const oauthError = error === "OAuthCallback" || error === "Callback" ? "No se pudo completar el acceso con Google. Verifica que el servicio de autenticación de HeavyMach esté disponible o inicia sesión con tu contraseña." :
    error === "OAuthSignin" || error === "AccessDenied" ? "El acceso con Google se canceló o fue rechazado. Puedes volver a intentarlo." : undefined
  return <div className="stack">{registered === "1" && <Notice>Tu cuenta está lista. Inicia sesión con tus credenciales.</Notice>}<AuthForm signup={false} callback={callback} google={googleStatus} oauthError={oauthError} /></div>
}
