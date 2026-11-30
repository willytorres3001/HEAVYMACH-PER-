import { ServiceError } from "@/lib/errors"
import { api } from "./client"

export async function getMachineAvailability(id: string, startDate: string, endDate: string, signal: AbortSignal) {
  const query = new URLSearchParams({ startDate, endDate })
  const { data } = await api<{ available?: unknown; reason?: unknown }>(
    "machines/" + encodeURIComponent(id) + "/availability?" + query, "GET", undefined, signal
  )
  if (typeof data?.available !== "boolean") throw new ServiceError(503, "La respuesta de disponibilidad no tiene el formato esperado.")
  return { available: data.available, reason: typeof data.reason === "string" ? data.reason : null }
}
