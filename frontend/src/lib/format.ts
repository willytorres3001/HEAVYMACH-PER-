export const money = (value: number) => new Intl.NumberFormat("es-PE", { style: "currency", currency: process.env.NEXT_PUBLIC_CURRENCY || "PEN" }).format(value)
export const today = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" }).format(new Date())
export const days = (start: string, end: string) => (Date.parse(end) - Date.parse(start)) / 86400000
export const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value)
export const validRange = (start: string, end: string) => validDate(start) && validDate(end) && days(start, end) > 0
export const dateLabel = (value: string) => new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeZone: value.length === 10 ? "UTC" : "America/Lima" }).format(new Date(value))
export const labels: Record<string, string> = {
  ADMIN: "Administrador", STAFF: "Empleado", CLIENT: "Cliente", OPERATIONAL: "Operativa", MAINTENANCE: "En mantenimiento",
  OUT_OF_SERVICE: "Fuera de servicio", PENDING: "Pendiente", QUOTED: "Cotizada", ACCEPTED: "Aceptada", REJECTED: "Rechazada",
  CANCELLED: "Cancelada", EXPIRED: "Expirada", CONFIRMED: "Confirmada", IN_PROGRESS: "En curso", COMPLETED: "Finalizada",
  SCHEDULED: "Programado", PREVENTIVE: "Preventivo", CORRECTIVE: "Correctivo"
}
