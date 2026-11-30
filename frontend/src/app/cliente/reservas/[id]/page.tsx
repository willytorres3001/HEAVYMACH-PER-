import { RentalDetail } from "@/components/rentals"
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <RentalDetail own quote={false} id={(await params).id} />
}
