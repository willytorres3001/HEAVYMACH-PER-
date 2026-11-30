import Link from "next/link"
import { Notice } from "@/components/shared"

export default function NotFound() {
  return <div className="stack">
    <h1>Cotización</h1>
    <Notice error>No se encontró la cotización o no tienes acceso a ella.</Notice>
    <Link href="/cliente/cotizaciones">Volver al listado</Link>
  </div>
}
