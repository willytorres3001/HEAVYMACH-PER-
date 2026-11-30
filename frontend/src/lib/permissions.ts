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
export function destination(role: Role, callback?: string) {
  if (callback && /^\/(cliente|admin|gestion|perfil)(\/|\?|$)/.test(callback) && !/[\\\x00-\x1f]/.test(callback)) {
    const url = new URL(callback, "https://app.invalid")
    const area = url.pathname.split("/")[1]
    const permission = { cliente: "client", admin: "admin", gestion: "operations", perfil: "profile" }[area] as Permission | undefined
    if (permission && hasPermission(role, permission)) return url.pathname + url.search
  }
  return homeFor[role]
}
