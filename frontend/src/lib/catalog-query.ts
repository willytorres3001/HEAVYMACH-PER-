import type { Query } from "@/types/domain"

export const machineSortFields = {
  createdAt: "Fecha de registro", name: "Nombre", dailyRate: "Tarifa", year: "Año", brand: "Marca",
}
export const machineStatuses = ["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE"]

const textFilters = ["search", "categoryId", "brand", "location", "minPrice", "maxPrice"] as const

export function catalogQuery(input: Query): Record<string, string | undefined> {
  const value = (key: string) => typeof input[key] === "string" ? input[key].trim() : ""
  const filters = Object.fromEntries(textFilters.map(key => [key, value(key) || undefined]))
  const page = value("page"), sortBy = value("sortBy"), sortOrder = value("sortOrder")
  const operationalStatus = value("operationalStatus"), featured = value("featured")
  return {
    ...filters,
    page: /^[1-9]\d*$/.test(page) && Number.isSafeInteger(Number(page)) ? page : undefined,
    operationalStatus: machineStatuses.includes(operationalStatus) ? operationalStatus : undefined,
    featured: featured === "true" || featured === "false" ? featured : undefined,
    sortBy: Object.hasOwn(machineSortFields, sortBy) ? sortBy : undefined,
    sortOrder: sortOrder === "asc" || sortOrder === "desc" ? sortOrder : undefined,
  }
}
