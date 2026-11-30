import "server-only"
import { z } from "zod"
import { requireUser } from "@/lib/auth"
import { ServiceError } from "@/lib/errors"
import { validDate } from "@/lib/format"
import type { Query } from "@/types/domain"
import { privateData } from "./private"

const objectId = z.string().regex(/^[a-f0-9]{24}$/i)
export const quoteStatuses = ["PENDING", "QUOTED", "ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"] as const
export const quoteSortFields = { createdAt: "Fecha de solicitud", startDate: "Inicio de alquiler", validUntil: "Vigencia", status: "Estado" }

const date = z.string().refine(validDate)
const amount = z.number().nonnegative().nullish()
const ownQuote = z.object({
  _id: objectId,
  userId: z.string().min(1),
  code: z.string().min(1),
  machineId: objectId.nullish(),
  machine: z.object({ name: z.string().min(1), code: z.string().nullish(), brand: z.string().nullish(), model: z.string().nullish() }).nullish(),
  status: z.enum(quoteStatuses),
  startDate: date,
  endDate: date,
  createdAt: z.iso.datetime({ offset: true }).nullish(),
  projectLocation: z.string().nullish(),
  workType: z.string().nullish(),
  dailyHours: z.number().positive().nullish(),
  rentalDays: z.number().int().positive().nullish(),
  includeOperator: z.boolean().nullish(),
  includeTransport: z.boolean().nullish(),
  observations: z.string().nullish(),
  estimatedTotal: amount,
  finalTotal: amount,
  operatorRate: amount,
  transportCost: amount,
  validUntil: date.nullish(),
  respondedAt: z.iso.datetime({ offset: true }).nullish(),
})

const ownQuoteList = z.object({
  data: z.array(ownQuote),
  pagination: z.object({
    page: z.number().int().positive(), limit: z.number().int().min(1).max(100),
    total: z.number().int().nonnegative(), totalPages: z.number().int().nonnegative(),
  }),
})

export function quoteListQuery(input: Query): Record<string, string | undefined> {
  const value = (name: string) => typeof input[name] === "string" ? input[name].trim() : ""
  const page = Number(value("page")), limit = Number(value("limit"))
  const status = z.enum(quoteStatuses).safeParse(value("status"))
  const sortBy = value("sortBy"), sortOrder = value("sortOrder")
  return {
    search: value("search") || undefined,
    machineId: value("machineId") || undefined,
    status: status.success ? status.data : undefined,
    sortBy: Object.hasOwn(quoteSortFields, sortBy) ? sortBy : undefined,
    sortOrder: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : undefined,
    limit: Number.isInteger(limit) && limit >= 1 && limit <= 100 ? String(limit) : undefined,
    page: Number.isSafeInteger(page) && page >= 1 ? String(page) : undefined,
  }
}

export async function listOwnQuotes(query: Record<string, string | undefined>) {
  const { user } = await requireUser("quotes:read-own")
  if ((query.machineId && !objectId.safeParse(query.machineId).success) || (query.search?.length ?? 0) > 100) {
    throw new ServiceError(422, "Revisa el ID del equipo y que el código de búsqueda tenga hasta 100 caracteres.")
  }
  const result = ownQuoteList.safeParse(await privateData<unknown>("quotes:read-own", "quotes/me", query))
  if (!result.success || result.data.data.some(quote => quote.userId !== user._id)) throw new ServiceError(503)
  return result.data
}

export async function getOwnQuote(id: string) {
  const { user } = await requireUser("quotes:read-own")
  if (!objectId.safeParse(id).success) throw new ServiceError(404)
  const { data } = await privateData<unknown>("quotes:read-own", "quotes/" + id)
  const result = ownQuote.safeParse(data)
  if (!result.success) throw new ServiceError(503)
  if (result.data.userId !== user._id || result.data._id !== id.toLowerCase()) throw new ServiceError(404)
  return result.data
}
