import type { Query } from "@/types/domain"
import { Rentals } from "@/components/rentals"
import { OwnQuotes } from "@/components/own-quotes"
import { demo } from "@/services/server"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  const query = await searchParams
  return demo ? <Rentals own quotes query={query} /> : <OwnQuotes input={query} />
}
