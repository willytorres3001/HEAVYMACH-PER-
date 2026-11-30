import Link from "next/link"
import type { ReactNode } from "react"
import { labels } from "@/lib/format"
import type { Pagination, Query } from "@/types/domain"

export function Status({ value }: { value: string | boolean }) {
  const code = typeof value === "boolean" ? value ? "active" : "inactive" : value
  return <span className={"status " + code}>{({ active: "Activo", inactive: "Inactivo" } as Record<string, string>)[code] || labels[code] || code}</span>
}
export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={error ? "inline-error" : "empty"} role={error ? "alert" : "status"}>{children}</div>
}
export function Pages({ paging, path, query }: { paging?: Pagination; path: string; query: Query }) {
  if (!paging || paging.totalPages < 2) return null
  const href = (page: number) => ({
    pathname: path, query: { ...Object.fromEntries(Object.entries(query).filter(([, value]) => typeof value === "string")), page }
  })
  return <nav className="pager" aria-label="Paginación">
    {paging.page > 1 && <Link className="button secondary" href={href(paging.page - 1)}>Anterior</Link>}
    <span>Página {paging.page} de {paging.totalPages}</span>
    {paging.page < paging.totalPages && <Link className="button secondary" href={href(paging.page + 1)}>Siguiente</Link>}
  </nav>
}
export function Table({ headers, rows }: { headers: string[]; rows: ReactNode[][] }) {
  if (!rows.length) return <Notice>No hay registros para estos filtros.</Notice>
  return <div className="table-wrap" tabIndex={0} role="region" aria-label="Resultados"><table>
    <thead><tr>{headers.map(header => <th key={header} scope="col">{header}</th>)}</tr></thead>
    <tbody>{rows.map((cells, index) => <tr key={index}>{cells.map((cell, column) => <td key={column}>{cell}</td>)}</tr>)}</tbody>
  </table></div>
}
export function Pairs({ items }: { items: [string, ReactNode][] }) {
  return <dl className="data-pairs">{items.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "Sin dato"}</dd></div>)}</dl>
}
export function Skeleton() {
  return <div className="stack" role="status" aria-label="Cargando contenido"><div className="skeleton" /><div className="skeleton" /></div>
}
