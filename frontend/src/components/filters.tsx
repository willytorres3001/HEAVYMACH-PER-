import Link from "next/link"
import type { Query } from "@/types/domain"
import type { Field } from "./mutation"
export function Filters({ path, query, fields, emptyLabels }: { path: string; query: Query; fields: Field[]; emptyLabels?: Record<string, string> }) {
  const value = (name: string) => typeof query[name] === "string" ? query[name] as string : ""
  return <form action={path} method="get" className="filters panel">
    {fields.map(field => <label className="field" key={field.name}>{field.label}
      {field.choices ? <select name={field.name} defaultValue={value(field.name)}><option value="">{emptyLabels?.[field.name] ?? "Todos"}</option>{field.choices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select> :
        <input name={field.name} type={field.type || "search"} defaultValue={value(field.name)} placeholder={field.placeholder} />}
    </label>)}
    <div className="actions"><button className="button">Filtrar</button><Link href={path}>Limpiar</Link></div>
  </form>
}
