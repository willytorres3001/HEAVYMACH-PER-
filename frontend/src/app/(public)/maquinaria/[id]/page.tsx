import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { demo, publicData } from "@/services/server"
import { getPublicMachine } from "@/services/machine-detail"
import { ServiceError } from "@/lib/errors"
import type { Category, Machine } from "@/types/domain"
import { money } from "@/lib/format"
import { Gallery } from "@/components/photos"
import { Availability } from "@/components/availability"
import { MachineCard } from "@/components/machine-card"
import { Pairs, Status, Notice } from "@/components/shared"

type Props = { params: Promise<{ id: string }> }

async function loadMachine(id: string) {
  try {
    if (!demo) return await getPublicMachine(id)
    if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) notFound()
    const { data } = await publicData<Machine>("machines/" + id)
    if (!data.active) notFound()
    return data
  } catch (error) {
    if (error instanceof ServiceError && error.status === 404) notFound()
    throw error
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params
  try {
    const item = await loadMachine(id)
    return { title: item.name, description: item.description, alternates: { canonical: "/maquinaria/" + id }, openGraph: { title: item.name, description: item.description } }
  } catch { return { title: "Ficha de maquinaria" } }
}

const number = new Intl.NumberFormat("es-PE")
function measurement(value?: number | null, unit?: string) {
  return value == null ? null : number.format(value) + (unit ? " " + unit : "")
}

export default async function Page({ params }: Props) {
  const { id } = await params
  let item: Awaited<ReturnType<typeof loadMachine>>
  try {
    item = await loadMachine(id)
  } catch (error) {
    if (!(error instanceof ServiceError)) throw error
    return <div className="wrap section">
      <h1>Ficha de maquinaria</h1>
      <Notice error>No se pudo consultar la ficha. Intenta nuevamente.</Notice>
      <Link className="button secondary mt-4" href="/maquinaria">Volver al catálogo</Link>
    </div>
  }

  const [related, categories] = demo ? await Promise.all([
    publicData<Machine[]>("machines", new URLSearchParams({ categoryId: item.categoryId, limit: "4" }).toString()).then(value => value.data.filter(row => row.active && row._id !== id).slice(0, 3)).catch(() => []),
    publicData<Category[]>("categories", "limit=100").then(value => value.data).catch(() => [])
  ]) : [[], []]
  const category = "category" in item ? item.category?.name : categories.find(row => row._id === item.categoryId)?.name
  const technical: Parameters<typeof Pairs>[0]["items"] = [
    ["Código", item.code], ["Marca", item.brand], ["Modelo", item.model], ["Categoría", category],
    ["Año", item.year], ["Potencia", measurement(item.powerHP, "HP")],
    ["Peso operativo", measurement(item.operatingWeight, demo ? "t" : undefined)], ["Ubicación", item.location],
  ]
  if ("serialNumber" in item) technical.push(["Número de serie", item.serialNumber], ["Horómetro", measurement(item.hourMeter, "h")])

  return <div className="wrap section">
    <nav className="breadcrumbs" aria-label="Ruta de navegación"><Link href="/">Inicio</Link> / <Link href="/maquinaria">Maquinaria</Link>{category && <> / <span>{category}</span></>}</nav>
    <h1>{item.name}</h1>
    <div className="columns">
      <div className="stack"><Gallery images={item.images || []} name={item.name} /><section className="panel"><h2>Ficha técnica</h2>
        <Pairs items={technical} />
        <p className="mt-4">{item.description}</p>
      </section></div>
      <aside className="panel stack"><Status value={item.operationalStatus} /><div><strong className="text-2xl">{money(item.dailyRate)}</strong> <span className="muted">/ día referencial</span></div>
        <h2 className="text-3xl">Fechas de alquiler</h2><Availability id={item._id} disabled={!demo} />
        {demo ? <Link className="button" href={{ pathname: "/cliente/cotizaciones/nueva", query: { machineId: item._id } }}>Solicitar cotización</Link> :
          <>
            <button className="button" type="button" disabled aria-describedby="rental-pending">Solicitar cotización</button>
            <p className="muted mb-0 text-sm" id="rental-pending">La disponibilidad por fechas y la cotización aún no están habilitadas en el catálogo conectado.</p>
          </>}
      </aside>
    </div>
    {related.length > 0 && <section className="section"><h2>Equipos relacionados</h2><div className="cards">{related.map(row => <MachineCard item={row} key={row._id} />)}</div></section>}
  </div>
}
