import { InfoPage } from "@/components/info-page"
export const metadata = { title: "Preguntas frecuentes", description: "Consulta cómo solicitar un equipo y gestionar tu alquiler." }
export default function Page() {
  return <InfoPage title={metadata.title} intro={metadata.description} sections={[["¿Cómo consulto disponibilidad?","Abre la ficha de la máquina y elige el inicio y la devolución. La disponibilidad se confirma al reservar."],["¿Cómo se calcula la tarifa?","La estimación usa la tarifa diaria y los días entre inicio y devolución. La devolución marca el fin del intervalo. La propuesta define el precio definitivo."],["¿Cómo solicito cancelar?","Abre la reserva en tu panel. Si su estado lo permite, podrás enviar una solicitud de cancelación."]]}>

  </InfoPage>
}
