import Link from "next/link"
import { identity } from "@/lib/auth"
import { homeFor } from "@/lib/permissions"
export const metadata = { title: "Acceso denegado", robots: { index: false, follow: false } }
export default async function Page() {
  const session = await identity().catch(() => null)
  return <main id="contenido" className="wrap section"><h1>Acceso denegado</h1><p>Tu cuenta no tiene acceso a esta sección.</p><Link className="button" href={session ? homeFor[session.user.role] : "/login"}>{session ? "Ir a mi panel" : "Iniciar sesión"}</Link></main>
}
