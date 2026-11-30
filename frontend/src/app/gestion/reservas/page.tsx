import type { Query } from "@/types/domain"
import { Rentals } from "@/components/rentals"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Rentals own={false} quotes={false} query={await searchParams} />
}
