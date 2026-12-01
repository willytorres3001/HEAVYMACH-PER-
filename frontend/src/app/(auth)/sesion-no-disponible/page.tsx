import { Notice } from "@/components/shared"
import { protectedCallback } from "@/lib/permissions"
import type { Query } from "@/types/domain"

export const metadata = { title: "Verificación de sesión", robots: { index: false, follow: false } }

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const { callbackUrl, reason } = await searchParams
  const destination = protectedCallback(callbackUrl) ?? "/login"
  return <section className="auth-card panel stack">
    <h1>No se pudo verificar la sesión</h1>
    <Notice error>{reason === "rate-limited"
      ? "El servicio alcanzó su límite de solicitudes. Espera unos minutos antes de reintentar."
      : "El servicio de autenticación no está disponible temporalmente. Reintenta para continuar."}</Notice>
    {/* A full navigation checks the current session against Express again. */}
    <a className="button" href={destination}>Reintentar</a>
  </section>
}
