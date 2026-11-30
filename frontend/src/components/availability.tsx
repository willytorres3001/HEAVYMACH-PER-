"use client"
import Link from "next/link"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { useClientReady } from "@/hooks/use-client-ready"
import { today, validDate, validRange } from "@/lib/format"
import { getMachineAvailability } from "@/services/availability"
import { quotePath } from "@/lib/quote-request"
import { Notice } from "./shared"

const reasons: Partial<Record<string, string>> = {
  RESERVATION_CONFLICT: "Hay una reserva que coincide con el intervalo solicitado.",
  RENTAL_IN_PROGRESS: "El equipo está en alquiler.",
  OVERDUE_RENTAL: "El equipo está en alquiler y su devolución está vencida.",
  MAINTENANCE_CONFLICT: "Hay un mantenimiento programado en el intervalo solicitado.",
  MAINTENANCE_IN_PROGRESS: "El equipo está en mantenimiento.",
  OVERDUE_MAINTENANCE: "El mantenimiento del equipo está fuera de plazo.",
  MACHINE_NOT_OPERATIONAL: "El equipo no está operativo.",
  CATEGORY_NOT_AVAILABLE: "La categoría del equipo no está disponible.",
}

export function Availability({ id }: { id: string }) {
  const ready = useClientReady()
  const pending = useRef<AbortController | null>(null)
  const [dates, setDates] = useState({ startDate: "", endDate: "" })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<{ message: string; error?: boolean }>()
  const { startDate, endDate } = dates
  const minimum = today()
  const invalidStart = Boolean(startDate && (!validDate(startDate) || startDate < minimum))
  const pastEnd = Boolean(endDate && endDate < minimum)
  const invalidEnd = pastEnd || Boolean(startDate && endDate && !validRange(startDate, endDate))
  const validation = invalidStart || pastEnd ? "Elige fechas desde hoy." :
    invalidEnd ? "Elige un inicio desde hoy y una devolución posterior." : undefined
  const canSubmit = Boolean(startDate && endDate && !validation)

  useEffect(() => () => {
    pending.current?.abort()
    pending.current = null
  }, [])

  function edit(field: keyof typeof dates, value: string) {
    pending.current?.abort()
    pending.current = null
    setDates(previous => ({ ...previous, [field]: value }))
    setLoading(false)
    setResult(undefined)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit || startDate < today() || pending.current) return

    const request = new AbortController()
    pending.current = request
    setLoading(true)
    setResult(undefined)
    try {
      const { available, reason } = await getMachineAvailability(id, startDate, endDate, request.signal)
      if (pending.current !== request) return
      const explanation = reason && Object.hasOwn(reasons, reason) ? reasons[reason] : undefined
      setResult({ message: available ? "Disponible en las fechas consultadas. La disponibilidad se confirma al reservar." :
        "El equipo no está disponible en esas fechas." + (explanation ? " " + explanation : "") })
    } catch (cause) {
      if (pending.current !== request) return
      setResult({ message: cause instanceof Error ? cause.message : "No se pudo consultar la disponibilidad.", error: true })
    } finally {
      if (pending.current === request) {
        pending.current = null
        setLoading(false)
      }
    }
  }

  return <form className="stack" method="post" onSubmit={submit}>
    <div className="form-grid">
      <label className="field">Inicio<input name="startDate" type="date" min={minimum} required value={startDate}
        aria-invalid={invalidStart} aria-describedby={validation ? "availability-dates" : undefined}
        onChange={event => edit("startDate", event.target.value)} /></label>
      <label className="field">Devolución<input name="endDate" type="date" min={!invalidStart && startDate ? startDate : minimum} required value={endDate}
        aria-invalid={invalidEnd} aria-describedby={validation ? "availability-dates" : undefined}
        onChange={event => edit("endDate", event.target.value)} /></label>
    </div>
    {validation && <p id="availability-dates" className="field-error mb-0" role="alert">{validation}</p>}
    <button className="button secondary" aria-busy={loading} disabled={!ready || !canSubmit || loading}>
      {loading ? "Consultando…" : "Consultar disponibilidad"}
    </button>
    {result && <Notice error={result.error}>{result.message}</Notice>}
    <Link className="button" href={quotePath(id, dates)}>Solicitar cotización</Link>
  </form>
}
