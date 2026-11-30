import Link from "next/link"
import { privateData } from "@/services/private"
import { publicData } from "@/services/server"
import { requireUser } from "@/lib/auth"
import { hasPermission } from "@/lib/permissions"
import { dateLabel, money } from "@/lib/format"
import type { Category, Machine, Maintenance, Query } from "@/types/domain"
import { Pages, Status, Table } from "./shared"
import { Confirm, EditForm, type Field } from "./mutation"
import { Filters } from "./filters"
import { choices } from "./rentals"
import { MachineForm } from "./machine-form"

const statuses = ["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE"]
const maintenance = ["SCHEDULED", "IN_PROGRESS", "COMPLETED", "CANCELLED"]
export async function Fleet({ query }: { query: Query }) {
  const { user } = await requireUser("operations")
  const [result, { data: categories }] = await Promise.all([
    privateData<Machine[]>("operations", "machines", { ...query, scope: "management", limit: "12" }),
    publicData<Category[]>("categories", "limit=100").catch(() => ({ data: [] }))
  ])
  return <><div className="section-heading"><h1>Gestión de maquinaria</h1><Link className="button" href="/gestion/maquinaria/nueva">Nueva maquinaria</Link></div>
    <Filters path="/gestion/maquinaria" query={query} fields={[
      { name: "search", label: "Código, nombre o marca" }, { name: "categoryId", label: "Categoría", choices: categories.map(row => [row._id, row.name]) },
      { name: "operationalStatus", label: "Estado operativo", choices: choices(statuses) }
    ]} />
    <Table headers={["Código y equipo", "Marca / modelo", "Tarifa diaria", "Estado", "Acciones"]} rows={result.data.map(row => [
      <div key="name"><strong>{row.code}</strong><br />{row.name}</div>, row.brand + " " + row.model, money(row.dailyRate),
      <div className="stack" key="status"><Status value={row.active} /><Status value={row.operationalStatus} /></div>,
      <div className="actions" key="actions"><Link href={"/gestion/maquinaria/" + row._id + "/editar"}>Editar</Link>
        {row.active && hasPermission(user.role, "machines:deactivate") && <Confirm label="Desactivar" path={"machines/" + row._id} method="DELETE" description={"Desactivar el equipo " + row.code + " lo retira del catálogo público."} danger />}</div>
    ])} />
    <Pages paging={result.pagination} path="/gestion/maquinaria" query={query} />
  </>
}
export async function MachineEditor({ id }: { id?: string }) {
  const { user } = await requireUser("operations")
  const [machine, { data: categories }] = await Promise.all([
    id ? privateData<Machine>("operations", "machines/" + id, { scope: "management" }, true).then(result => result.data) : undefined,
    user.role === "ADMIN" ? privateData<Category[]>("categories:manage", "categories", { limit: "100", scope: "management" }) : publicData<Category[]>("categories", "limit=100")
  ])
  const choices = categories.filter(row => row.active || row._id === machine?.categoryId)
  if (machine && !choices.some(row => row._id === machine.categoryId)) choices.push({ _id: machine.categoryId, name: machine.categoryId, active: false, description: "", createdAt: "", updatedAt: "" })
  return <><h1>{id ? "Editar maquinaria" : "Registrar maquinaria"}</h1><MachineForm machine={machine} categories={choices} /></>
}
export async function Maintenances({ query }: { query: Query }) {
  const [result, fleet] = await Promise.all([
    privateData<Maintenance[]>("maintenance:manage", "maintenances", { ...query, limit: "12" }),
    privateData<Machine[]>("operations", "machines", { scope: "management", limit: "100" })
  ])
  const machines = fleet.data.map(row => [row._id, row.code + " · " + row.name] as [string, string])
  const fields: Field[] = [
    { name: "machineId", label: "Equipo", type: "select", choices: machines },
    { name: "type", label: "Tipo", type: "select", choices: choices(["PREVENTIVE", "CORRECTIVE"]) },
    { name: "startDate", label: "Inicio", type: "date" }, { name: "endDate", label: "Fin", type: "date" },
    { name: "cost", label: "Costo (S/)", type: "number", min: 0, step: ".01" },
    { name: "status", label: "Estado", type: "select", choices: choices(maintenance) },
    { name: "description", label: "Descripción", type: "textarea", wide: true }
  ]
  const path = "/gestion/mantenimientos"
  return <div className="stack"><h1>Mantenimientos</h1>
    <details className="panel"><summary className="cursor-pointer font-bold">Registrar mantenimiento</summary>
      <div className="mt-4"><EditForm path="maintenances" method="POST" fields={fields} values={{ status: "SCHEDULED" }} label="Registrar mantenimiento" mode="range" /></div></details>
    <Filters path={path} query={query} fields={[{ name: "machineId", label: "Equipo", choices: machines }, { name: "status", label: "Estado", choices: choices(maintenance) }]} />
    <Table headers={["Equipo", "Tipo", "Periodo", "Costo", "Estado", "Edición"]} rows={result.data.map(row => [
      machines.find(([id]) => id === row.machineId)?.[1] || row.machineId, <Status value={row.type} key="type" />,
      dateLabel(row.startDate) + " – " + dateLabel(row.endDate), money(row.cost), <Status key="status" value={row.status} />,
      <details key="edit"><summary className="cursor-pointer">Editar mantenimiento</summary><div className="mt-3 min-w-64">
        <EditForm path={"maintenances/" + row._id} fields={fields} values={{ ...row, startDate: row.startDate.slice(0, 10), endDate: row.endDate.slice(0, 10) }} mode="range" />
      </div></details>
    ])} /><Pages paging={result.pagination} path={path} query={query} />
  </div>
}
