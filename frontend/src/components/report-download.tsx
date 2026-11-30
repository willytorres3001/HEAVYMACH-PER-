"use client"
import { useState } from "react"
import { toast } from "sonner"
import { ServiceError } from "@/lib/errors"
export function ExportReport({ path }: { path: string }) {
  const [busy, setBusy] = useState(false)
  return <button type="button" className="button secondary w-fit" disabled={busy} onClick={async () => {
    setBusy(true)
    try {
      const result = await fetch("/api/backend/" + path, { cache: "no-store", signal: AbortSignal.timeout(12000) })
      if (!result.ok) throw new ServiceError(result.status)
      if (!result.headers.get("content-type")?.startsWith("text/csv")) throw new Error("El servicio aún no ofrece la descarga en CSV.")
      const url = URL.createObjectURL(await result.blob())
      const link = document.createElement("a")
      link.href = url
      link.download = "heavymach-reporte.csv"
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) { toast.error((error as Error).message) }
    finally { setBusy(false) }
  }}>{busy ? "Descargando…" : "Descargar CSV"}</button>
}
