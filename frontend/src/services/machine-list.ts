import "server-only"
import { z } from "zod"
import { ServiceError } from "@/lib/errors"
import { publicData } from "./server"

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
const machineListSchema = z.object({
  data: z.array(machineCardSchema),
  pagination: z.object({ total: z.number().int().nonnegative() }),
})

export async function listPublicMachines() {
  // Fetch one batch using the documented limit. Interactive pagination is separate.
  const response = await publicData<unknown>("machines", "limit=100", false)
  const list = machineListSchema.safeParse(response)
  if (!list.success) throw new ServiceError(503, "El servicio devolvió un listado incompatible.")
  return { items: list.data.data, total: list.data.pagination.total }
}
