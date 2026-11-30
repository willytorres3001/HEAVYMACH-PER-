import type { Query } from "@/types/domain"
import { Users } from "@/components/administration"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Users query={await searchParams} />
}
