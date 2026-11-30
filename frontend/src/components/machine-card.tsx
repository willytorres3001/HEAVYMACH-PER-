import Link from "next/link"
import { MapPin, ArrowUpRight } from "lucide-react"
import type { Machine } from "@/types/domain"
import { money } from "@/lib/format"
import { Status } from "./shared"
import { Photo } from "./photos"
export type MachineCardData = Pick<Machine, "_id" | "name" | "code" | "images" | "operationalStatus" | "location" | "brand" | "dailyRate">

export function MachineCard({ item, linkToDetails = true }: { item: MachineCardData; linkToDetails?: boolean }) {
  const href = "/maquinaria/" + item._id
  const image = <Photo src={item.images?.[0]} alt={item.name} sizes="(max-width: 660px) 100vw, (max-width: 930px) 50vw, 33vw" />
  return <article className="machine-card">
    {linkToDetails ? <Link className="photo" href={href} aria-label={"Ver ficha de " + item.name}>{image}</Link> : <div className="photo">{image}</div>}
    <section><Status value={item.operationalStatus} /><h3>{linkToDetails ? <Link href={href}>{item.name}</Link> : item.name}</h3>
      <p className="muted flex items-center gap-1"><MapPin size={15} aria-hidden="true" />{item.location || item.brand}</p>
      <div className="price"><span><strong>{money(item.dailyRate)}</strong> <small>/ día</small></span>{linkToDetails && <Link href={href} aria-label={"Consultar " + item.code}><ArrowUpRight size={19} aria-hidden="true" /></Link>}</div>
    </section>
  </article>
}
