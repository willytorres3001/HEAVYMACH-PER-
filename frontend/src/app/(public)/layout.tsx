import { Header, Footer } from "@/components/public-layout"
export default function Layout({ children }: { children: React.ReactNode }) {
  return <><Header /><main id="contenido">{children}</main><Footer /></>
}
