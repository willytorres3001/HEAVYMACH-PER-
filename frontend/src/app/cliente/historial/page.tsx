import type { Query } from "@/types/domain"
import { Rentals } from "@/components/rentals"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Rentals own quotes={false} history query={await searchParams} />
}
