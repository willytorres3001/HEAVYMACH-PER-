import type { Query } from "@/types/domain"
import { Categories } from "@/components/administration"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Categories query={await searchParams} />
}
