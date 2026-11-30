"use client"
import { useState, useRef } from "react"
import { useClientReady } from "@/hooks/use-client-ready"
import { api } from "@/services/client"
import { today, validRange } from "@/lib/format"
import { Notice } from "./shared"
export function Availability({ id, disabled = false }: { id: string; disabled?: boolean }) {
  const ready = useClientReady()
  const pending = useRef(false)
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ message: string; error?: boolean }>()
  return <form className="stack" method="post" onChange={() => setResult(undefined)} onSubmit={async event => {
    event.preventDefault()
    if (disabled || pending.current) return
    const form = new FormData(event.currentTarget)
    const startDate = String(form.get("startDate")), endDate = String(form.get("endDate"))
    if (!validRange(startDate, endDate) || startDate < today()) {
      setResult({ message: "Elige un inicio desde hoy y una devolución posterior.", error: true })
      return
    }
    pending.current = true
    setLoading(true)
    try {
      const { data } = await api<{ available: boolean }>("machines/" + id + "/availability?" + new URLSearchParams({ startDate, endDate }))
      if (typeof data?.available !== "boolean") throw new Error("La respuesta de disponibilidad no tiene el formato esperado.")
      setResult({ message: data.available ? "Disponible en las fechas consultadas. La disponibilidad se confirma al reservar." : "El equipo no está disponible en esas fechas." })
    } catch (cause) {
      setResult({ message: (cause as Error).message, error: true })
    } finally { pending.current = false; setLoading(false) }
  }}>
    <div className="form-grid">
      <label className="field">Inicio<input name="startDate" type="date" min={today()} required disabled={disabled || loading} /></label>
      <label className="field">Devolución<input name="endDate" type="date" min={today()} required disabled={disabled || loading} /></label>
    </div>
    <button className="button secondary" disabled={disabled || !ready || loading}>{loading ? "Consultando…" : "Consultar disponibilidad"}</button>
    {result && <Notice error={result.error}>{result.message}</Notice>}
  </form>
}
