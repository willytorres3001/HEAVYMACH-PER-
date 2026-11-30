import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { Toaster } from "sonner"
import { demo } from "@/services/server"
import "./globals.css"

const inter = localFont({ src: "../fonts/Inter.ttf", weight: "100 900", variable: "--inter", display: "swap" })
const barlow = localFont({ src: "../fonts/BarlowCondensed-Bold.ttf", weight: "700", variable: "--barlow", display: "swap" })
export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"),
  title: { default: "HeavyMach Perú | Alquiler de maquinaria pesada", template: "%s | HeavyMach Perú" },
  description: "Consulta maquinaria pesada y solicita una cotización para proyectos de construcción y minería.",
  openGraph: { locale: "es_PE", type: "website", siteName: "HeavyMach Perú" },
}
export const viewport: Viewport = { themeColor: "#16181D" }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="es-PE" className={inter.variable + " " + barlow.variable}><body>
    <a className="skip" href="#contenido">Saltar al contenido</a>
    {demo && <div className="demo" role="status">Modo demostración · datos ficticios</div>}
    {children}<Toaster richColors position="bottom-right" />
  </body></html>
}
