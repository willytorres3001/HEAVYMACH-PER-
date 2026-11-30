import type { Query } from "@/types/domain"
import { Audit } from "@/components/administration"
export default async function Page({ searchParams }: { searchParams: Promise<Query> }) {
  return <Audit query={await searchParams} />
}
