import Link from "next/link"

export default function MachineNotFound() {
  return <div className="wrap section">
    <h1>Equipo no encontrado</h1>
    <p>El equipo no está publicado o la dirección ya no es válida.</p>
    <Link className="button" href="/maquinaria">Volver al catálogo</Link>
  </div>
}
