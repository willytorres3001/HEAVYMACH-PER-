import Link from "next/link"
import { MapPin, ArrowUpRight } from "lucide-react"
import type { Machine } from "@/types/domain"
import { money } from "@/lib/format"
import { Status } from "./shared"
import { Photo } from "./photos"
type MachineCardData = Pick<Machine, "_id" | "name" | "code" | "images" | "operationalStatus" | "location" | "brand" | "dailyRate">

export function MachineCard({ item }: { item: MachineCardData }) {
  const href = "/maquinaria/" + item._id
  const image = <Photo src={item.images?.[0]} alt={item.name} sizes="(max-width: 660px) 100vw, (max-width: 930px) 50vw, 33vw" />
  return <article className="machine-card">
    <Link className="photo" href={href} aria-label={"Ver ficha de " + item.name}>{image}</Link>
    <section><Status value={item.operationalStatus} /><h3><Link href={href}>{item.name}</Link></h3>
      <p className="muted flex items-center gap-1"><MapPin size={15} aria-hidden="true" />{item.location || item.brand}</p>
      <div className="price"><span><strong>{money(item.dailyRate)}</strong> <small>/ día</small></span><Link href={href} aria-label={"Consultar " + item.code}><ArrowUpRight size={19} aria-hidden="true" /></Link></div>
    </section>
  </article>
}
