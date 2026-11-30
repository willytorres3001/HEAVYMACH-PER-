import "server-only"
import { z } from "zod"
import { ServiceError } from "@/lib/errors"
import { machineCardSchema } from "./machine-list"
import { publicData } from "./server"

const optionalMeasurement = z.number().nonnegative().nullish()
const machineDetailSchema = machineCardSchema.extend({
  categoryId: z.string(),
  category: z.object({ name: z.string().min(1) }).nullish(),
  model: z.string(),
  year: z.number().int(),
  powerHP: optionalMeasurement,
  operatingWeight: optionalMeasurement,
  description: z.string(),
})

export async function getPublicMachine(id: string) {
  if (!/^[0-9a-f]{24}$/i.test(id)) throw new ServiceError(404)
  const { data } = await publicData<unknown>("machines/" + id, "", false)
  const detail = machineDetailSchema.safeParse(data)
  if (!detail.success) throw new ServiceError(503, "El servicio devolvió una ficha incompatible.")
  return detail.data
}
