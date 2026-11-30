import Link from "next/link"
export default function NotFound() {
  return <main id="contenido" className="wrap section"><h1>Página no encontrada</h1><p>Verifica la dirección o vuelve al catálogo.</p><Link className="button" href="/maquinaria">Volver al catálogo</Link></main>
}
