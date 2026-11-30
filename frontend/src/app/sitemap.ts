import type { MetadataRoute } from "next"
import { publicData } from "@/services/server"
import type { Machine } from "@/types/domain"
export const dynamic = "force-dynamic"
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  const pages = ["/", "/maquinaria", "/nosotros", "/servicios", "/contacto", "/preguntas-frecuentes", "/terminos", "/privacidad"].map(url => ({ url: new URL(url, origin).href }))
  try {
    for (let page = 1, total = 1; page <= total; page++) {
      const result = await publicData<Machine[]>("machines", "limit=100&page=" + page)
      for (const item of result.data.filter(row => row.active)) pages.push({ url: new URL("/maquinaria/" + encodeURIComponent(item._id), origin).href })
      total = result.pagination?.totalPages ?? 1
    }
  } catch { /* Las páginas institucionales siguen disponibles. */ }
  return pages
}
