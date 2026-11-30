"use client"
import { useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { days, money, today, validRange } from "@/lib/format"
import { useClientReady } from "@/hooks/use-client-ready"
import { ServiceError } from "@/lib/errors"
import type { Machine, Quote } from "@/types/domain"
import { Failure, Fields, inputs, useMutation, type Field } from "./mutation"

export function QuoteForm({ machine }: { machine: Machine }) {
  const ready = useClientReady()
  const current = today()
  const [period, setPeriod] = useState({ start: "", end: "" })
  const router = useRouter()
  const ref = useRef<HTMLFormElement>(null)
  const { busy, issue, setIssue, mutate } = useMutation()
  const fields: Field[] = [
    { name: "startDate", label: "Inicio", type: "date", min: current },
    { name: "endDate", label: "Devolución", type: "date", min: period.start || current },
    { name: "projectLocation", label: "Ubicación del proyecto", placeholder: "Ej. Lurín, Lima…" },
    { name: "workType", label: "Tipo de trabajo", placeholder: "Ej. Movimiento de tierras…" },
    { name: "dailyHours", label: "Horas diarias", type: "number", min: 1, max: 24, step: ".5" },
    { name: "includeOperator", label: "Incluir operador", type: "checkbox" },
    { name: "includeTransport", label: "Incluir transporte", type: "checkbox" },
    { name: "observations", label: "Observaciones", type: "textarea", required: false, wide: true }
  ]
  const count = validRange(period.start, period.end) ? days(period.start, period.end) : 0
  return <form className="stack" method="post" ref={ref} onChange={event => {
    if (!["startDate", "endDate"].includes(event.target.name)) return
    const data = new FormData(event.currentTarget)
    setPeriod({ start: String(data.get("startDate")), end: String(data.get("endDate")) })
  }} onSubmit={event => {
    event.preventDefault()
    const body = inputs(event.currentTarget, fields)
    const start = String(body.startDate), end = String(body.endDate)
    if (!validRange(start, end) || start < current) {
      setIssue(new ServiceError(422, "Elige un inicio desde hoy y una devolución posterior.", { endDate: ["Revisa las fechas de alquiler."] }))
      ref.current?.querySelector<HTMLInputElement>('[name="endDate"]')?.focus()
      return
    }
    void mutate<Quote>("quotes", "POST", { ...body, machineId: machine._id }, data => router.push(data?._id ? "/cliente/cotizaciones/" + data._id : "/cliente/cotizaciones"))
  }}>
    <Fields fields={fields} values={{ dailyHours: 8 }} errors={issue?.fields} />
    <section className="panel" aria-live="polite"><h2>Resumen referencial</h2>
      <p>{count ? count + (count === 1 ? " día" : " días") + " × " + money(machine.dailyRate) : "Selecciona las fechas para calcular los días."}</p>
      {count > 0 && <strong className="text-xl">{money(count * machine.dailyRate)}</strong>}
      <p className="muted mb-0">El cálculo cubre la maquinaria. La propuesta indicará el precio definitivo y los servicios adicionales solicitados.</p>
    </section>
    <Failure issue={issue} /><div className="actions"><button className="button" disabled={!ready || busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button><Link className="button secondary" href={"/maquinaria/" + machine._id}>Volver a la ficha</Link></div>
  </form>
}
