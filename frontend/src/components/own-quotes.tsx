import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ServiceError } from "@/lib/errors"
import { dateLabel, labels, money } from "@/lib/format"
import { getOwnQuote, listOwnQuotes, quoteListQuery, quoteSortFields, quoteStatuses } from "@/services/own-quotes"
import type { Query } from "@/types/domain"
import { Filters } from "./filters"
import { Notice, Pages, Pairs, Status, Table } from "./shared"

const listPath = "/cliente/cotizaciones"
const formatAmount = (value?: number | null) => value == null ? undefined : money(value)
const requested = (value?: boolean | null) => value == null ? undefined : value ? "Solicitado" : "No solicitado"
const dateIfPresent = (value?: string | null) => value ? dateLabel(value) : undefined

export async function OwnQuotes({ input }: { input: Query }) {
  const query = quoteListQuery(input)
  const result = await listOwnQuotes(query).catch((error: unknown) => {
    if (!(error instanceof ServiceError)) throw error
    return error
  })

  if (!(result instanceof ServiceError) && result.pagination.page > Math.max(1, result.pagination.totalPages)) {
    const params = new URLSearchParams()
    for (const [name, value] of Object.entries(query)) if (value) params.set(name, value)
    params.set("page", String(Math.max(1, result.pagination.totalPages)))
    redirect(listPath + "?" + params)
  }

  const limits = [...new Set([10, 25, 50, 100, Number(query.limit || 10)])].sort((a, b) => a - b)
  return <>
    <div className="section-heading"><h1>Mis cotizaciones</h1><Link href="/maquinaria" className="button">Elegir equipo para cotizar</Link></div>
    <Filters path={listPath} query={query} emptyLabels={{ sortBy: "Fecha de solicitud", sortOrder: "Descendente", limit: "10 (predeterminado)" }} fields={[
      { name: "search", label: "Código, ubicación o trabajo" },
      { name: "status", label: "Estado", choices: quoteStatuses.map(status => [status, labels[status]]) },
      { name: "machineId", label: "ID del equipo", type: "text" },
      { name: "sortBy", label: "Ordenar por", choices: Object.entries(quoteSortFields) },
      { name: "sortOrder", label: "Sentido del orden", choices: [["asc", "Ascendente"], ["desc", "Descendente"]] },
      { name: "limit", label: "Por página", choices: limits.map(limit => [String(limit), String(limit)]) },
    ]} />
    {result instanceof ServiceError ? <Notice error>{result.status === 422 ? result.message : "No se pudieron cargar tus cotizaciones. Intenta nuevamente."}</Notice> : <>
      {result.data.length > 0 && <p className="muted" role="status">{result.pagination.total === 1 ? "1 cotización" : result.pagination.total + " cotizaciones"}</p>}
      <Table headers={["Código", "Equipo", "Periodo", "Importe referencial", "Importe definitivo", "Estado"]} rows={result.data.map(quote => [
        <Link href={listPath + "/" + quote._id} key={quote._id}>{quote.code}</Link>,
        quote.machine?.name ?? quote.machineId ?? "Sin dato",
        dateLabel(quote.startDate) + " – " + dateLabel(quote.endDate),
        formatAmount(quote.estimatedTotal) ?? "Sin dato",
        formatAmount(quote.finalTotal) ?? "Sin dato",
        <Status key="status" value={quote.status} />,
      ])} />
      <Pages paging={result.pagination} path={listPath} query={query} />
    </>}
  </>
}

export async function OwnQuoteDetail({ id }: { id: string }) {
  const quote = await getOwnQuote(id).catch((error: unknown) => {
    if (!(error instanceof ServiceError)) throw error
    return error
  })

  if (quote instanceof ServiceError && quote.status === 404) notFound()
  if (quote instanceof ServiceError) return <div className="stack">
    <h1>Cotización</h1>
    <Notice error>No se pudo cargar la cotización. Intenta nuevamente.</Notice>
    <Link href={listPath}>Volver al listado</Link>
  </div>

  const hasProposal = quote.finalTotal != null || Boolean(quote.validUntil || quote.respondedAt)
  return <div className="stack">
    <div className="breadcrumbs"><Link href={listPath}>Volver al listado</Link></div>
    <div className="section-heading"><h1>Cotización {quote.code}</h1><Status value={quote.status} /></div>
    <section className="panel"><h2>{quote.machine?.name ?? "Equipo de la solicitud"}</h2>
      <Pairs items={[
        ["Código del equipo", quote.machine?.code], ["Marca", quote.machine?.brand], ["Modelo", quote.machine?.model],
        ["Inicio", dateLabel(quote.startDate)], ["Devolución", dateLabel(quote.endDate)], ["Días de alquiler", quote.rentalDays],
        ["Registrada", dateIfPresent(quote.createdAt)], ["Ubicación del proyecto", quote.projectLocation],
        ["Trabajo", quote.workType], ["Horas diarias", quote.dailyHours], ["Operador", requested(quote.includeOperator)],
        ["Transporte", requested(quote.includeTransport)], ["Observaciones de la solicitud", quote.observations || undefined],
        ["Importe referencial", formatAmount(quote.estimatedTotal)],
      ]} />
      {quote.machineId && <p className="mt-4 mb-0"><Link href={{ pathname: listPath, query: { machineId: quote.machineId } }}>Ver cotizaciones de este equipo</Link></p>}
    </section>
    <section className="panel"><h2>Propuesta comercial</h2>
      {hasProposal ? <Pairs items={[
        ["Importe definitivo", formatAmount(quote.finalTotal)],
        ["Tarifa diaria de operador", formatAmount(quote.operatorRate)],
        ["Costo de transporte", formatAmount(quote.transportCost)],
        ["Fecha de respuesta", dateIfPresent(quote.respondedAt)], ["Válida hasta", dateIfPresent(quote.validUntil)],
      ]} /> : <p className="mb-0">El servicio aún no ha devuelto una propuesta comercial para esta solicitud.</p>}
    </section>
  </div>
}
