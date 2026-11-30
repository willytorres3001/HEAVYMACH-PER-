import { Header } from "@/components/public-layout"
import { Photo } from "@/components/photos"
export const metadata = { robots: { index: false, follow: false } }
export default function Layout({ children }: { children: React.ReactNode }) {
  return <><Header /><main id="contenido" className="auth-page">
    <div className="auth-visual"><Photo src="/images/excavadora.jpg" alt="" sizes="48vw" priority /><div><h2>HeavyMach Perú</h2><p>Maquinaria para construcción y minería.</p></div></div>
    <div className="auth-body">{children}</div></main></>
}
