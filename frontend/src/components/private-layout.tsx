import { requireUser } from "@/lib/auth"
import { labels } from "@/lib/format"
import type { Permission } from "@/lib/permissions"
import { Brand } from "./public-layout"
import { PrivateNav, Logout } from "./private-nav"
export const privateMetadata = { robots: { index: false, follow: false } }
export async function PrivateLayout({ children, permission }: { children: React.ReactNode; permission: Permission }) {
  const { user } = await requireUser(permission)
  return <div className="dashboard">
    <aside className="sidebar"><Brand /><PrivateNav role={user.role} /></aside>
    <div className="work-area"><header className="work-header"><div><strong>{user.firstName} {user.lastName}</strong><div className="muted text-sm">{labels[user.role]}</div></div><Logout /></header>
      <main id="contenido" className="work-content">{children}</main></div>
  </div>
}
