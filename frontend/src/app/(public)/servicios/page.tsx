import { InfoPage } from "@/components/info-page"
export const metadata = { title: "Servicios", description: "Selecciona la maquinaria y los servicios que requiere tu obra." }
export default function Page() {
  return <InfoPage title={metadata.title} intro={metadata.description} sections={[["Alquiler de maquinaria","Explora excavadoras, cargadores frontales y retroexcavadoras. Revisa sus fichas y consulta disponibilidad por fecha."],["Operador y transporte","Puedes incluir operador y transporte en la solicitud. El precio definitivo se detalla en la cotización."],["Seguimiento de alquiler","Consulta la propuesta, la reserva y el historial desde tu cuenta."]]}>

  </InfoPage>
}
