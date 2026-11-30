import { MachineEditor } from "@/components/fleet"
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <MachineEditor id={(await params).id} />
}
