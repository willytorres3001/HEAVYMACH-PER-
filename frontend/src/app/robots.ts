import type { MetadataRoute } from "next"
export default function robots(): MetadataRoute.Robots {
  const url = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin/", "/gestion/", "/cliente/", "/perfil", "/api/"] }, sitemap: new URL("/sitemap.xml", url).href }
}
