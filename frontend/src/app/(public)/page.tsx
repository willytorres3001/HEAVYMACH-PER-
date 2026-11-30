import Link from "next/link"
import { ArrowRight, CalendarCheck, ClipboardList, Truck, ArrowUpRight } from "lucide-react"
import { publicData } from "@/services/server"
import type { Category, Machine } from "@/types/domain"
import { MachineCard } from "@/components/machine-card"
import { Photo } from "@/components/photos"
import { Notice } from "@/components/shared"

export default async function Page() {
  const [machines, categories] = await Promise.allSettled([
    publicData<Machine[]>("machines", "limit=16"), publicData<Category[]>("categories", "limit=6")
  ])
  const active = machines.status === "fulfilled" ? machines.value.data.filter(item => item.active) : []
  const featured = [...new Map(active.map(item => [item.categoryId, item])).values()].slice(0, 3)
  return <>
    <section className="hero">
      <div className="hero-photo"><Photo src="/images/excavadora.jpg" alt="Excavadora Caterpillar 320C en una obra" sizes="(max-width: 660px) 100vw, 70vw" priority /></div>
      <div className="wrap hero-inner"><div className="eyebrow">Construcción y minería</div>
        <h1>Maquinaria pesada para grandes obras</h1>
        <p>Compara equipos, consulta disponibilidad por fechas y solicita una cotización para tu proyecto.</p>
        <div className="actions"><Link href="/maquinaria" className="button">Explorar maquinaria <ArrowRight size={18} aria-hidden="true" /></Link><Link href="/servicios" className="button outline">Ver servicios</Link></div>
      </div>
    </section>
    <div className="benefits"><div className="wrap">
      <div className="benefit"><CalendarCheck size={21} aria-hidden="true" /> Disponibilidad por fechas</div>
      <div className="benefit"><ClipboardList size={21} aria-hidden="true" /> Tarifas diarias referenciales</div>
      <div className="benefit"><Truck size={21} aria-hidden="true" /> Operador y transporte a cotizar</div>
    </div></div>
    <section className="wrap section">
      <div className="section-heading"><div><h2>Encuentra tu tipo de equipo</h2><p className="muted">Explora el catálogo por categoría.</p></div><Link href="/maquinaria">Ver catálogo completo <span aria-hidden="true">↗</span></Link></div>
      {categories.status === "rejected" ? <Notice error>Las categorías no están disponibles en este momento.</Notice> : !categories.value.data.length ? <Notice>Aún no hay categorías publicadas.</Notice> : <div className="cards">{categories.value.data.map(item => <Link className="category-link" href={{ pathname: "/maquinaria", query: { categoryId: item._id } }} key={item._id}><Photo src={item.image} alt="" sizes="(max-width: 660px) 100vw, 33vw" /><strong>{item.name}</strong><ArrowUpRight aria-hidden="true" /></Link>)}</div>}
    </section>
    <section className="section white"><div className="wrap">
      <div className="section-heading"><div><h2>Equipos destacados</h2><p className="muted">Consulta la ficha técnica y la tarifa de cada equipo.</p></div></div>
      {machines.status === "rejected" ? <Notice error>Por el momento no se pudo consultar la maquinaria.</Notice> : !featured.length ? <Notice>Aún no hay equipos publicados.</Notice> : <div className="cards">{featured.map(item => <MachineCard item={item} key={item._id} />)}</div>}
    </div></section>
    <section className="wrap section"><h2>Cómo alquilar un equipo</h2><ol className="process">
      <li><h3>Elige la maquinaria</h3><p>Revisa la ficha técnica y consulta las fechas de tu obra.</p></li>
      <li><h3>Solicita tu cotización</h3><p>Indica ubicación, jornada y servicios adicionales.</p></li>
      <li><h3>Confirma tu alquiler</h3><p>Revisa la propuesta y consulta la confirmación de tu reserva en el panel.</p></li>
    </ol></section>
    <section className="callout"><div className="wrap"><div><h2>¿Tienes dudas sobre tu alquiler?</h2><p>Consulta el proceso y los requisitos antes de solicitar un equipo.</p></div><Link className="button" href="/contacto">Información de contacto</Link></div></section>
  </>
}
