import { ServiceError } from "@/lib/errors"
import type { ApiResponse } from "@/types/domain"
export async function api<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<ApiResponse<T>> {
  const form = body instanceof FormData
  const timeout = AbortSignal.timeout(12000)
  let response: Response
  try {
    response = await fetch("/api/backend/" + path, { method, cache: "no-store", signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      body: body === undefined ? undefined : form ? body : JSON.stringify(body),
      headers: body !== undefined && !form ? { "Content-Type": "application/json" } : undefined })
  } catch {
    throw new ServiceError(503, "No se pudo conectar con el servicio. Intenta nuevamente.")
  }
  if (response.status === 204) return { success: true, message: "Cambios guardados.", data: undefined as T }
  const value = await response.json().catch(() => null)
  if (!response.ok || value?.success === false) throw new ServiceError(response.ok ? 422 : response.status, value?.message, value?.errors)
  if (!value || !("data" in value)) throw new ServiceError(503, "El servicio devolvió una respuesta incompatible.")
  return value
}
