import { InfoPage } from "@/components/info-page"
export const metadata = { title: "Términos y condiciones", description: "Condiciones ilustrativas para la plataforma académica HeavyMach Perú." }
export default function Page() {
  return <InfoPage title={metadata.title} intro={metadata.description} sections={[["Cotizaciones","Las tarifas públicas son referenciales. Revisa la vigencia, los servicios incluidos y el importe definitivo antes de aceptar."],["Reservas","La confirmación depende de la disponibilidad para el intervalo solicitado. Las cancelaciones se gestionan desde el panel."],["Entorno académico","Las operaciones de demostración son simuladas."]]}>

  </InfoPage>
}
