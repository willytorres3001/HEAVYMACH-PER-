import { redirect } from "next/navigation"
import { AuthForm } from "@/components/auth-form"
import { identity } from "@/lib/auth"
import { destination } from "@/lib/permissions"
import type { Query } from "@/types/domain"
export const metadata = { title: "Registro" }
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { callbackUrl } = await searchParams
  const callback = typeof callbackUrl === "string" ? callbackUrl : undefined
  const session = await identity().catch(() => null)
  if (session) redirect(destination(session.user.role, callback))
  return <AuthForm signup callback={callback} />
}
