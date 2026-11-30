import "server-only"
import { cache } from "react"
import { demoAdapter } from "@/mocks/adapter"
import { ServiceError } from "@/lib/errors"
import { endpoint } from "@/lib/endpoints"
import { everyone } from "@/lib/permissions"
import { z } from "zod"
import type { ApiResponse, Query, User } from "@/types/domain"

export const demo = process.env.HEAVYMACH_MODE === "demo" && process.env.NODE_ENV === "development"
export function queryString(query: Query) {
  const result = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) if (typeof value === "string" && value) result.set(key, value)
  return result.toString()
}
export function userView(user: User): User {
  return { _id: user._id, firstName: user.firstName, lastName: user.lastName, email: user.email, phone: user.phone, role: user.role, active: user.active, createdAt: user.createdAt, updatedAt: user.updatedAt }
}
export async function adapter(path: string, method = "GET", query = new URLSearchParams(), body?: unknown, accessToken?: string, user?: User, revalidate = false): Promise<Response> {
  if (demo) return demoAdapter(path, method, query, body, user)
  const base = process.env.API_URL || "http://localhost:5000/api"
  const form = body instanceof FormData
  const headers = new Headers({ Accept: query.get("format") === "csv" ? "text/csv" : "application/json" })
  if (body !== undefined && !form) headers.set("Content-Type", "application/json")
  if (accessToken) headers.set("Authorization", "Bearer " + accessToken)
  try {
    const target = new URL(base.replace(/\/$/, "") + "/" + path)
    target.search = query.toString()
    const response = await fetch(target, { method, headers, body: body === undefined ? undefined : form ? body : JSON.stringify(body), signal: AbortSignal.timeout(8000), redirect: "manual", ...(revalidate ? { next: { revalidate: 60, tags: ["catalog"] } } : { cache: "no-store" }) })
    return response.status >= 300 && response.status < 400 ? Response.json({ message: "El servicio devolvió una redirección inesperada." }, { status: 503 }) : response
  } catch {
    return Response.json({ message: "No se pudo conectar con el servicio. Intenta nuevamente." }, { status: 503 })
  }
}
export async function read<T>(response: Response): Promise<ApiResponse<T>> {
  if (response.status === 204) return { success: true, message: "Cambios guardados.", data: undefined as T }
  const value = await response.json().catch(() => null)
  if (!response.ok || value?.success === false) throw new ServiceError(response.ok ? 422 : response.status, typeof value?.message === "string" && response.status < 500 ? value.message : undefined, value?.errors)
  if (!value || !("data" in value)) throw new ServiceError(503, "El servicio devolvió una respuesta incompatible.")
  return value
}
export const publicData = cache(async <T>(path: string, search = "", revalidate = true) => {
  const query = new URLSearchParams(search)
  if (endpoint("GET", path, query) !== "public") throw new ServiceError(404)
  return read<T>(await adapter(path, "GET", query, undefined, undefined, undefined, revalidate))
})
export const authUserSchema = z.object({
  _id: z.string().min(1), firstName: z.string(), lastName: z.string(), email: z.email(),
  role: z.enum(everyone), active: z.boolean(), phone: z.string().optional(),
  createdAt: z.string(), updatedAt: z.string(),
})
export async function currentUser(accessToken?: string, demoId?: string) {
  if (demo ? !demoId : !accessToken) return null
  try {
    const response = await adapter("auth/me", "GET", demoId ? new URLSearchParams({ id: demoId }) : undefined, undefined, accessToken)
    if (response.status === 401 || (demo && [403, 404].includes(response.status))) return null
    if (!response.ok) throw new ServiceError(503)
    const { data } = await read<User>(response)
    const user = authUserSchema.safeParse(data)
    if (!user.success) throw new ServiceError(503)
    return user.data.active ? userView(user.data) : null
  } catch (error) {
    if (error instanceof ServiceError) throw error
    throw new ServiceError(503)
  }
}
