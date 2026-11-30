import type { Permission } from "./permissions"
type Access = "public" | Permission
const id = "(?!me(?:/|$))[A-Za-z0-9_-]{1,100}"
const rules: [string, string, Access][] = [
  ["POST", "auth/register", "public"], ["GET", "auth/me", "profile"], ["GET", "health", "public"],
  ["PATCH", "users/me(?:/password)?", "profile"],
  ["GET", "users(?:/"+id+")?", "users:manage"], ["POST", "users", "users:manage"],
  ["PATCH", "users/"+id+"(?:/status)?", "users:manage"], ["PATCH", "users/"+id+"/role", "users:assign-role"],
  ["GET", "machines(?:/"+id+"(?:/availability)?)?", "public"], ["POST", "machines", "machines:create"],
  ["PUT", "machines/"+id, "machines:update"], ["DELETE", "machines/"+id, "machines:deactivate"],
  ["GET", "categories", "public"], ["POST", "categories", "categories:manage"],
  ["PUT", "categories/"+id, "categories:manage"], ["DELETE", "categories/"+id, "categories:manage"],
  ["GET", "quotes", "quotes:manage"], ["POST", "quotes", "quotes:create"], ["GET", "quotes/me", "quotes:read-own"],
  ["GET", "quotes/"+id, "profile"], ["PATCH", "quotes/"+id+"/respond", "quotes:manage"],
  ["PATCH", "quotes/"+id+"/(?:decision|cancel)", "quotes:respond-own"],
  ["GET", "reservations", "reservations:manage"], ["POST", "reservations", "reservations:manage"],
  ["GET", "reservations/me", "reservations:read-own"], ["GET", "reservations/"+id, "profile"],
  ["PATCH", "reservations/"+id+"/status", "reservations:manage"], ["POST", "reservations/"+id+"/cancel-request", "reservations:cancel-own"],
  ["GET", "maintenances", "maintenance:manage"], ["POST", "maintenances", "maintenance:manage"], ["PATCH", "maintenances/"+id, "maintenance:manage"],
  ["GET", "dashboard/stats", "profile"], ["GET", "reports/(?:operational|reservations)", "reports:operational"],
  ["GET", "reports/financial", "reports:financial"], ["POST", "uploads", "machines:update"],
  ["GET", "uploads/" + id, "public"],
  ["GET", "audit-logs", "audit:read"], ["GET", "settings", "settings:manage"], ["PATCH", "settings", "settings:manage"]
]
export function endpoint(method: string, path: string, query: URLSearchParams) {
  const rule = rules.find(([verb, pattern]) => method === verb && new RegExp("^"+pattern+"$").test(path))
  if (!rule) return undefined
  if (method === "GET" && /^(machines|categories)(\/[^/]+)?$/.test(path) && query.getAll("scope").includes("management") ) {
    return path === "categories" ? "categories:manage" : "operations"
  }
  return rule[2]
}
