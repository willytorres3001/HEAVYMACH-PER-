import { InfoPage } from "@/components/info-page"
export const metadata = { title: "Política de privacidad", description: "Tratamiento de datos en el prototipo académico HeavyMach Perú." }
export default function Page() {
  return <InfoPage title={metadata.title} intro={metadata.description} sections={[["Datos de la cuenta","La plataforma utiliza nombre, correo y teléfono para identificar tu cuenta y gestionar las solicitudes que registras."],["Sesión","Se utiliza una cookie de sesión para autenticarte. Puedes cerrarla desde tu panel."],["Demostración","Usa datos ficticios al probar la plataforma. Los responsables del backend deben establecer la política de producción antes de recopilar datos reales."]]}>

  </InfoPage>
}
