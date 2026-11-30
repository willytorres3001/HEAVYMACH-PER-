import { PrivateLayout, privateMetadata } from "@/components/private-layout"
export const metadata = privateMetadata
export default function Layout({ children }: { children: React.ReactNode }) {
  return <PrivateLayout permission="operations">{children}</PrivateLayout>
}
