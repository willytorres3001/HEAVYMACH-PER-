import Link from "next/link"
import { machineSortFields, machineStatuses } from "@/lib/catalog-query"
import { labels } from "@/lib/format"

export function CatalogFilters({ query, categories }: {
  query: Record<string, string | undefined>
  categories?: { _id: string; name: string }[]
}) {
  return <form className="panel filters" action="/maquinaria" method="get">
    <label className="field">Nombre, marca o modelo<input type="search" name="search" defaultValue={query.search} placeholder="Ej. HM-082…" /></label>
    <label className="field">Categoría<select name="categoryId" defaultValue={query.categoryId} disabled={!categories}>
      <option value="">Todas</option>
      {query.categoryId && !categories?.some(category => category._id === query.categoryId) &&
        <option value={query.categoryId}>Categoría seleccionada</option>}
      {categories?.map(category => <option value={category._id} key={category._id}>{category.name}</option>)}
    </select>{!categories && query.categoryId && <input type="hidden" name="categoryId" value={query.categoryId} />}</label>
    <label className="field">Marca exacta<input name="brand" defaultValue={query.brand} placeholder="Ej. Andes Demo…" /></label>
    <label className="field">Ubicación<input name="location" defaultValue={query.location} placeholder="Ej. Arequipa…" /></label>
    <label className="field">Estado operativo<select name="operationalStatus" defaultValue={query.operationalStatus}>
      <option value="">Todos</option>{machineStatuses.map(status => <option key={status} value={status}>{labels[status]}</option>)}
    </select></label>
    <label className="field">Tarifa mínima (S/)<input type="number" name="minPrice" min="0" step=".01" defaultValue={query.minPrice} /></label>
    <label className="field">Tarifa máxima (S/)<input type="number" name="maxPrice" min="0" step=".01" defaultValue={query.maxPrice} /></label>
    <label className="field">Equipos destacados<select name="featured" defaultValue={query.featured}>
      <option value="">Todos</option><option value="true">Solo destacados</option><option value="false">Sin destacar</option>
    </select></label>
    <label className="field">Ordenar por<select name="sortBy" defaultValue={query.sortBy}>
      {Object.entries(machineSortFields).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label className="field">Sentido del orden<select name="sortOrder" defaultValue={query.sortOrder ?? "desc"}>
      <option value="desc">Descendente</option><option value="asc">Ascendente</option>
    </select></label>
    <div className="actions"><button className="button">Aplicar filtros</button><Link href="/maquinaria">Limpiar filtros</Link></div>
  </form>
}
