import { InfoPage } from "@/components/info-page"
export const metadata = { title: "Nosotros", description: "HeavyMach Perú es un proyecto académico de Desarrollo de Aplicaciones Web Avanzado de TECSUP." }
export default function Page() {
  return <InfoPage title={metadata.title} intro={metadata.description} sections={[["Propósito","Facilitar la selección y cotización de maquinaria pesada para obras de construcción y minería."],["Misión y visión","Organizar fichas técnicas, disponibilidad y seguimiento de alquileres en un solo lugar. La propuesta busca que el cliente pueda revisar cada etapa antes de confirmar."],["Valores","Claridad en las tarifas, trazabilidad de las solicitudes y cuidado de los datos personales."]]}>
  <section id="creditos"><h2>Créditos de imágenes</h2><ul className="list-disc pl-5">
    <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Construction_Vehicles_at_work_08.jpg">Excavadora CAT 320C</a>, RamaGaspar, CC BY-SA 4.0.</li>
    <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:CAT_320.excavator.jpg">Excavadora CAT 320</a>, Justin Smith, CC BY-SA 3.0.</li>
    <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:Wheel-loader02.jpg">Cargador Volvo</a>, MathKnight, <a className="underline" href="https://creativecommons.org/licenses/by/2.5/">CC BY 2.5</a>.</li>
    <li><a className="underline" href="https://commons.wikimedia.org/wiki/File:JCB_3CX_backhoe_loader.jpg">Retroexcavadora JCB 3CX</a>, Andrew Butko, CC BY-SA 3.0.</li>
  </ul></section>
  </InfoPage>
}
