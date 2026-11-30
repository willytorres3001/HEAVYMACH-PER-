import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { publicData } from "@/services/server"
import { ServiceError } from "@/lib/errors"
import type { Category, Machine } from "@/types/domain"
import { money } from "@/lib/format"
import { Gallery } from "@/components/photos"
import { Availability } from "@/components/availability"
import { MachineCard } from "@/components/machine-card"
import { Pairs, Status, Notice } from "@/components/shared"

type Props = { params: Promise<{ id: string }> }
async function machine(id: string) {
  if (!/^[A-Za-z0-9_-]{1,100}$/.test(id)) notFound()
  try {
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
    const item = await machine(id)
    return { title: item.name, description: item.description, alternates: { canonical: "/maquinaria/" + id }, openGraph: { title: item.name, description: item.description } }
  } catch { return { title: "Ficha de maquinaria" } }
}
export default async function Page({ params }: Props) {
  const { id } = await params
  let item: Machine
  try { item = await machine(id) } catch (error) {
    if (!(error instanceof ServiceError)) throw error
    return <div className="wrap section"><h1>Ficha de maquinaria</h1><Notice error>{error.message}</Notice></div>
  }
  const [related, categories] = await Promise.all([
    publicData<Machine[]>("machines", new URLSearchParams({ categoryId: item.categoryId, limit: "4" }).toString()).then(value => value.data.filter(row => row.active && row._id !== id).slice(0, 3)).catch(() => []),
    publicData<Category[]>("categories", "limit=100").then(value => value.data).catch(() => [])
  ])
  const category = categories.find(row => row._id === item.categoryId)?.name
  return <div className="wrap section">
    <nav className="breadcrumbs" aria-label="Ruta de navegación"><Link href="/">Inicio</Link> / <Link href="/maquinaria">Maquinaria</Link>{category && <> / <span>{category}</span></>}</nav>
    <h1>{item.name}</h1>
    <div className="columns">
      <div className="stack"><Gallery images={item.images || []} name={item.name} /><section className="panel"><h2>Ficha técnica</h2>
        <Pairs items={[["Código", item.code], ["Marca", item.brand], ["Modelo", item.model], ["Categoría", category], ["Año", item.year], ["Número de serie", item.serialNumber],
          ["Potencia", item.powerHP === undefined ? null : item.powerHP + " HP"], ["Peso operativo", item.operatingWeight === undefined ? null : item.operatingWeight + " t"],
          ["Horómetro", item.hourMeter === undefined ? null : item.hourMeter + " h"], ["Ubicación", item.location]]} />
        <p className="mt-4">{item.description}</p>
      </section></div>
      <aside className="panel stack"><Status value={item.operationalStatus} /><div><strong className="text-2xl">{money(item.dailyRate)}</strong> <span className="muted">/ día referencial</span></div>
        <h2 className="text-3xl">Fechas de alquiler</h2><Availability id={id} />
        <Link className="button" href={{ pathname: "/cliente/cotizaciones/nueva", query: { machineId: id } }}>Solicitar cotización</Link>
      </aside>
    </div>
    {related.length > 0 && <section className="section"><h2>Equipos relacionados</h2><div className="cards">{related.map(row => <MachineCard item={row} key={row._id} />)}</div></section>}
  </div>
}
