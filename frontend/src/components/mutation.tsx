"use client"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useEffect, useId, useRef, useState, type ReactNode } from "react"
import { toast } from "sonner"
import { useClientReady } from "@/hooks/use-client-ready"
import { api } from "@/services/client"
import { ServiceError } from "@/lib/errors"
import { Notice } from "./shared"

export function useMutation() {
  const router = useRouter()
  const inFlight = useRef(false)
  const [busy, setBusy] = useState(false)
  const [issue, setIssue] = useState<ServiceError>()
  async function mutate<T>(path: string, method: string, body: unknown, callback?: (data: T) => void, notify = true) {
    if (inFlight.current) return
    inFlight.current = true
    setIssue(undefined)
    setBusy(true)
    try {
      const { data } = await api<T>(path, method, body)
      if (notify) toast.success("Operación completada.")
      if (callback) callback(data)
      else router.refresh()
    } catch (error) {
      setIssue(error instanceof ServiceError ? error : new ServiceError(422, (error as Error).message))
    } finally { inFlight.current = false; setBusy(false) }
  }
  return { mutate, busy, issue, setIssue }
}
export function Failure({ issue }: { issue?: ServiceError }) {
  if (!issue) return null
  return <Notice error>{issue.message}{issue.status === 401 && <> <Link className="underline" href="/login">Volver a iniciar sesión</Link></>}</Notice>
}
export type Field = {
  name: string; label: string; type?: "text" | "date" | "number" | "email" | "password" | "tel" | "checkbox" | "textarea" | "select"
  choices?: [string, string][]; required?: boolean; min?: number | string; max?: number | string; step?: string; minLength?: number; autoComplete?: string; wide?: boolean; placeholder?: string
}
export type Values = Record<string, string | number | boolean | undefined>
export function inputs(form: HTMLFormElement, fields: Field[]): Values {
  const data = new FormData(form)
  return Object.fromEntries(fields.map(field => {
    const value = data.get(field.name)
    return [field.name, field.type === "checkbox" ? value !== null : field.type === "number" ? Number(value) : String(value ?? "")]
  }))
}
export function Fields({ fields, values = {}, errors = {} }: { fields: Field[]; values?: Values; errors?: Record<string, string[]> }) {
  const prefix = useId()
  return <div className="form-grid">{fields.map(field => {
    const value = values[field.name]
    const error = errors[field.name]?.[0]
    const id = prefix + "-" + field.name
    const props = { id, name: field.name, required: field.type !== "checkbox" && field.required !== false,
      "aria-invalid": !!error, "aria-describedby": error ? id + "-error" : undefined }
    return <div className={field.wide ? "wide" : undefined} key={field.name}><label className="field" htmlFor={id}>
      {field.type === "checkbox" ? <><input {...props} type="checkbox" defaultChecked={value === true} />{field.label}</> : <>{field.label}
        {field.type === "textarea" ? <textarea {...props} defaultValue={String(value ?? "")} placeholder={field.placeholder} /> :
          field.type === "select" ? <select {...props} defaultValue={String(value ?? "")}><option value="">Selecciona…</option>{field.choices?.map(([id, label]) => <option value={id} key={id}>{label}</option>)}</select> :
            <input {...props} type={field.type || "text"} min={field.min} max={field.max} step={field.step} minLength={field.minLength} autoComplete={field.autoComplete || "off"}
              spellCheck={field.type === "email" || field.type === "password" ? false : undefined} defaultValue={String(value ?? "")} placeholder={field.placeholder} />}
      </>}</label>{error && <div className="field-error" id={id + "-error"} role="alert">{error}</div>}</div>
  })}</div>
}
export function EditForm({ path, method = "PATCH", fields, values, label = "Guardar cambios", cancel, mode, children }: {
  path: string; method?: string; fields: Field[]; values?: Values; label?: string; cancel?: string; mode?: "range" | "password" | "quote"; children?: ReactNode
}) {
  const { mutate, busy, issue, setIssue } = useMutation()
  const router = useRouter()
  const ready = useClientReady()
  const ref = useRef<HTMLFormElement>(null)
  const dirty = useRef(false)
  useEffect(() => {
    const onLeave = (event: BeforeUnloadEvent) => {
      if (dirty.current) { event.preventDefault(); event.returnValue = "" }
    }
    window.addEventListener("beforeunload", onLeave)
    return () => window.removeEventListener("beforeunload", onLeave)
  }, [])
  useEffect(() => {
    const first = Object.keys(issue?.fields || {})[0]
    if (first) ref.current?.querySelector<HTMLElement>('[name="' + CSS.escape(first) + '"]')?.focus()
  }, [issue])
  return <form className="stack" method="post" ref={ref} onChange={() => { dirty.current = true }} onSubmit={event => {
    event.preventDefault()
    const body = inputs(event.currentTarget, fields)
    if (mode === "password" && body.newPassword !== body.confirmPassword) {
      setIssue(new ServiceError(422, "Revisa la confirmación.", { confirmPassword: ["Las contraseñas deben coincidir."] }))
      return
    }
    delete body.confirmPassword
    if ((mode === "range" || mode === "quote") && String(body.startDate) >= String(body.endDate)) {
      setIssue(new ServiceError(422, "Revisa el intervalo.", { endDate: ["La devolución debe ser posterior al inicio."] }))
      return
    }
    const form = event.currentTarget
    void mutate(path, method, body, () => {
      dirty.current = false
      if (method === "POST" || mode === "password") form.reset()
      if (cancel) router.push(cancel)
      else router.refresh()
    })
  }}>
    <Fields fields={fields} values={values} errors={issue?.fields} />{children}
    <Failure issue={issue} />
    <div className="actions"><button className="button" disabled={!ready || busy}>{busy ? "Guardando…" : label}</button>{cancel && <Link className="button secondary" href={cancel} onClick={event => {
      if (dirty.current && !window.confirm("¿Descartar los cambios del formulario?")) event.preventDefault()
      else dirty.current = false
    }}>Cancelar</Link>}</div>
  </form>
}
export function Confirm({ label, description, path, method = "PATCH", body, danger, go }: {
  label: string; description?: string; path: string; method?: string; body?: unknown; danger?: boolean; go?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const id = useId()
  const router = useRouter()
  const { mutate, busy, issue } = useMutation()
  return <div>
    <button type="button" className={"button " + (danger ? "danger" : "secondary")} disabled={busy} onClick={() => {
      if (!dialog.current) return
      dialog.current.returnValue = ""
      dialog.current.showModal()
      cancel.current?.focus()
    }}>{busy ? "Procesando…" : label}</button>
    <dialog ref={dialog} aria-labelledby={id} onClose={event => {
      const accepted = event.currentTarget.returnValue === "confirm"
      event.currentTarget.returnValue = ""
      if (accepted) void mutate<{ _id: string }>(path, method, body, data => {
        if (go) router.push(go + (data?._id || ""))
        else router.refresh()
      })
    }}>
      <h1 id={id} className="text-4xl">{label}</h1><p>{description || "Confirma para aplicar este cambio."}</p>
      <form method="dialog" className="actions"><button type="submit" value="cancel" ref={cancel} className="button secondary">Volver</button><button type="submit" value="confirm" className={"button " + (danger ? "danger" : "")}>Confirmar</button></form>
    </dialog>
    <Failure issue={issue} />
  </div>
}
