import "server-only"
import { notFound, redirect } from "next/navigation"
import { redirectForSession, requireUser } from "@/lib/auth"
import { hasPermission, type Permission } from "@/lib/permissions"
import { endpoint } from "@/lib/endpoints"
import { ServiceError } from "@/lib/errors"
import type { Query } from "@/types/domain"
import { adapter, queryString, read } from "./server"

export async function privateData<T>(permission: Permission, path: string, query: Query = {}, detail = false) {
  const { user, accessToken } = await requireUser(permission)
  try {
    const params = new URLSearchParams(queryString(query))
    const access = endpoint("GET", path, params)
    if (!access) throw new ServiceError(404)
    if (access !== "public" && !hasPermission(user.role, access)) throw new ServiceError(403)
    return await read<T>(await adapter(path, "GET", params, undefined, accessToken, user))
  } catch (error) {
    if (error instanceof ServiceError) {
      if (error.status === 401) return redirectForSession("expired")
      if (error.status === 403) redirect("/403")
      if (error.status === 404 && detail) notFound()
    }
    throw error
  }
}
