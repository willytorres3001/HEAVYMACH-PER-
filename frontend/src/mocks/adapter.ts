import "server-only"
import { randomUUID, scryptSync, timingSafeEqual } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs"
import { join } from "node:path"
import { days, today, validRange } from "@/lib/format"
import { ServiceError } from "@/lib/errors"
import type { AuditLog, Category, Entity, Machine, Maintenance, Quote, Reservation, Role, Settings, User } from "@/types/domain"

type DemoUser = User & { passwordHash: string }
type Store = {
  users: DemoUser[]; machines: Machine[]; categories: Category[]; quotes: Quote[]; reservations: Reservation[]
  maintenances: Maintenance[]; audit: AuditLog[]; settings: Settings
}
type Data = Record<string, unknown>
const directory = join(process.cwd(), process.env.HEAVYMACH_DEMO_DIR || ".demo")
const file = join(directory, "store.json")
const images = join(directory, "images")
const now = () => new Date().toISOString()
function entity(id: string = randomUUID()): Entity { const date = now(); return { _id: id, createdAt: date, updatedAt: date } }
function hash(password: string, salt: string = randomUUID()) { return salt + ":" + scryptSync(password, salt, 32).toString("hex") }
function matches(password: string, value: string) {
  const salt = value.split(":")[0]
  return timingSafeEqual(Buffer.from(hash(password, salt)), Buffer.from(value))
}
function seed(): Store {
  const categories = [
    { ...entity("excavadoras"), name: "Excavadoras", description: "Excavación y movimiento de tierras.", image: "/images/excavadora.jpg", active: true },
    { ...entity("cargadores"), name: "Cargadores frontales", description: "Carga y manipulación de material.", image: "/images/cargador.jpg", active: true },
    { ...entity("retroexcavadoras"), name: "Retroexcavadoras", description: "Zanjas y carga en espacios reducidos.", image: "/images/retroexcavadora.jpg", active: true }
  ]
  const inventory = [
    ["Excavadora CAT 320C", "excavadoras", "Caterpillar", "320C", 1240, "Lima", 138, 21.5],
    ["Cargador Volvo L120E", "cargadores", "Volvo", "L120E", 1090, "Lima", 230, 19.8],
    ["Retroexcavadora JCB 3CX", "retroexcavadoras", "JCB", "3CX", 780, "Callao", 92, 8.1],
    ["Excavadora CAT 320", "excavadoras", "Caterpillar", "320", 1290, "Arequipa", 172, 22]
  ] as const
  const machines = Array.from({ length: 16 }, (_, index): Machine => {
    const [name, categoryId, brand, model, dailyRate, location, powerHP, operatingWeight] = inventory[index % inventory.length]
    const gallery = index % 4 === 3 ? ["/images/excavadora-lateral.jpg", "/images/excavadora.jpg"] : [categories.find(item => item._id === categoryId)!.image]
    return { ...entity("machine-" + (index + 1)), code: "MAQ-" + String(index + 1).padStart(3, "0"), name, categoryId, brand, model,
      serialNumber: "HM-DEMO-" + (index + 1), year: 2016 + index % 8, powerHP, operatingWeight, hourMeter: 1230 + index * 150, dailyRate: dailyRate + Math.floor(index / 4) * 40,
      location, description: categories.find(item => item._id === categoryId)!.description, images: gallery,
      operationalStatus: index === 5 ? "MAINTENANCE" : index === 11 ? "OUT_OF_SERVICE" : "OPERATIONAL", active: true }
  })
  const users = (["ADMIN", "STAFF", "CLIENT"] as const).map((role, index) => ({
    ...entity(role.toLowerCase()), firstName: ["Camila", "Diego", "Lucía"][index], lastName: ["Vargas", "Salazar", "Rojas"][index],
    email: role.toLowerCase() + "@heavymach.test", phone: "987654321", role, active: true, passwordHash: hash("HeavyMach26!")
  }))
  return { categories, machines, users, quotes: [], reservations: [], maintenances: [], audit: [],
    settings: { companyName: "HeavyMach Perú", email: "", phone: "", address: "" } }
}
function save(store: Store) {
  mkdirSync(directory, { recursive: true })
  const temp = file + ".tmp"
  writeFileSync(temp, JSON.stringify(store), { mode: 0o600 })
  renameSync(temp, file)
}
function load(): Store {
  try { return JSON.parse(readFileSync(file, "utf8")) } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
    const store = seed()
    save(store)
    return store
  }
}
function view(user: DemoUser): User {
  const { _id, firstName, lastName, email, phone, active, role, createdAt, updatedAt } = user
  return { _id, firstName, lastName, email, phone, active, role, createdAt, updatedAt }
}
function requireEntity<T extends Entity>(items: T[], id: string) {
  const item = items.find(row => row._id === id)
  if (!item) throw new ServiceError(404)
  return item
}
function owner(item: { userId: string }, user?: User) {
  if (!user || (user.role === "CLIENT" && item.userId !== user._id)) throw new ServiceError(404)
}
function text(data: Data, key: string, required = true) {
  const value = data[key]
  if (typeof value === "string" && (!required || value.trim())) return value.trim()
  if (!required && value === undefined) return ""
  throw new ServiceError(422, undefined, { [key]: ["Completa este campo."] })
}
function numeric(data: Data, key: string, min = 0, max = Number.MAX_SAFE_INTEGER) {
  const value = data[key]
  if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max) return value
  throw new ServiceError(422, undefined, { [key]: ["Revisa el valor ingresado."] })
}
function option<T extends string>(data: Data, key: string, options: readonly T[]): T {
  const value = text(data, key) as T
  if (!options.includes(value)) throw new ServiceError(422, undefined, { [key]: ["Selecciona un valor válido."] })
  return value
}
function availability(store: Store, machine: Machine, start: string, end: string, except?: string) {
  if (!validRange(start, end)) throw new ServiceError(422, "La devolución debe ser posterior al inicio.")
  const overlaps = (item: { startDate: string; endDate: string }) => item.startDate.slice(0, 10) < end && start < item.endDate.slice(0, 10)
  return machine.active && machine.operationalStatus === "OPERATIONAL"
    && !store.reservations.some(row => row._id !== except && row.machineId === machine._id && ["CONFIRMED", "IN_PROGRESS"].includes(row.status) && overlaps(row))
    && !store.maintenances.some(row => row._id !== except && row.machineId === machine._id && ["SCHEDULED", "IN_PROGRESS"].includes(row.status) && overlaps(row))
}
function list<T>(items: T[], search: URLSearchParams) {
  const limit = Math.min(100, Math.max(1, Number(search.get("limit")) || 12))
  const page = Math.max(1, Math.floor(Number(search.get("page")) || 1))
  return Response.json({ success: true, message: "Listado obtenido.", data: items.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) } })
}
const ok = (data: unknown, status = 200) => Response.json({ success: true, message: "Operación completada.", data }, { status })
function filter<T extends Entity>(items: T[], query: URLSearchParams, keys: string[] = ["status", "machineId", "quoteId"]) {
  const search = query.get("search")?.toLowerCase()
  return items.filter(item => {
    const row = item as T & Record<string, unknown>
    return keys.every(key => !query.get(key) || String(row[key]) === query.get(key)) &&
      (!search || Object.values(row).some(value => typeof value === "string" && value.toLowerCase().includes(search))) &&
      (!query.get("startDate") || (row.endDate ? String(row.endDate).slice(0, 10) > query.get("startDate")! : item.createdAt.slice(0, 10) >= query.get("startDate")!)) &&
      (!query.get("endDate") || (row.startDate ? String(row.startDate).slice(0, 10) < query.get("endDate")! : item.createdAt.slice(0, 10) <= query.get("endDate")!))
  })
}
function csv(rows: { label: string; value: number }[]) {
  return new Response("\uFEFFIndicador,Valor\r\n" + rows.map(row => '"' + row.label.replaceAll('"', '""') + '",' + row.value).join("\r\n"), { headers: { "Content-Type": "text/csv; charset=utf-8" } })
}
export async function demoAdapter(path: string, method: string, query: URLSearchParams, body?: unknown, user?: User): Promise<Response> {
  try {
    const [collection, id, action] = path.split("/")
    if (collection === "uploads") {
      if (method === "GET") {
        try {
          const [key, extension] = id.split("-").reduce<[string, string]>((acc, part, index, all) => index === all.length - 1 ? [acc[0], part] : [acc[0] + (index ? "-" : "") + part, ""], ["", ""])
          const mime = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }[extension]
          if (!mime || !/^[a-f0-9-]{36}$/.test(key)) throw new ServiceError(404)
          return new Response(new Uint8Array(readFileSync(join(images, id))), { headers: { "Content-Type": mime } })
        } catch { throw new ServiceError(404) }
      }
      const files = body instanceof FormData ? body.getAll("images") : []
      if (!files.length || files.length > 5 || files.some(entry => !(entry instanceof File) || entry.size > 2_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(entry.type))) throw new ServiceError(422, "Carga de 1 a 5 imágenes JPG, PNG o WebP de hasta 2 MB cada una.")
      const prepared = await Promise.all((files as File[]).map(async item => {
        const bytes = Buffer.from(await item.arrayBuffer())
        const extension = item.type.split("/")[1]
        const valid = extension === "jpeg" ? bytes.subarray(0, 3).equals(Buffer.from([255, 216, 255])) : extension === "png" ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) : bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP"
        if (!valid) throw new ServiceError(422, "La imagen no coincide con el formato indicado.")
        return { name: randomUUID() + "-" + extension, bytes }
      }))
      mkdirSync(images, { recursive: true })
      for (const image of prepared) writeFileSync(join(images, image.name), image.bytes)
      return ok({ urls: prepared.map(image => "/api/backend/uploads/" + image.name) }, 201)
    }
    const store = load()
    const data = (body || {}) as Data
    function commit<T>(value: T, status = 200, resourceId?: string) {
      if (user) store.audit.unshift({ ...entity(), userId: user._id, userName: user.firstName + " " + user.lastName, action: ({ POST: "Creación", PATCH: "Actualización", PUT: "Edición", DELETE: "Desactivación" } as Record<string, string>)[method], resource: collection, resourceId: resourceId || id || String((value as Entity)?._id || "") })
      save(store)
      return ok(value, status)
    }
    if (collection === "health") return ok({ status: "Demostración" })
    if (collection === "auth") {
      if (id === "me") {
        const item = requireEntity(store.users, user?._id || query.get("id") || "")
        if (!item.active) throw new ServiceError(403)
        return ok(view(item))
      }
      const email = text(data, "email").toLowerCase()
      if (id === "login") {
        const item = store.users.find(row => row.email === email)
        if (!item?.active || !matches(text(data, "password"), item.passwordHash)) throw new ServiceError(401)
        return ok({ user: view(item) })
      }
    }
    if (path === "auth/register" || (path === "users" && method === "POST")) {
      const email = text(data, "email").toLowerCase()
      if (store.users.some(item => item.email === email)) throw new ServiceError(409, "Este correo ya está registrado.")
      const password = text(data, "password")
      if (password.length < 8) throw new ServiceError(422, "Usa al menos ocho caracteres.")
      const item: DemoUser = { ...entity(), email, firstName: text(data, "firstName"), lastName: text(data, "lastName"), phone: text(data, "phone"), role: path === "users" ? "STAFF" : "CLIENT", active: true, passwordHash: hash(password) }
      store.users.push(item)
      return commit(view(item), 201)
    }
    if (collection === "users") {
      if (!id) return list(filter(store.users.map(view), query, ["role", "active"]), query)
      const item = requireEntity(store.users, id === "me" ? user?._id || "" : id)
      if (method === "GET") return ok(view(item))
      if (action === "password") {
        if (!matches(text(data, "currentPassword"), item.passwordHash)) throw new ServiceError(422, "La contraseña actual es incorrecta.")
        const password = text(data, "newPassword")
        if (password.length < 8) throw new ServiceError(422, "Usa al menos ocho caracteres.")
        item.passwordHash = hash(password)
      } else if (action === "role" || action === "status") {
        if (action === "status" && typeof data.active !== "boolean") throw new ServiceError(422)
        const role = action === "role" ? option<Role>(data, "role", ["ADMIN", "STAFF", "CLIENT"]) : item.role
        const active = action === "status" ? data.active === true : item.active
        if (item._id === user?._id && !active) throw new ServiceError(409, "No puedes bloquear tu propia cuenta.")
        if (item.role === "ADMIN" && item.active && (!active || role !== "ADMIN") && !store.users.some(row => row._id !== item._id && row.role === "ADMIN" && row.active)) throw new ServiceError(409, "Debe quedar al menos un administrador activo.")
        Object.assign(item, { role, active })
      } else {
        const email = text(data, "email").toLowerCase()
        if (store.users.some(row => row._id !== item._id && row.email === email)) throw new ServiceError(409, "Este correo ya está registrado.")
        Object.assign(item, { firstName: text(data, "firstName"), lastName: text(data, "lastName"), email, phone: text(data, "phone", false) })
      }
      item.updatedAt = now()
      return commit(view(item), 200, item._id)
    }
    const management = query.get("scope") === "management"
    if (collection === "categories") {
      if (method === "GET") return list(store.categories.filter(item => item.active || management).map(item => ({ ...item, machineCount: store.machines.filter(row => row.categoryId === item._id).length })), query)
      if (method === "DELETE") {
        const item = requireEntity(store.categories, id)
        if (store.machines.some(row => row.active && row.categoryId === id)) throw new ServiceError(409, "La categoría tiene equipos activos asociados.")
        item.active = false
        item.updatedAt = now()
        return commit(item)
      }
      const values = { name: text(data, "name"), description: text(data, "description") }
      if (store.categories.some(item => item._id !== id && item.name.toLowerCase() === values.name.toLowerCase())) throw new ServiceError(409, "Ya existe una categoría con ese nombre.")
      if (id) return commit(Object.assign(requireEntity(store.categories, id), values, { updatedAt: now(), ...(typeof data.active === "boolean" ? { active: data.active } : {}) }))
      const item = { ...entity(), ...values, active: true }
      store.categories.push(item)
      return commit(item, 201)
    }
    if (collection === "machines") {
      if (method === "GET") {
        if (id) {
          const item = requireEntity(store.machines, id)
          if (!item.active && !management) throw new ServiceError(404)
          if (action === "availability") return ok({ available: availability(store, item, query.get("startDate") || "", query.get("endDate") || "") })
          return ok(item)
        }
        const search = query.get("search")?.toLowerCase()
        const start = query.get("startDate"), end = query.get("endDate")
        if ((start || end) && (!start || !end || !validRange(start, end))) throw new ServiceError(422, "Selecciona un intervalo de fechas válido.")
        const items = store.machines.filter(item => (item.active || management) && (!search || [item.name, item.model, item.code, item.brand].some(value => value.toLowerCase().includes(search))) &&
          ["categoryId", "brand", "operationalStatus"].every(key => !query.get(key) || item[key as "brand"] === query.get(key)) &&
          (!query.get("maxRate") || item.dailyRate <= Number(query.get("maxRate"))) &&
          (!query.get("minRate") || item.dailyRate >= Number(query.get("minRate"))) &&
          (!start || !end || availability(store, item, start, end)))
        const sort = query.get("sort")
        items.sort((a, b) => sort === "rate-asc" ? a.dailyRate - b.dailyRate : sort === "rate-desc" ? b.dailyRate - a.dailyRate : a.name.localeCompare(b.name, "es"))
        return list(items, query)
      }
      if (method === "DELETE") {
        const item = requireEntity(store.machines, id)
        if (store.reservations.some(row => row.machineId === id && ["CONFIRMED", "IN_PROGRESS"].includes(row.status))) throw new ServiceError(409, "El equipo tiene reservas activas.")
        return commit(Object.assign(item, { active: false, updatedAt: now() }))
      }
      const category = requireEntity(store.categories, text(data, "categoryId"))
      if (!category.active && (!id || requireEntity(store.machines, id).categoryId !== category._id)) throw new ServiceError(422, "Selecciona una categoría activa.")
      const code = text(data, "code")
      const serialNumber = text(data, "serialNumber")
      if (store.machines.some(item => item._id !== id && (item.code === code || item.serialNumber === serialNumber))) throw new ServiceError(409, "Ya existe un equipo con ese código o número de serie.")
      const values = {
        code, serialNumber, categoryId: category._id, name: text(data, "name"), brand: text(data, "brand"), model: text(data, "model"),
        year: numeric(data, "year", 1900, new Date().getFullYear() + 1), powerHP: numeric(data, "powerHP", 1), operatingWeight: numeric(data, "operatingWeight", 0.01),
        hourMeter: numeric(data, "hourMeter"), dailyRate: numeric(data, "dailyRate", 0.01), location: text(data, "location"), description: text(data, "description"),
        images: Array.isArray(data.images) ? data.images.filter((value): value is string => typeof value === "string" && /^\/(?:images\/[a-z-]+\.jpg|api\/backend\/uploads\/[a-z0-9-]+)$/.test(value)).slice(0, 5) : [],
        operationalStatus: option(data, "operationalStatus", ["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE"] as const)
      }
      if (id) return commit(Object.assign(requireEntity(store.machines, id), values, { updatedAt: now() }))
      const item = { ...entity(), ...values, active: true }
      store.machines.unshift(item)
      return commit(item, 201)
    }
    if (collection === "quotes") {
      for (const item of store.quotes) if (item.status === "QUOTED" && item.validUntil && item.validUntil.slice(0, 10) < today()) item.status = "EXPIRED"
      if (method === "GET" && (!id || id === "me")) return list(filter(store.quotes.filter(row => id !== "me" || row.userId === user?._id), query), query)
      if (method === "POST" && user) {
        const machine = requireEntity(store.machines, text(data, "machineId"))
        const startDate = text(data, "startDate"), endDate = text(data, "endDate")
        if (startDate < today()) throw new ServiceError(422, "El inicio no puede estar en el pasado.")
        if (!availability(store, machine, startDate, endDate)) throw new ServiceError(409, "El equipo no está disponible para esas fechas.")
        const item: Quote = { ...entity(), code: "COT-" + String(store.quotes.length + 1).padStart(3, "0"), status: "PENDING", userId: user._id, machineId: machine._id,
          startDate, endDate, dailyHours: numeric(data, "dailyHours", 1, 24), projectLocation: text(data, "projectLocation"), workType: text(data, "workType"),
          includeOperator: data.includeOperator === true, includeTransport: data.includeTransport === true, observations: text(data, "observations", false), estimatedTotal: machine.dailyRate * days(startDate, endDate) }
        store.quotes.unshift(item)
        return commit(item, 201)
      }
      const item = requireEntity(store.quotes, id)
      owner(item, user)
      if (method === "GET") return ok(item)
      if (action === "respond" && item.status === "PENDING") {
        const validUntil = text(data, "validUntil")
        if (validUntil < today() || !validRange(validUntil, "9999-12-31")) throw new ServiceError(422, "La vigencia debe ser una fecha válida desde hoy.")
        Object.assign(item, { finalTotal: numeric(data, "finalTotal", 0.01), staffObservations: text(data, "staffObservations", false), validUntil, status: "QUOTED" })
      } else if (action === "decision" && item.status === "QUOTED") item.status = option(data, "decision", ["ACCEPTED", "REJECTED"] as const)
      else if (action === "cancel" && item.status === "PENDING") item.status = "CANCELLED"
      else throw new ServiceError(409, "La cotización ya no admite esa acción.")
      item.updatedAt = now()
      return commit(item)
    }
    if (collection === "reservations") {
      if (method === "GET" && (!id || id === "me")) return list(filter(store.reservations.filter(row => id !== "me" || row.userId === user?._id), query), query)
      if (method === "POST" && !id) {
        const quote = requireEntity(store.quotes, text(data, "quoteId"))
        if (quote.status !== "ACCEPTED" || quote.finalTotal === undefined || store.reservations.some(row => row.quoteId === quote._id)) throw new ServiceError(409, "La cotización no admite una nueva reserva.")
        if (!availability(store, requireEntity(store.machines, quote.machineId), quote.startDate, quote.endDate)) throw new ServiceError(409, "El equipo no está disponible para esas fechas.")
        const item: Reservation = { ...entity(), code: "RES-" + String(store.reservations.length + 1).padStart(3, "0"), quoteId: quote._id, machineId: quote.machineId,
          userId: quote.userId, startDate: quote.startDate, endDate: quote.endDate, total: quote.finalTotal, status: "CONFIRMED" }
        store.reservations.unshift(item)
        return commit(item, 201)
      }
      const item = requireEntity(store.reservations, id)
      owner(item, user)
      if (method === "GET") return ok(item)
      if (action === "cancel-request") {
        if (!["CONFIRMED", "PENDING"].includes(item.status) || item.cancellationRequestedAt) throw new ServiceError(409, "La reserva no admite otra solicitud de cancelación.")
        item.cancellationRequestedAt = now()
      } else if (data.cancellationDecision === "REJECTED" && item.cancellationRequestedAt) {
        delete item.cancellationRequestedAt
      } else {
        const next = option(data, "status", ["CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const)
        const options: Record<string, string[]> = { PENDING: ["CONFIRMED", "CANCELLED"], CONFIRMED: ["IN_PROGRESS", "CANCELLED"], IN_PROGRESS: ["COMPLETED"] }
        if (!options[item.status]?.includes(next)) throw new ServiceError(409, "La reserva ya no admite ese cambio.")
        if (next === "CONFIRMED" && !availability(store, requireEntity(store.machines, item.machineId), item.startDate, item.endDate, id)) throw new ServiceError(409, "El equipo ya no está disponible.")
        item.status = next
        delete item.cancellationRequestedAt
      }
      item.updatedAt = now()
      return commit(item)
    }
    if (collection === "maintenances") {
      if (method === "GET") return list(filter(store.maintenances, query), query)
      const previous = id ? requireEntity(store.maintenances, id) : undefined
      const input = { ...previous, ...data }
      const machineId = text(input, "machineId"), startDate = text(input, "startDate"), endDate = text(input, "endDate")
      requireEntity(store.machines, machineId)
      const status = option(input, "status", ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"] as const)
      if (!validRange(startDate, endDate)) throw new ServiceError(422, "Selecciona un intervalo válido.")
      const overlaps = (row: { startDate: string; endDate: string }) => row.startDate < endDate && startDate < row.endDate
      if (["SCHEDULED", "IN_PROGRESS"].includes(status) && (store.reservations.some(row => row.machineId === machineId && ["CONFIRMED", "IN_PROGRESS"].includes(row.status) && overlaps(row)) ||
        store.maintenances.some(row => row.machineId === machineId && row._id !== id && ["SCHEDULED", "IN_PROGRESS"].includes(row.status) && overlaps(row)))) throw new ServiceError(409, "Existe una reserva o mantenimiento en ese intervalo.")
      const values = { machineId, startDate, endDate, status, type: option(input, "type", ["PREVENTIVE", "CORRECTIVE"] as const), cost: numeric(input, "cost"), description: text(input, "description") }
      if (previous) return commit(Object.assign(previous, values, { updatedAt: now() }))
      const item = { ...entity(), ...values }
      store.maintenances.unshift(item)
      return commit(item, 201)
    }
    if (collection === "settings") {
      if (method === "GET") return ok(store.settings)
      for (const key of ["companyName", "email", "phone", "address"] as const) store.settings[key] = text(data, key, key === "companyName")
      return commit(store.settings)
    }
    if (collection === "audit-logs") return list(filter(store.audit, query, ["resource", "userId"]), query)
    if (collection === "dashboard" || collection === "reports") {
      const client = user?.role === "CLIENT"
      const category = query.get("categoryId")
      const inCategory = (row: { machineId: string }) => !category || store.machines.some(item => item._id === row.machineId && item.categoryId === category)
      const quotes = filter(store.quotes.filter(row => (!client || row.userId === user?._id) && inCategory(row)), query)
      const reservations = filter(store.reservations.filter(row => (!client || row.userId === user?._id) && inCategory(row)), query)
      const maintenances = filter(store.maintenances.filter(inCategory), query)
      const financial = id === "financial" || (collection === "dashboard" && user?.role === "ADMIN")
      const indicators: { label: string; value: number; currency?: boolean }[] = [
        { label: "Cotizaciones pendientes", value: quotes.filter(item => item.status === "PENDING").length },
        { label: "Reservas activas", value: reservations.filter(item => ["CONFIRMED", "IN_PROGRESS"].includes(item.status)).length },
        { label: "Alquileres finalizados", value: reservations.filter(item => item.status === "COMPLETED").length }
      ]
      if (!client) indicators.push({ label: "Equipos activos", value: store.machines.filter(item => item.active).length }, { label: "Mantenimientos programados", value: maintenances.filter(item => item.status === "SCHEDULED").length })
      if (collection === "dashboard" && user?.role === "ADMIN") indicators.push({ label: "Usuarios activos", value: store.users.filter(item => item.active).length })
      if (financial) indicators.push({ label: "Ingresos estimados", value: reservations.filter(item => item.status !== "CANCELLED").reduce((total, item) => total + item.total, 0), currency: true })
      const series = store.categories.map(item => ({ label: item.name, value: quotes.filter(row => store.machines.some(machine => machine._id === row.machineId && machine.categoryId === item._id)).length }))
      if (query.get("format") === "csv") return csv(indicators)
      return ok({ indicators, series, activity: [...quotes, ...reservations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 5).map(item => ({ label: item.code, detail: item.status })) })
    }
    throw new ServiceError(404)
  } catch (error) {
    const issue = error instanceof ServiceError ? error : new ServiceError(500)
    return Response.json({ success: false, message: issue.message, errors: issue.fields }, { status: issue.status })
  }
}
