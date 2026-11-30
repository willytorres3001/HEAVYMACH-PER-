"use client"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { useClientReady } from "@/hooks/use-client-ready"
import { api } from "@/services/client"
import { ServiceError } from "@/lib/errors"
import { labels } from "@/lib/format"
import type { Category, Machine } from "@/types/domain"
import { Photo } from "./photos"
import { Failure, Fields, inputs, useMutation, type Field } from "./mutation"

export const machineStates = ["OPERATIONAL", "MAINTENANCE", "OUT_OF_SERVICE"]
export function MachineForm({ machine, categories }: { machine?: Machine; categories: Category[] }) {
  const router = useRouter()
  const ready = useClientReady()
  const { mutate, busy, issue, setIssue } = useMutation()
  const [gallery, setGallery] = useState(machine?.images || [])
  const [files, setFiles] = useState<File[]>([])
  const [previews, setPreviews] = useState<string[]>([])
  const [uploading, setUploading] = useState(false)
  const pending = useRef(false)
  const fileInput = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const urls = files.map(item => URL.createObjectURL(item))
    setPreviews(urls)
    return () => urls.forEach(url => URL.revokeObjectURL(url))
  }, [files])
  const fields: Field[] = [
    { name: "code", label: "Código" }, { name: "name", label: "Nombre" },
    { name: "categoryId", label: "Categoría", type: "select", choices: categories.map(item => [item._id, item.name]) },
    { name: "brand", label: "Marca" }, { name: "model", label: "Modelo" }, { name: "serialNumber", label: "Número de serie" },
    { name: "year", label: "Año", type: "number", min: 1900, max: new Date().getFullYear() + 1 },
    { name: "powerHP", label: "Potencia (HP)", type: "number", min: 1, step: ".01" },
    { name: "operatingWeight", label: "Peso operativo (t)", type: "number", min: .01, step: ".01" },
    { name: "hourMeter", label: "Horómetro (h)", type: "number", min: 0, step: ".01" },
    { name: "dailyRate", label: "Tarifa diaria (S/)", type: "number", min: .01, step: ".01" },
    { name: "location", label: "Ubicación" },
    { name: "operationalStatus", label: "Estado operativo", type: "select", choices: machineStates.map(state => [state, labels[state]]) },
    { name: "description", label: "Descripción", type: "textarea", wide: true }
  ]
  const values = machine ? { ...machine, images: undefined } : { operationalStatus: "OPERATIONAL" }
  return <form className="stack panel" method="post" onSubmit={async event => {
    event.preventDefault()
    if (pending.current) return
    const input = inputs(event.currentTarget, fields)
    pending.current = true
    let urls = gallery
    try {
      if (files.length) {
        const form = new FormData()
        for (const file of files) form.append("images", file)
        setUploading(true)
        const { data } = await api<{ urls: string[] }>("uploads", "POST", form)
        if (!Array.isArray(data?.urls) || data.urls.length !== files.length) throw new ServiceError(503, "El servicio de archivos devolvió una respuesta incompleta.")
        urls = [...gallery, ...data.urls]
        setGallery(urls); setFiles([])
        if (fileInput.current) fileInput.current.value = ""
      }
      await mutate(machine ? "machines/" + machine._id : "machines", machine ? "PUT" : "POST", { ...input, images: urls }, () => router.push("/gestion/maquinaria"))
    } catch (error) {
      setIssue(error instanceof ServiceError ? error : new ServiceError(503))
    } finally { pending.current = false; setUploading(false) }
  }}>
    <Fields fields={fields} values={values} errors={issue?.fields} />
    <section className="stack"><h2>Galería de imágenes</h2>
      <label className="field">Añadir fotos<input ref={fileInput} type="file" name="images" multiple accept="image/jpeg,image/png,image/webp" disabled={busy || uploading || gallery.length >= 5} onChange={event => {
        const selected = Array.from(event.target.files || [])
        setIssue(undefined)
        if (selected.length + gallery.length > 5 || selected.some(item => item.size > 2_000_000 || !["image/jpeg", "image/png", "image/webp"].includes(item.type))) {
          setIssue(new ServiceError(422, "Selecciona un máximo de 5 fotos JPG, PNG o WebP de hasta 2 MB cada una."))
          setFiles([]); event.target.value = ""
          return
        }
        setFiles(selected)
      }} /></label>
      <p className="muted mb-0">Hasta 5 fotos. La primera será la imagen principal.</p>
      <div className="actions">{gallery.map((url, index) => <div key={url + index}>
        <div className="thumb"><Photo src={url} alt={"Foto " + (index + 1)} sizes="83px" /></div>
        <button className="text-sm underline" disabled={busy || uploading} aria-label={"Quitar foto " + (index + 1)} type="button" onClick={() => setGallery(gallery.filter((_, i) => i !== index))}>Quitar</button>
      </div>)}{previews.map((url, index) => <div className="thumb" key={url}><Image src={url} alt={"Vista previa " + (index + 1)} fill sizes="83px" unoptimized /></div>)}</div>
    </section>
    <Failure issue={issue} />
    <div className="actions"><button className="button" disabled={!ready || busy || uploading}>{uploading ? "Cargando imágenes…" : busy ? "Guardando…" : "Guardar equipo"}</button><button className="button secondary" type="button" onClick={() => router.push("/gestion/maquinaria")}>Cancelar</button></div>
  </form>
}
