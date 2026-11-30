import { RentalDetail } from "@/components/rentals"
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <RentalDetail own={false} quote={false} id={(await params).id} />
}
