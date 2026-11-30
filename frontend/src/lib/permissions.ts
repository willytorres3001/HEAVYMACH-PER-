import type { Role } from "@/types/domain"
export const everyone = ["ADMIN", "STAFF", "CLIENT"] as const
export const permissions = {
  profile: everyone, admin: ["ADMIN"], operations: ["ADMIN", "STAFF"], client: ["CLIENT"],
  "machines:create": ["ADMIN", "STAFF"], "machines:update": ["ADMIN", "STAFF"], "machines:deactivate": ["ADMIN"],
  "categories:manage": ["ADMIN"], "users:manage": ["ADMIN"], "users:assign-role": ["ADMIN"],
  "quotes:create": ["CLIENT"], "quotes:read-own": ["CLIENT"], "quotes:respond-own": ["CLIENT"], "quotes:manage": ["ADMIN", "STAFF"],
  "reservations:read-own": ["CLIENT"], "reservations:cancel-own": ["CLIENT"], "reservations:manage": ["ADMIN", "STAFF"],
  "maintenance:manage": ["ADMIN", "STAFF"], "reports:operational": ["ADMIN", "STAFF"], "reports:financial": ["ADMIN"],
  "audit:read": ["ADMIN"], "settings:manage": ["ADMIN"]
} as const satisfies Record<string, readonly Role[]>
export type Permission = keyof typeof permissions
export function hasPermission(role: Role | undefined, permission: Permission) {
  return !!role && (permissions[permission] as readonly Role[]).includes(role)
}
export const homeFor: Record<Role, string> = { ADMIN: "/admin/dashboard", STAFF: "/gestion/dashboard", CLIENT: "/cliente/dashboard" }
export function sameOriginUrl(value: string, base: string) {
  if (value.startsWith("//") || /[\\\s]/.test(value) || /[\x00-\x1f\x7f]/.test(value)) return null
  try {
    const url = new URL(value, base)
    return url.origin === new URL(base).origin && !url.username && !url.password ? url : null
  } catch { return null }
}
const protectedAreas: Record<string, Permission> = {
  cliente: "client", admin: "admin", gestion: "operations", perfil: "profile",
}
export function protectedCallback(value: unknown) {
  if (typeof value !== "string" || !/^\/(cliente|admin|gestion|perfil)(\/|\?|$)/.test(value)) return
  const url = sameOriginUrl(value, "https://app.invalid")
  if (url && Object.hasOwn(protectedAreas, url.pathname.split("/")[1])) return url.pathname + url.search
}
export function destination(role: Role, callback?: string) {
  const path = protectedCallback(callback)
  if (path && hasPermission(role, protectedAreas[path.split(/[/?]/)[1]])) return path
  return homeFor[role]
}
