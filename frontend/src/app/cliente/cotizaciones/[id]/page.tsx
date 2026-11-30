import { RentalDetail } from "@/components/rentals"
import { OwnQuoteDetail } from "@/components/own-quotes"
import { demo } from "@/services/server"
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return demo ? <RentalDetail own quote id={id} /> : <OwnQuoteDetail id={id} />
}
