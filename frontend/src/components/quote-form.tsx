"use client"
import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { days, money, today, validRange } from "@/lib/format"
import { quotePath, quoteRequestSchema } from "@/lib/quote-request"
import { useClientReady } from "@/hooks/use-client-ready"
import { ServiceError } from "@/lib/errors"
import type { Machine } from "@/types/domain"
import { Failure, Fields, inputs, useMutation, type Field } from "./mutation"
import { Notice } from "./shared"

export function QuoteForm({ machine, initialDates, demo }: {
  machine: Pick<Machine, "_id" | "dailyRate">
  initialDates: { startDate: string; endDate: string }
  demo: boolean
}) {
  const ready = useClientReady()
  const current = today()
  const [period, setPeriod] = useState(initialDates)
  const [submitted, setSubmitted] = useState<{ reference?: string }>()
  const router = useRouter()
  const ref = useRef<HTMLFormElement>(null)
  const confirmation = useRef<HTMLHeadingElement>(null)
  const { busy, issue, setIssue, mutate } = useMutation()
  const fields: Field[] = [
    { name: "startDate", label: "Inicio", type: "date", min: current },
    { name: "endDate", label: "Devolución", type: "date", min: period.startDate || current },
    { name: "projectLocation", label: "Ubicación del proyecto", placeholder: "Ej. Lurín, Lima…" },
    { name: "workType", label: "Tipo de trabajo", placeholder: "Ej. Movimiento de tierras…" },
    { name: "dailyHours", label: "Horas diarias", type: "number", max: 24, step: "any" },
    { name: "includeOperator", label: "Incluir operador", type: "checkbox" },
    { name: "includeTransport", label: "Incluir transporte", type: "checkbox" },
    { name: "observations", label: "Observaciones", type: "textarea", required: false, wide: true }
  ]
  const count = validRange(period.startDate, period.endDate) && period.startDate >= current
    ? days(period.startDate, period.endDate) : 0
  useEffect(() => {
    if (submitted) confirmation.current?.focus()
    const field = ref.current?.elements.namedItem(Object.keys(issue?.fields || {})[0] ?? "")
    if (field instanceof HTMLElement) field.focus()
  }, [submitted, issue])

  if (submitted) return <section className="panel stack">
    <h2 ref={confirmation} tabIndex={-1}>Solicitud de cotización enviada</h2>
    <div role="status">
      {submitted.reference ? <p>Referencia <strong>{submitted.reference}</strong></p> : <p>El servicio no devolvió una referencia.</p>}
      <p>Tu solicitud queda pendiente de revisión comercial. La reserva requiere un proceso posterior.</p>
    </div>
    <Link className="button" href="/cliente/cotizaciones">Ver mis cotizaciones</Link>
  </section>

  return <form className="stack" method="post" noValidate ref={ref} onChange={event => {
    if (!["startDate", "endDate"].includes(event.target.name)) return
    const data = new FormData(event.currentTarget)
    setPeriod({ startDate: String(data.get("startDate")), endDate: String(data.get("endDate")) })
    if (issue?.status === 409 || issue?.fields?.startDate || issue?.fields?.endDate) setIssue(undefined)
  }} onSubmit={event => {
    event.preventDefault()
    if (!ready || busy) return
    const body = inputs(event.currentTarget, fields)
    if (!body.observations) delete body.observations
    const parsed = quoteRequestSchema(demo).safeParse({ ...body, machineId: machine._id })
    if (!parsed.success) {
      setIssue(new ServiceError(422, "Revisa los datos de la solicitud.", parsed.error.flatten().fieldErrors))
      return
    }
    void mutate<{ _id?: string; code?: string }>("quotes", "POST", parsed.data, data => {
      const id = typeof data?._id === "string" && data._id ? data._id : undefined
      if (demo && id) {
        router.replace("/cliente/cotizaciones/" + encodeURIComponent(id))
        return
      }
      setSubmitted({ reference: typeof data?.code === "string" && data.code ? data.code : id })
    }, false)
  }}>
    <Fields fields={fields} values={{ ...initialDates, dailyHours: 8 }} errors={issue?.fields} />
    <section className="panel" aria-live="polite"><h2>Resumen referencial</h2>
      <p>{count ? count + (count === 1 ? " día" : " días") + " × " + money(machine.dailyRate) : "Selecciona las fechas para calcular los días."}</p>
      {count > 0 && <strong className="text-xl">{money(count * machine.dailyRate)}</strong>}
      <p className="muted mb-0">El cálculo cubre la maquinaria. La propuesta indicará el precio definitivo y los servicios adicionales solicitados.</p>
    </section>
    {issue?.status === 409 ? <Notice error>{issue.message} Revisa las fechas antes de volver a enviar.</Notice> :
      issue?.status === 401 ? <Notice error>{issue.message} <Link className="underline" href={{ pathname: "/login", query: { callbackUrl: quotePath(machine._id, period) } }}>Volver a iniciar sesión</Link></Notice> :
        <Failure issue={issue} />}
    <div className="actions"><button className="button" type="submit" aria-busy={busy} disabled={!ready || busy}>{busy ? "Enviando…" : "Enviar solicitud"}</button><Link className="button secondary" href={"/maquinaria/" + machine._id}>Volver a la ficha</Link></div>
  </form>
}
