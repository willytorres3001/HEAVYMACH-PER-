import Link from "next/link"
import { notFound } from "next/navigation"
import { requireUser } from "@/lib/auth"
import { ServiceError } from "@/lib/errors"
import { publicData } from "@/services/server"
import type { Machine, Query } from "@/types/domain"
import { money } from "@/lib/format"
import { QuoteForm } from "@/components/quote-form"
import { Notice } from "@/components/shared"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  await requireUser("quotes:create")
  const { machineId } = await searchParams
  if (typeof machineId !== "string" || !/^[A-Za-z0-9_-]{1,100}$/.test(machineId)) return <><h1>Nueva cotización</h1><Notice>Selecciona primero una máquina del catálogo.</Notice><Link className="button mt-4" href="/maquinaria">Explorar catálogo</Link></>
  let machine: Machine
  try { machine = (await publicData<Machine>("machines/" + machineId)).data } catch (error) {
    if (error instanceof ServiceError && error.status === 404) notFound()
    throw error
  }
  if (!machine.active) notFound()
  return <div className="stack"><h1>Nueva cotización</h1><section className="panel"><h2>{machine.name}</h2><p className="mb-0">{machine.code} · {money(machine.dailyRate)} por día referencial</p></section><QuoteForm machine={machine} /></div>
}
