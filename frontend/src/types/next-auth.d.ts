import type { DefaultSession } from "next-auth"
import type { Role } from "./domain"
declare module "next-auth" {
  interface Session { user?: DefaultSession["user"] & { id: string; role: Role }; verification?: "unavailable" }
  interface User { role: Role; accessToken?: string; backendExpiry: number; demoId?: string }
}
declare module "next-auth/jwt" {
  interface JWT { role?: Role; accessToken?: string; backendExpiry?: number; demoId?: string }
}
