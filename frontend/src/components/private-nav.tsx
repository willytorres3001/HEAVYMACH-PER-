"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { signOut } from "next-auth/react"
import { LayoutDashboard, Construction, FileText, CalendarDays, Wrench, ChartColumn, Users, Layers, ListChecks, Settings, UserRound, History, type LucideIcon } from "lucide-react"
import { hasPermission, homeFor, type Permission } from "@/lib/permissions"
import type { Role } from "@/types/domain"
const links: [string, string, Permission, LucideIcon][] = [
  ["Maquinaria", "/gestion/maquinaria", "operations", Construction],
  ["Cotizaciones", "/gestion/cotizaciones", "quotes:manage", FileText],
  ["Reservas", "/gestion/reservas", "reservations:manage", CalendarDays],
  ["Mantenimientos", "/gestion/mantenimientos", "maintenance:manage", Wrench],
  ["Reportes operativos", "/gestion/reportes", "reports:operational", ChartColumn],
  ["Usuarios", "/admin/usuarios", "users:manage", Users],
  ["Categorías", "/admin/categorias", "categories:manage", Layers],
  ["Reportes financieros", "/admin/reportes", "reports:financial", ChartColumn],
  ["Auditoría", "/admin/auditoria", "audit:read", ListChecks],
  ["Configuración", "/admin/configuracion", "settings:manage", Settings],
  ["Mis cotizaciones", "/cliente/cotizaciones", "quotes:read-own", FileText],
  ["Mis reservas", "/cliente/reservas", "reservations:read-own", CalendarDays],
  ["Historial", "/cliente/historial", "client", History],
  ["Ver catálogo", "/maquinaria", "profile", Construction]
]
export function PrivateNav({ role }: { role: Role }) {
  const pathname = usePathname()
  const menu: [string, string, Permission, LucideIcon][] = [
    ["Resumen", homeFor[role], "profile", LayoutDashboard], ...links,
    ["Mi perfil", role === "CLIENT" ? "/cliente/perfil" : "/perfil", "profile", UserRound]
  ]
  return <details open><summary>Navegación de mi cuenta</summary><nav aria-label="Mi cuenta">{menu.filter(([, , permission]) => hasPermission(role, permission)).map(([label, href, , Icon]) =>
    <Link href={href} key={href} aria-current={pathname === href || pathname.startsWith(href + "/") ? "page" : undefined}><Icon size={17} aria-hidden="true" />{label}</Link>
  )}</nav></details>
}
export function Logout() {
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  return <div><button className="button secondary" disabled={busy} onClick={async () => {
    setBusy(true)
    setFailed(false)
    try { await signOut({ callbackUrl: "/login" }) } catch { setFailed(true); setBusy(false) }
  }}>{busy ? "Cerrando sesión…" : "Cerrar sesión"}</button>{failed && <div className="field-error" role="alert">Vuelve a intentar cerrar la sesión.</div>}</div>
}
