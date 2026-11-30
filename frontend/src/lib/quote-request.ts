import { z } from "zod"
import { today, validDate } from "@/lib/format"
import type { Query } from "@/types/domain"

export function quoteDates(query: Query) {
  const date = (value: Query[string]) => typeof value === "string" && validDate(value) ? value : ""
  return { startDate: date(query.startDate), endDate: date(query.endDate) }
}

export function quotePath(machineId: string, query: Query) {
  const { startDate, endDate } = quoteDates(query)
  const params = new URLSearchParams({ machineId })
  if (startDate) params.set("startDate", startDate)
  if (endDate) params.set("endDate", endDate)
  return "/cliente/cotizaciones/nueva?" + params
}

const rentalDate = z.string().refine(validDate, "Ingresa una fecha válida.")
const text = (max: number) => z.string().trim().min(2, "Ingresa al menos dos caracteres.")
  .max(max, "Usa hasta " + max + " caracteres.")

export function quoteRequestSchema(demo: boolean) {
  return z.strictObject({
    machineId: z.string().regex(demo ? /^[A-Za-z0-9_-]{1,100}$/ : /^[0-9a-f]{24}$/i, "El identificador de maquinaria no es válido."),
    startDate: rentalDate.refine(value => value >= today(), "Elige un inicio desde hoy."),
    endDate: rentalDate,
    projectLocation: text(200),
    workType: text(120),
    dailyHours: z.number().gt(0, "Ingresa más de cero horas.").max(24, "El máximo es 24 horas."),
    includeOperator: z.boolean().optional(),
    includeTransport: z.boolean().optional(),
    observations: z.string().trim().max(2000, "Usa hasta 2000 caracteres.").optional(),
  }).refine(({ startDate, endDate }) => endDate > startDate, {
    path: ["endDate"], message: "Revisa las fechas de alquiler. La devolución debe ser posterior al inicio.",
  })
}
