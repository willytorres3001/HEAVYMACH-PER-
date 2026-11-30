import Link from "next/link"
import { Construction } from "lucide-react"
import type { ReactNode } from "react"

const links = [["Inicio", "/"], ["Maquinaria", "/maquinaria"], ["Servicios", "/servicios"], ["Nosotros", "/nosotros"], ["Contacto", "/contacto"]]
export function Brand() {
  return <Link href="/" className="brand" aria-label="HeavyMach Perú, inicio" translate="no"><Construction aria-hidden="true" /><span>HeavyMach<small>PERÚ</small></span></Link>
}
export function Header() {
  return <header className="top"><div className="wrap top-inner">
    <Brand /><nav className="desktop-nav" aria-label="Navegación principal">{links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</nav>
    <div className="nav-actions"><Link href="/login">Mi cuenta</Link><Link className="button" href="/maquinaria">Cotizar equipo</Link>
      <details className="mobile-nav"><summary>Menú</summary><nav aria-label="Navegación móvil">{links.map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}<Link href="/maquinaria">Cotizar equipo</Link></nav></details>
    </div>
  </div></header>
}
export function Footer() {
  return <footer className="footer"><div className="wrap"><div><Brand /><p>Catálogo y alquiler de maquinaria pesada para construcción y minería.</p></div>
    <nav aria-label="Explorar">{links.slice(1).map(([label, href]) => <Link href={href} key={href}>{label}</Link>)}</nav>
    <nav aria-label="Información legal"><Link href="/preguntas-frecuentes">Preguntas frecuentes</Link><Link href="/terminos">Términos</Link><Link href="/privacidad">Privacidad</Link><Link href="/nosotros#creditos">Créditos de imágenes</Link></nav>
  </div><div className="footer-bottom">HeavyMach Perú · Proyecto académico TECSUP</div></footer>
}
export function Banner({ title, children }: { title: string; children?: ReactNode }) {
  return <header className="banner"><div className="wrap"><h1>{title}</h1>{children && <p>{children}</p>}</div></header>
}
