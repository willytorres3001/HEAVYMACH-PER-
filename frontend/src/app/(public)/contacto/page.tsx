import Link from "next/link"
import { Banner } from "@/components/public-layout"
export const metadata = { title: "Contacto" }
export default function Page() {
  const email = process.env.CONTACT_EMAIL
  return <><Banner title="Contacto">Consultas sobre maquinaria, servicios y alquiler.</Banner><div className="wrap section"><section className="panel prose stack"><h2>Atención de consultas</h2>
    {email ? <p>Escríbenos a <a className="underline" href={"mailto:" + email}>{email}</a>.</p> : <p>El proyecto académico aún no tiene un canal comercial habilitado. Puedes consultar los requisitos de alquiler y solicitar una cotización desde la ficha del equipo.</p>}
    <div className="actions"><Link className="button" href="/maquinaria">Buscar maquinaria</Link><Link className="button secondary" href="/preguntas-frecuentes">Preguntas frecuentes</Link></div>
  </section></div></>
}
