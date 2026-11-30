import { privateData } from "@/services/private"
import { requireUser } from "@/lib/auth"
import { ServiceError } from "@/lib/errors"
import type { AuditLog, Category, Query, Settings, User } from "@/types/domain"
import { Filters } from "./filters"
import { choices } from "./rentals"
import { Confirm, EditForm, type Field } from "./mutation"
import { Notice, Pages, Status, Table } from "./shared"

const profileFields: Field[] = [
  { name: "firstName", label: "Nombres", minLength: 2, autoComplete: "given-name" },
  { name: "lastName", label: "Apellidos", minLength: 2, autoComplete: "family-name" },
  { name: "email", label: "Correo electrónico", type: "email", autoComplete: "email" },
  { name: "phone", label: "Teléfono", type: "tel", autoComplete: "tel" }
]
export async function Profile({ client = false }: { client?: boolean }) {
  const { user } = await requireUser(client ? "client" : "profile")
  return <div className="stack"><h1>Mi perfil</h1><section className="panel"><h2>Datos de mi cuenta</h2>
    <EditForm path="users/me" fields={profileFields} values={{ ...user }} /></section>
    <section className="panel"><h2>Cambiar contraseña</h2>
      <EditForm path="users/me/password" fields={[
        { name: "currentPassword", label: "Contraseña actual", type: "password", autoComplete: "current-password" },
        { name: "newPassword", label: "Nueva contraseña", type: "password", minLength: 8, autoComplete: "new-password" },
        { name: "confirmPassword", label: "Confirmar nueva contraseña", type: "password", minLength: 8, autoComplete: "new-password" }
      ]} mode="password" label="Cambiar contraseña" />
    </section>
  </div>
}
export async function Users({ query }: { query: Query }) {
  const { user } = await requireUser("users:manage")
  const result = await privateData<User[]>("users:manage", "users", { ...query, limit: "12" })
  const selected = typeof query.id === "string" ? await privateData<User>("users:manage", "users/" + query.id, {}, true).then(({ data }) => data) : undefined
  const roles = choices(["ADMIN", "STAFF", "CLIENT"])
  const path = "/admin/usuarios"
  return <div className="stack"><h1>Usuarios</h1>
    <details className="panel"><summary className="cursor-pointer font-bold">Registrar empleado</summary><div className="mt-4">
      <EditForm path="users" method="POST" label="Registrar empleado" fields={[...profileFields, { name: "password", label: "Contraseña inicial", type: "password", minLength: 8, autoComplete: "new-password" }]} />
    </div></details>
    {selected && <section className="panel stack"><h2>{selected.firstName} {selected.lastName}</h2>
      <EditForm path={"users/" + selected._id} fields={profileFields} values={{ ...selected }} />
      <h3>Cambiar rol</h3><div className="actions">{roles.filter(([role]) => role !== selected.role).map(([role, label]) => <Confirm key={role} label={"Asignar rol " + label.toLowerCase()} path={"users/" + selected._id + "/role"} body={{ role }} />)}</div>
      {user._id !== selected._id && <Confirm label={selected.active ? "Bloquear cuenta" : "Activar cuenta"} path={"users/" + selected._id + "/status"} body={{ active: !selected.active }} danger={selected.active} />}
    </section>}
    <Filters path={path} query={query} fields={[{ name: "search", label: "Nombre o correo" }, { name: "role", label: "Rol", choices: roles }, { name: "active", label: "Estado", choices: [["true", "Activo"], ["false", "Bloqueado"]] }]} />
    <Table headers={["Nombre", "Correo", "Rol", "Estado", "Cuenta"]} rows={result.data.map(row => [
      row.firstName + " " + row.lastName, row.email, <Status value={row.role} key="role" />, row.active ? "Activa" : "Bloqueada",
      <a href={path + "?id=" + encodeURIComponent(row._id)} key="edit">Consultar y editar</a>
    ])} />
    <Pages paging={result.pagination} path={path} query={query} />
  </div>
}
export async function Categories({ query }: { query: Query }) {
  const result = await privateData<Category[]>("categories:manage", "categories", { ...query, scope: "management", limit: "12" })
  const fields: Field[] = [{ name: "name", label: "Nombre" }, { name: "description", label: "Descripción", type: "textarea", wide: true }]
  const path = "/admin/categorias"
  return <div className="stack"><h1>Categorías</h1>
    <details className="panel"><summary className="cursor-pointer font-bold">Crear categoría</summary><div className="mt-4"><EditForm path="categories" method="POST" label="Crear categoría" fields={fields} /></div></details>
    <Table headers={["Nombre", "Descripción", "Equipos asociados", "Estado", "Acciones"]} rows={result.data.map(row => [
      row.name, row.description, row.machineCount ?? "Sin dato", <Status value={row.active} key="status" />,
      <div className="stack" key="actions"><details><summary className="cursor-pointer">Editar categoría</summary><div className="mt-3 min-w-64"><EditForm path={"categories/" + row._id} method="PUT" fields={fields} values={{ ...row }} /></div></details>
        {row.active ? <Confirm path={"categories/" + row._id} method="DELETE" label="Desactivar categoría" danger /> :
          <Confirm path={"categories/" + row._id} method="PUT" label="Activar categoría" body={{ name: row.name, description: row.description, active: true }} />}</div>
    ])} /><Pages paging={result.pagination} path={path} query={query} />
  </div>
}
export async function Audit({ query }: { query: Query }) {
  const result = await privateData<AuditLog[]>("audit:read", "audit-logs", { ...query, limit: "12" })
  const path = "/admin/auditoria"
  const stamp = new Intl.DateTimeFormat("es-PE", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Lima" })
  const resources: Record<string, string> = { users: "Usuarios", machines: "Maquinaria", categories: "Categorías", quotes: "Cotizaciones", reservations: "Reservas", maintenances: "Mantenimientos", settings: "Configuración" }
  return <><h1>Auditoría</h1><Filters path={path} query={query} fields={[
    { name: "search", label: "Usuario o acción" }, { name: "resource", label: "Recurso", choices: Object.entries(resources) },
    { name: "startDate", label: "Desde", type: "date" }, { name: "endDate", label: "Hasta", type: "date" }
  ]} /><Table headers={["Usuario", "Acción", "Recurso", "Identificador", "Fecha y hora"]} rows={result.data.map(row => [
    row.userName || row.userId, row.action, resources[row.resource] || row.resource, row.resourceId, stamp.format(new Date(row.createdAt))
  ])} /><Pages paging={result.pagination} path={path} query={query} /></>
}
export async function CompanySettings() {
  let settings: Settings | undefined
  try { settings = (await privateData<Settings>("settings:manage", "settings")).data } catch (error) {
    if (!(error instanceof ServiceError) || ![404, 405, 501, 503].includes(error.status)) throw error
  }
  return <><h1>Configuración</h1>{!settings ? <Notice error>La integración de configuración no está disponible. Consulta el estado del servicio.</Notice> :
    <section className="panel"><h2>Datos de la empresa</h2><EditForm path="settings" values={{ ...settings }} fields={[
      { name: "companyName", label: "Nombre de la empresa" }, { name: "email", label: "Correo de contacto", type: "email", required: false },
      { name: "phone", label: "Teléfono", type: "tel", required: false }, { name: "address", label: "Dirección", required: false }
    ]} /></section>}
  </>
}
