import "server-only"
import { z } from "zod"
import { ServiceError } from "@/lib/errors"
import type { Query } from "@/types/domain"
import { catalogQuery } from "@/lib/catalog-query"
import { publicData, queryString } from "./server"

export const machineCardSchema = z.object({
  _id: z.string().min(1),
  name: z.string().min(1),
  code: z.string(),
  brand: z.string(),
  location: z.string(),
  dailyRate: z.number().nonnegative(),
  images: z.array(z.string()),
  operationalStatus: z.enum(["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE"]),
})
const paginationSchema = z.object({
  page: z.number().int().positive(),
  limit: z.number().int().positive(),
  total: z.number().int().nonnegative(),
  totalPages: z.number().int().nonnegative(),
})
const machineListSchema = z.object({ data: z.array(machineCardSchema), pagination: paginationSchema })
const categoryListSchema = z.object({
  data: z.array(z.object({ _id: z.string().min(1), name: z.string().min(1) })),
  pagination: paginationSchema,
})

export async function listPublicMachines(input: Query) {
  const query = catalogQuery(input)
  const response = await publicData<unknown>("machines", queryString(query), false)
  const list = machineListSchema.safeParse(response)
  if (!list.success) throw new ServiceError(503, "El servicio devolvió un listado incompatible.")
  return { items: list.data.data, pagination: list.data.pagination }
}

export async function listCatalogCategories() {
  const categories: { _id: string; name: string }[] = []
  let totalPages = 1
  for (let page = 1; page <= totalPages; page++) {
    const query = new URLSearchParams({ limit: "100", page: String(page) })
    const result = categoryListSchema.safeParse(await publicData<unknown>("categories", query.toString()))
    if (!result.success) throw new ServiceError(503, "El servicio devolvió categorías incompatibles.")
    categories.push(...result.data.data)
    totalPages = result.data.pagination.totalPages
  }
  return categories
}
