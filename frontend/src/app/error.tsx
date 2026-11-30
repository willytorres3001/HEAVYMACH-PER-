"use client"
import { Notice } from "@/components/shared"
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <main id="contenido" className="wrap section stack"><h1>No se pudo cargar la página</h1><Notice error>Intenta nuevamente en unos momentos.</Notice><button className="button" onClick={reset}>Reintentar</button></main>
}
