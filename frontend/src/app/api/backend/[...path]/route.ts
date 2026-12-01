import { revalidateTag } from "next/cache"
import type { NextRequest } from "next/server"
import { endpoint } from "@/lib/endpoints"
import { identity } from "@/lib/auth"
import { hasPermission } from "@/lib/permissions"
import { adapter, demo } from "@/services/server"
import { quoteRequestSchema } from "@/lib/quote-request"
import { ServiceError } from "@/lib/errors"
import { clientRegistrationSchema, passwordSchema, profileSchema, registerSchema } from "@/lib/schemas"

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }
function error(status: number, message?: string, errors?: Record<string, string[]>, retryAfter?: string) {
  return Response.json({ success: false, message: new ServiceError(status, message).message, errors }, { status, headers: retryAfter ? { ...headers, "Retry-After": retryAfter } : headers })
}
const confidential = /^(?:access[_-]?token|refresh[_-]?token|token|jwt|password|password[_-]?hash|hashedPassword|secret|authorization)$/i
function clean(value: unknown, accessToken?: string): unknown {
  if (typeof value === "string" && accessToken) return value.replaceAll(accessToken, "[oculto]")
  if (Array.isArray(value)) return value.map(item => clean(item, accessToken))
  if (!value || typeof value !== "object") return value
  return Object.fromEntries(Object.entries(value).filter(([key]) => !confidential.test(key)).map(([key, item]) => [key, clean(item, accessToken)]))
}
async function handler(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const segments = (await context.params).path
  if (segments.some(segment => !/^[A-Za-z0-9_-]+$/.test(segment))) return error(404)
  const path = segments.join("/")
  if (path.startsWith("uploads/") && !demo) return error(404)
  const query = new URLSearchParams()
  for (const key of ["search", "categoryId", "brand", "minRate", "maxRate", "startDate", "endDate", "sort", "page", "limit", "scope", "status", "machineId", "quoteId", "role", "active", "operationalStatus", "resource", "userId", "format"]) {
    const value = request.nextUrl.searchParams.get(key)
    if (value) query.set(key, value)
  }
  const method = request.method
  const access = endpoint(method, path, query)
  if (!access) return error(405, "Método o ruta fuera del contrato.")
  const permission = !demo && path === "dashboard/stats" ? "operations" : access
  if (access === "public" && /^(machines|categories)(\/|$)/.test(path)) {
    query.delete("scope")
    query.delete("active")
  }
  const mutable = method !== "GET"
  if (mutable) {
    const allowedOrigin = new URL(process.env.NEXTAUTH_URL || request.url).origin
    if (request.headers.get("origin") !== allowedOrigin || request.headers.get("sec-fetch-site") === "cross-site") return error(403)
  }
  try {
    const session = permission === "public" ? null : await identity(request)
    if (permission !== "public" && !session) return error(401)
    if (permission !== "public" && !hasPermission(session?.user.role, permission)) return error(403)
    if (method === "GET" && path === "auth/me" && session) {
      return Response.json({ success: true, message: "Usuario autenticado correctamente.", data: session.user }, { headers })
    }
    let body: unknown
    const type = request.headers.get("content-type") || ""
    if (mutable && request.body && (type || Number(request.headers.get("content-length")) > 0)) {
      if (type.startsWith("multipart/form-data") && path === "uploads") {
        if (Number(request.headers.get("content-length")) > 11_000_000) return error(413, "La carga supera el tamaño permitido.")
        body = await request.formData().catch(() => null)
      } else if (type.startsWith("application/json")) {
        body = await request.json().catch(() => null)
      }
      if (!body) return error(400, "Formato de datos inválido.")
    }
    if (path === "auth/register" || (path === "users" && method === "POST")) {
      const schema = path === "auth/register" ? clientRegistrationSchema : registerSchema
      const parsed = schema.safeParse(body)
      if (!parsed.success) return error(422, undefined, parsed.error.flatten().fieldErrors)
      body = path === "users" ? { ...parsed.data, role: "STAFF" } : parsed.data
    } else if (method === "PATCH" && /^users\/[A-Za-z0-9_-]+$/.test(path)) {
      const parsed = profileSchema.safeParse(body)
      if (!parsed.success) return error(422, undefined, parsed.error.flatten().fieldErrors)
      body = parsed.data
    } else if (path === "quotes" && method === "POST") {
      const parsed = quoteRequestSchema(demo).safeParse(body)
      if (!parsed.success) return error(422, "Revisa los datos de la solicitud.", parsed.error.flatten().fieldErrors)
      body = parsed.data
    } else if (path === "users/me/password") {
      const input = body as { currentPassword?: unknown; newPassword?: unknown } | undefined
      const parsed = passwordSchema.safeParse(input?.newPassword)
      if (!parsed.success || typeof input?.currentPassword !== "string" || !input.currentPassword) return error(422, "Revisa tu contraseña actual y usa al menos ocho caracteres en la nueva.")
      body = { currentPassword: input.currentPassword, newPassword: parsed.data }
    } else if ((method === "POST" || method === "PUT") && /^machines(\/|$)/.test(path) && body && typeof body === "object") {
      const fields = ["code", "name", "categoryId", "brand", "model", "serialNumber", "year", "powerHP", "operatingWeight", "hourMeter", "dailyRate", "location", "description", "images", "operationalStatus"]
      body = Object.fromEntries(Object.entries(body).filter(([key]) => fields.includes(key)))
    }
    const upstream = await adapter(path, method, query, body, session?.accessToken, session?.user)
    if (upstream.ok && mutable && /^(machines|categories)(\/|$)/.test(path)) revalidateTag("catalog")
    if (upstream.status === 204) return new Response(null, { status: 204, headers })
    const upstreamType = upstream.headers.get("content-type") || ""
    if (upstream.ok && query.get("format") === "csv" && /^reports\/(operational|reservations|financial)$/.test(path) && upstreamType.startsWith("text/csv")) {
      return new Response(upstream.body, { status: upstream.status, headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="heavymach-reporte.csv"' } })
    }
    if (upstream.ok && method === "GET" && /^uploads\/[A-Za-z0-9_-]+$/.test(path) && /^image\/(png|jpeg|webp)$/.test(upstreamType)) {
      return new Response(upstream.body, { headers: { ...headers, "Content-Type": upstreamType } })
    }
    if (!upstreamType.includes("application/json") || upstream.status >= 500) return error(upstream.ok ? 503 : upstream.status)
    return Response.json(clean(await upstream.json(), session?.accessToken), { status: upstream.status, headers })
  } catch (cause) {
    return cause instanceof ServiceError ? error(cause.status, cause.message, undefined, cause.retryAfter) : error(503)
  }
}
export { handler as GET, handler as POST, handler as PATCH, handler as PUT, handler as DELETE }
