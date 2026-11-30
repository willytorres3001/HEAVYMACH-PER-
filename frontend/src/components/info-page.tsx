import Link from "next/link"
import { Banner } from "./public-layout"
export function InfoPage({ title, intro, sections, children }: { title: string; intro: string; sections: [string, string][]; children?: React.ReactNode }) {
  return <><Banner title={title}>{intro}</Banner><div className="wrap section"><article className="prose stack">
    {sections.map(([name, body]) => <section key={name}><h2>{name}</h2><p>{body}</p></section>)}{children}
    <div><Link href="/maquinaria" className="button">Explorar catálogo</Link></div>
  </article></div></>
}
