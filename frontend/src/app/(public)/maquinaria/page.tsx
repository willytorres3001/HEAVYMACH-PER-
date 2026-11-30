import Link from "next/link"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import type { Category, Machine, Query } from "@/types/domain"
import { demo, publicData, queryString } from "@/services/server"
import { listCatalogCategories, listPublicMachines } from "@/services/machine-list"
import { CatalogFilters } from "@/components/catalog-filters"
import { catalogQuery } from "@/lib/catalog-query"
import { ServiceError } from "@/lib/errors"
import { Banner } from "@/components/public-layout"
import { MachineCard } from "@/components/machine-card"
import { Notice, Pages } from "@/components/shared"
import { validRange } from "@/lib/format"

export const metadata: Metadata = { title: "Catálogo de maquinaria", description: "Consulta el catálogo de maquinaria y sus tarifas diarias referenciales." }
async function ApiCatalog({ input }: { input: Query }) {
  const query = catalogQuery(input)
  const [machines, categories] = await Promise.allSettled([
    listPublicMachines(query),
    listCatalogCategories(),
  ])
  const list = machines.status === "fulfilled" ? machines.value : null
  if (list && list.pagination.page > Math.max(1, list.pagination.totalPages)) {
    const lastPage = Math.max(1, list.pagination.totalPages)
    redirect("/maquinaria?" + queryString({ ...query, page: String(lastPage) }))
  }
  const filtered = Boolean(query.search || query.categoryId || query.brand || query.location ||
    query.operationalStatus || query.minPrice || query.maxPrice || query.featured)
  const issue = machines.status === "rejected" && machines.reason instanceof ServiceError &&
    machines.reason.status === 422 ? "Revisa los filtros ingresados y el rango de tarifas." :
    "No se pudo consultar el catálogo. Intenta nuevamente."

  return <><Banner title="Catálogo de maquinaria">Explora los equipos y sus tarifas diarias referenciales.</Banner>
    <div className="wrap section">
      <CatalogFilters key={queryString(query)} query={query}
        categories={categories.status === "fulfilled" ? categories.value : undefined} />
      {categories.status === "rejected" && <Notice error>No se pudieron cargar las categorías. Puedes utilizar los demás filtros.</Notice>}
      {!list ? <Notice error>{issue}</Notice> :
        list.items.length === 0 ? <Notice>{filtered ? "No encontramos equipos con estos filtros." : "Todavía no hay maquinaria publicada."}</Notice> :
          <>
            <div className="catalog-meta" role="status">
              {list.pagination.total} equipos encontrados · {list.pagination.limit} por página
            </div>
            <div className="cards">{list.items.map(item => <MachineCard key={item._id} item={item} />)}</div>
            <Pages paging={list.pagination} path="/maquinaria" query={query} />
          </>}
    </div>
  </>
}

export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  if (!demo) return <ApiCatalog input={query} />
  const value = (key: string) => typeof query[key] === "string" ? query[key] as string : ""
  const start = value("startDate"), end = value("endDate")
  const invalid = ((start || end) && !validRange(start, end)) || (value("minRate") && value("maxRate") && Number(value("minRate")) > Number(value("maxRate")))
  const [categories, machines] = await Promise.allSettled([
    publicData<Category[]>("categories", "limit=100"),
    invalid ? Promise.resolve(null) : publicData<Machine[]>("machines", queryString(Object.fromEntries([...["search", "categoryId", "brand", "minRate", "maxRate", "startDate", "endDate", "sort", "page"].map(key => [key, value(key)]), ["limit", "12"]])))
  ])
  const result = machines.status === "fulfilled" ? machines.value : null
  const items = result?.data.filter(item => item.active) || []
  return <><Banner title="Catálogo de maquinaria">Busca el equipo adecuado para tu proyecto y consulta sus fechas.</Banner>
    <div className="wrap section">
      <form className="panel filters" action="/maquinaria">
        <label className="field">Nombre o modelo<input name="search" type="search" defaultValue={value("search")} placeholder="Ej. CAT 320…" /></label>
        <label className="field">Categoría<select name="categoryId" defaultValue={value("categoryId")}><option value="">Todas</option>{categories.status === "fulfilled" && categories.value.data.filter(item => item.active).map(item => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
        <label className="field">Marca<input name="brand" defaultValue={value("brand")} placeholder="Ej. Caterpillar…" /></label>
        <label className="field">Tarifa mínima (S/)<input type="number" min="0" step=".01" name="minRate" defaultValue={value("minRate")} /></label>
        <label className="field">Tarifa máxima (S/)<input type="number" min="0" step=".01" name="maxRate" defaultValue={value("maxRate")} /></label>
        <label className="field">Inicio<input type="date" name="startDate" defaultValue={start} /></label>
        <label className="field">Devolución<input type="date" name="endDate" defaultValue={end} /></label>
        <label className="field">Ordenar por<select name="sort" defaultValue={value("sort")}><option value="">Nombre</option><option value="rate-asc">Menor tarifa</option><option value="rate-desc">Mayor tarifa</option></select></label>
        <div className="actions"><button className="button">Aplicar filtros</button><Link href="/maquinaria">Limpiar filtros</Link></div>
      </form>
      {categories.status === "rejected" && <Notice error>El filtro de categorías está temporalmente indisponible.</Notice>}
      {invalid ? <Notice error>Revisa el intervalo de alquiler y las tarifas mínima y máxima.</Notice> : machines.status === "rejected" ? <Notice error>No se pudo consultar el catálogo. Intenta nuevamente.</Notice> :
        <><div className="catalog-meta" role="status">{result?.pagination?.total ?? items.length} equipos encontrados</div>{items.length ? <div className="cards">{items.map(item => <MachineCard item={item} key={item._id} />)}</div> : <Notice>No encontramos equipos con estos filtros.</Notice>}</>}
      <Pages paging={result?.pagination} path="/maquinaria" query={query} />
    </div></>
}
