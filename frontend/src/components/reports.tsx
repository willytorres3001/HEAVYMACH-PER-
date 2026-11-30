import Link from "next/link"
import { privateData } from "@/services/private"
import { requireUser } from "@/lib/auth"
import { demo, publicData, queryString } from "@/services/server"
import type { Category, Machine, Query, Role, Stats } from "@/types/domain"
import { labels, money, validRange } from "@/lib/format"
import { Notice, Status } from "./shared"
import { LazyChart } from "./chart-lazy"
import { Filters } from "./filters"
import { choices, reservationStates } from "./rentals"
import { ExportReport } from "./report-download"

function Statistics({ data, dashboard = false }: { data: Stats; dashboard?: boolean }) {
  if (!Array.isArray(data?.indicators)) return <Notice error>El servicio devolvió indicadores con un formato diferente al contrato acordado.</Notice>
  return <div className="stack"><div className="metrics" aria-label="Indicadores">
    {data.indicators.map(item => <div className="metric" key={item.label}><span className="muted">{item.label}</span>
      <strong>{item.currency ? money(item.value) : new Intl.NumberFormat("es-PE").format(item.value)}</strong>
    </div>)}</div>
    {!!data.series?.length && <section className="panel"><h2>Solicitudes por categoría</h2><LazyChart series={data.series} />
      <ul className="flex flex-wrap gap-4">{data.series.map(row => <li key={row.label}>{row.label} <strong>{row.value}</strong></li>)}</ul>
    </section>}
    {dashboard && <section className="panel"><h2>Actividad reciente</h2>{data.activity?.length ? <ul className="stack">
      {data.activity.map((row, index) => <li className="actions" key={row.label + index}><span>{row.label}</span>{labels[row.detail] ? <Status value={row.detail} /> : <span>{row.detail}</span>}</li>)}
    </ul> : <Notice>Aún no hay actividad reciente.</Notice>}</section>}
  </div>
}
export async function Dashboard({ role }: { role: Role }) {
  const permission = role === "ADMIN" ? "admin" : role === "STAFF" ? "operations" : "client"
  await requireUser(permission)
  const stats = demo ? await privateData<Stats>(permission, "dashboard/stats") : null
  const title = role === "ADMIN" ? "Panel administrativo" : role === "STAFF" ? "Resumen operativo" : "Resumen de mi cuenta"
  return <div className="stack"><h1>{title}</h1><div className="actions">
    {role === "CLIENT" ? <><Link href="/maquinaria" className="button">Elegir maquinaria</Link><Link href="/cliente/reservas" className="button secondary">Mis reservas</Link></> :
      <><Link href="/gestion/cotizaciones" className="button">Revisar cotizaciones</Link><Link href="/gestion/reservas" className="button secondary">Gestionar reservas</Link></>}
  </div>{stats && <Statistics data={stats.data} dashboard />}</div>
}
export async function Reports({ financial, query }: { financial: boolean; query: Query }) {
  const path = financial ? "/admin/reportes" : "/gestion/reportes"
  const scope = !financial && query.report === "reservations" ? "reservations" : financial ? "financial" : "operational"
  const endpoint = "reports/" + scope
  const input = Object.fromEntries(["startDate", "endDate", "categoryId", "machineId", "status"].flatMap(key => typeof query[key] === "string" && query[key] ? [[key, query[key]]] : []))
  const invalid = input.startDate && input.endDate && !validRange(input.startDate, input.endDate)
  const [result, categories, machines] = await Promise.allSettled([
    invalid ? Promise.resolve(null) : privateData<Stats>(financial ? "reports:financial" : "reports:operational", endpoint, input),
    publicData<Category[]>("categories", "limit=100"),
    privateData<Machine[]>("operations", "machines", { scope: "management", limit: "100" })
  ])
  return <div className="stack"><h1>{financial ? "Reportes financieros" : "Reportes operativos"}</h1>
    {financial && <p className="muted">Los ingresos estimados corresponden a importes de alquiler. Los ingresos cobrados se muestran cuando el backend dispone de ese indicador.</p>}
    <Filters path={path} query={query} fields={[
      ...(!financial ? [{ name: "report", label: "Reporte", choices: [["operational", "Operativo"], ["reservations", "Reservas"]] as [string, string][] }] : []),
      { name: "startDate", label: "Desde", type: "date" }, { name: "endDate", label: "Hasta", type: "date" },
      { name: "categoryId", label: "Categoría", choices: categories.status === "fulfilled" ? categories.value.data.map(row => [row._id, row.name]) : [] },
      { name: "machineId", label: "Equipo", choices: machines.status === "fulfilled" ? machines.value.data.map(row => [row._id, row.code + " · " + row.name]) : [] },
      { name: "status", label: "Estado de reserva", choices: choices(reservationStates) }
    ]} />
    {invalid ? <Notice error>El fin debe ser posterior al inicio.</Notice> : result.status === "rejected" ? <Notice error>No se pudo consultar el reporte. Intenta nuevamente.</Notice> :
      result.value && <><ExportReport path={endpoint + "?" + queryString({ ...input, format: "csv" })} /><Statistics data={result.value.data} /></>}
  </div>
}
