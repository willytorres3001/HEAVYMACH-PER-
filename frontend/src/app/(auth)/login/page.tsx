import { redirect } from "next/navigation"
import { AuthForm } from "@/components/auth-form"
import { Notice } from "@/components/shared"
import { identity } from "@/lib/auth"
import { destination } from "@/lib/permissions"
import type { Query } from "@/types/domain"
export const metadata = { title: "Iniciar sesión" }
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { callbackUrl, registered } = await searchParams
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined
  const session = await identity().catch(() => null)
  if (session) redirect(destination(session.user.role, callback))
  return <div className="stack">{registered === "1" && <Notice>Tu cuenta está lista. Inicia sesión con tus credenciales.</Notice>}<AuthForm signup={false} callback={callback} /></div>
}
