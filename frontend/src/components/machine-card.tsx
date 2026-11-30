import Link from "next/link"
import { MapPin, ArrowUpRight } from "lucide-react"
import type { Machine } from "@/types/domain"
import { money } from "@/lib/format"
import { Status } from "./shared"
import { Photo } from "./photos"
export function MachineCard({ item }: { item: Machine }) {
  return <article className="machine-card">
    <Link className="photo" href={"/maquinaria/" + item._id} aria-label={"Ver ficha de " + item.name}><Photo src={item.images?.[0]} alt={item.name} sizes="(max-width: 660px) 100vw, (max-width: 930px) 50vw, 33vw" /></Link>
    <section><Status value={item.operationalStatus} /><h3><Link href={"/maquinaria/" + item._id}>{item.name}</Link></h3>
      <p className="muted flex items-center gap-1"><MapPin size={15} aria-hidden="true" />{item.location || item.brand}</p>
      <div className="price"><span><strong>{money(item.dailyRate)}</strong> <small>/ día</small></span><Link href={"/maquinaria/" + item._id} aria-label={"Consultar " + item.code}><ArrowUpRight size={19} aria-hidden="true" /></Link></div>
    </section>
  </article>
}
