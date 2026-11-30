import type { Query } from "@/types/domain"
import { Maintenances } from "@/components/fleet"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Maintenances query={await searchParams} />
}
