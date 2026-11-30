import type { Query } from "@/types/domain"
import { Reports } from "@/components/reports"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Reports financial={false} query={await searchParams} />
}
