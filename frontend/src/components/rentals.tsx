import Link from "next/link"
import { today, dateLabel, labels, money } from "@/lib/format"
import { privateData } from "@/services/private"
import { publicData } from "@/services/server"
import { requireUser } from "@/lib/auth"
import type { Machine, Query, Quote, Reservation, User } from "@/types/domain"
import { Notice, Pages, Pairs, Status, Table } from "./shared"
import { Filters } from "./filters"
import { Confirm, EditForm } from "./mutation"

export const quoteStates = ["PENDING", "QUOTED", "ACCEPTED", "REJECTED", "CANCELLED", "EXPIRED"]
export const reservationStates = ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]
export const choices = (states: string[]): [string, string][] => states.map(state => [state, labels[state] || state])
const range = (row: { startDate: string; endDate: string }) => dateLabel(row.startDate) + " – " + dateLabel(row.endDate)
async function machineName(id: string, own: boolean) {
  return (own ? publicData<Machine>("machines/" + id) : privateData<Machine>("operations", "machines/" + id, { scope: "management" }))
    .then(result => result.data.name).catch(() => id)
}
async function customer(id: string) {
  return privateData<User>("users:manage", "users/" + id).then(({ data }) => data.firstName + " " + data.lastName).catch(() => id)
}
export async function Rentals({ own, quotes, query, history = false }: { own: boolean; quotes: boolean; query: Query; history?: boolean }) {
  const base = own ? "/cliente" : "/gestion"
  const path = base + (history ? "/historial" : quotes ? "/cotizaciones" : "/reservas")
  const link = base + (quotes ? "/cotizaciones/" : "/reservas/")
  const name = history ? "Historial de alquileres" : (own ? "Mis " : "Gestionar ") + (quotes ? "cotizaciones" : "reservas")
  const permission = quotes ? own ? "quotes:read-own" : "quotes:manage" : own ? "reservations:read-own" : "reservations:manage"
  const endpoint = (quotes ? "quotes" : "reservations") + (own ? "/me" : "")
  const terminal = ["COMPLETED", "CANCELLED"]
  const params = { ...query, limit: "12", ...(history ? { status: typeof query.status === "string" && terminal.includes(query.status) ? query.status : "COMPLETED" } : {}) }
  const result = await privateData<(Quote | Reservation)[]>(permission, endpoint, params)
  const machineIds = [...new Set(result.data.map(row => row.machineId))]
  const names = new Map(await Promise.all(machineIds.map(async id => [id, await machineName(id, own)] as const)))
  return <><div className="section-heading"><h1>{name}</h1>{own && quotes && <Link href="/maquinaria" className="button">Elegir equipo para cotizar</Link>}</div>
    <Filters path={path} query={params} fields={[{ name: "search", label: "Código" }, { name: "status", label: "Estado", choices: choices(history ? terminal : quotes ? quoteStates : reservationStates) },
      ...(!quotes ? [{ name: "startDate", label: "Desde", type: "date" as const }, { name: "endDate", label: "Hasta", type: "date" as const }] : [])]} />
    <Table headers={["Código", "Equipo", "Periodo", quotes ? "Importe" : "Monto", "Estado"]} rows={result.data.map(row => [
      <Link href={link + row._id} key={row._id}>{row.code}</Link>, names.get(row.machineId), range(row),
      money("total" in row ? row.total : row.finalTotal ?? row.estimatedTotal), <Status value={row.status} key="status" />
    ])} />
    <Pages paging={result.pagination} path={path} query={query} />
  </>
}
export async function RentalDetail({ id, own, quote }: { id: string; own: boolean; quote: boolean }) {
  const endpoint = (quote ? "quotes/" : "reservations/") + id
  const list = (own ? "/cliente" : "/gestion") + (quote ? "/cotizaciones" : "/reservas")
  const permission = quote ? own ? "quotes:read-own" : "quotes:manage" : own ? "reservations:read-own" : "reservations:manage"
  const { data } = await privateData<Quote | Reservation>(permission, endpoint, {}, true)
  const name = await machineName(data.machineId, own)
  let userName = data.userId
  if (!own && (await requireUser("operations")).user.role === "ADMIN") userName = await customer(data.userId)
  return <div className="stack">
    <div className="breadcrumbs"><Link href={list}>Volver al listado</Link></div>
    <div className="section-heading"><h1>{quote ? "Cotización" : "Reserva"} {data.code}</h1><Status value={data.status} /></div>
    <section className="panel"><h2>{name}</h2>
      <Pairs items={[["Inicio", dateLabel(data.startDate)], ["Devolución", dateLabel(data.endDate)], ...(!own ? [["Cliente", userName] as const] : []).map(([a,b]): [string,string] => [a,b]), ["Registrada", dateLabel(data.createdAt)]]} />
      {"estimatedTotal" in data ? <Pairs items={[
        ["Ubicación del proyecto", data.projectLocation], ["Trabajo", data.workType], ["Horas diarias", data.dailyHours], ["Operador", data.includeOperator ? "Solicitado" : "No solicitado"],
        ["Transporte", data.includeTransport ? "Solicitado" : "No solicitado"], ["Importe referencial", money(data.estimatedTotal)],
        ["Importe definitivo", data.finalTotal == null ? "Por cotizar" : money(data.finalTotal)], ["Válida hasta", data.validUntil ? dateLabel(data.validUntil) : "Por definir"],
        ["Observaciones de la solicitud", data.observations || "Sin observaciones"], ["Observaciones de la propuesta", data.staffObservations || "Sin observaciones"]
      ]} /> : <Pairs items={[["Monto acordado", money(data.total)], ["Solicitud de cancelación", data.cancellationRequestedAt ? dateLabel(data.cancellationRequestedAt) : "Sin solicitud pendiente"]]} />}
    </section>
    {"estimatedTotal" in data ? <QuoteActions own={own} item={data} endpoint={endpoint} /> : <ReservationActions own={own} item={data} endpoint={endpoint} />}
  </div>
}
async function QuoteActions({ own, item, endpoint }: { own: boolean; item: Quote; endpoint: string }) {
  if (own) return <div className="actions">
    {item.status === "PENDING" && <Confirm label="Cancelar solicitud" path={endpoint + "/cancel"} danger />}
    {item.status === "QUOTED" && (!item.validUntil || item.validUntil.slice(0, 10) >= today()) && <>
      <Confirm label="Aceptar cotización" path={endpoint + "/decision"} body={{ decision: "ACCEPTED" }} />
      <Confirm label="Rechazar cotización" path={endpoint + "/decision"} body={{ decision: "REJECTED" }} danger />
    </>}
    {item.status === "ACCEPTED" && <Notice>Tu propuesta fue aceptada. Consulta la confirmación en Mis reservas.</Notice>}
    {item.status === "EXPIRED" && <Link className="button" href={{ pathname: "/cliente/cotizaciones/nueva", query: { machineId: item.machineId } }}>Solicitar nueva cotización</Link>}
  </div>
  if (item.status === "PENDING") return <section className="panel"><h2>Responder propuesta</h2>
    <EditForm path={endpoint + "/respond"} label="Enviar propuesta" fields={[
      { name: "finalTotal", label: "Importe definitivo (S/)", type: "number", min: .01, step: ".01" },
      { name: "validUntil", label: "Vigencia", type: "date", min: today() },
      { name: "staffObservations", label: "Observaciones de la propuesta", type: "textarea", wide: true, required: false }
    ]} /></section>
  if (item.status === "ACCEPTED") {
    const existing = await privateData<Reservation[]>("reservations:manage", "reservations", { quoteId: item._id, limit: "12" }).then(result => result.data.find(row => row.quoteId === item._id)).catch(() => undefined)
    return existing ? <Link href={"/gestion/reservas/" + existing._id} className="button secondary w-fit">Ver reserva</Link> :
      <Confirm label="Confirmar reserva" path="reservations" method="POST" body={{ quoteId: item._id }} go="/gestion/reservas/" description="El servicio comprobará la disponibilidad del equipo para estas fechas." />
  }
  return null
}
function ReservationActions({ own, item, endpoint }: { own: boolean; item: Reservation; endpoint: string }) {
  if (own) return ["PENDING", "CONFIRMED"].includes(item.status) && !item.cancellationRequestedAt ?
    <Confirm label="Solicitar cancelación" path={endpoint + "/cancel-request"} method="POST" danger /> : null
  const next: Record<string, [string, string][]> = {
    PENDING: [["CONFIRMED", "Confirmar reserva"], ["CANCELLED", "Cancelar reserva"]],
    CONFIRMED: [["IN_PROGRESS", "Iniciar alquiler"], ["CANCELLED", item.cancellationRequestedAt ? "Aprobar cancelación" : "Cancelar reserva"]],
    IN_PROGRESS: [["COMPLETED", "Finalizar alquiler"]]
  }
  return <div className="actions">{next[item.status]?.map(([status, label]) =>
    <Confirm key={status} label={label} path={endpoint + "/status"} body={{ status }} danger={status === "CANCELLED"} />)}
    {item.cancellationRequestedAt && ["CONFIRMED", "PENDING"].includes(item.status) && <Confirm label="Rechazar solicitud de cancelación" path={endpoint + "/status"} body={{ cancellationDecision: "REJECTED" }} />}
  </div>
}
