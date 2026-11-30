import Link from "next/link"
import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { ServiceError } from "@/lib/errors"
import { getPublicMachine } from "@/services/machine-detail"
import { demo, publicData } from "@/services/server"
import type { Machine, Query } from "@/types/domain"
import { quoteDates } from "@/lib/quote-request"
import { money } from "@/lib/format"
import { QuoteForm } from "@/components/quote-form"
import { Notice } from "@/components/shared"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  await requireUser("quotes:create")
  const query = await searchParams
  const { machineId } = query
  if (typeof machineId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(machineId)) return <><h1>Nueva cotización</h1><Notice>Selecciona primero una máquina del catálogo.</Notice><Link className="button mt-4" href="/maquinaria">Explorar catálogo</Link></>
  let machine: Pick<Machine, "_id" | "name" | "code" | "dailyRate">
  try {
    if (demo) {
      const { data } = await publicData<Machine>("machines/" + machineId)
      if (!data.active) notFound()
      machine = data
    } else {
      machine = await getPublicMachine(machineId)
    }
  } catch (error) {
    if (!(error instanceof ServiceError)) throw error
    if (error.status === 404) notFound()
    return <><h1>Nueva cotización</h1><Notice error>No se pudo consultar la maquinaria. Intenta nuevamente.</Notice></>
  }
  return <div className="stack"><h1>Nueva cotización</h1><section className="panel"><h2>{machine.name}</h2><p className="mb-0">{machine.code} · {money(machine.dailyRate)} por día referencial</p></section><QuoteForm key={machineId + ":" + query.startDate + ":" + query.endDate} machine={machine} initialDates={quoteDates(query)} demo={demo} /></div>
}
