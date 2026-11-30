import type { Query } from "@/types/domain"
import { Fleet } from "@/components/fleet"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Fleet query={await searchParams} />
}
