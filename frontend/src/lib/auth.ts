import "server-only"
import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import type { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import GoogleProvider from "next-auth/providers/google"
import { getToken } from "next-auth/jwt"
import { NextRequest } from "next/server"
import { adapter, currentUser, demo, read } from "@/services/server"
import { everyone, hasPermission, type Permission } from "@/lib/permissions"
import { ServiceError } from "@/lib/errors"
import type { User } from "@/types/domain"
import { exchangeGoogleIdentity } from "@/services/google-auth"

function expiration(token: string) {
  try {
    const claims = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString())
    return typeof claims.exp === "number" && Number.isFinite(claims.exp) ? claims.exp : 0
  } catch { return 0 }
}
async function googleIdentity(idToken?: string) {
  try {
    const { user, accessToken } = await exchangeGoogleIdentity(idToken)
    const backendExpiry = expiration(accessToken)
    if (backendExpiry <= Date.now() / 1000) throw new Error("Invalid backend session")
    return { user, accessToken, backendExpiry }
  } catch {
    // NextAuth logs callback exceptions. Only pass a fixed message without credential data.
    throw new Error("HeavyMach rechazó o no pudo completar la autenticación con Google.")
  }
}

const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim()
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim()
const googleBackendReady = process.env.GOOGLE_AUTH_BACKEND_READY === "true"
export const googleStatus = demo ? "demo" :
  !googleClientId || !googleClientSecret ? "unconfigured" :
    !googleBackendReady ? "backend-pending" : "enabled"

export const authOptions: NextAuthOptions = {
  pages: { signIn: "/login", error: "/login" },
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  providers: [CredentialsProvider({
    name: "HeavyMach",
    credentials: { email: { type: "email" }, password: { type: "password" } },
    async authorize(credentials) {
      if (!credentials?.email || !credentials.password) return null
      try {
        const { data } = await read<{ user: User; accessToken?: string }>(await adapter("auth/login", "POST", undefined, { email: credentials.email.trim().toLowerCase(), password: credentials.password }))
        const { user, accessToken } = data
        const backendExpiry = demo ? Math.floor(Date.now() / 1000) + 28800 : expiration(accessToken || "")
        if (!user?.active || !everyone.includes(user.role) || backendExpiry <= Date.now() / 1000) return null
        return { id: user._id, email: user.email, name: user.firstName + " " + user.lastName, role: user.role, backendExpiry, ...(demo ? { demoId: user._id } : { accessToken }) }
      } catch (error) {
        if (error instanceof ServiceError && (error.status >= 500 || error.status === 429)) throw new Error(error.status === 429 ? "RATE_LIMIT" : "SERVICE_UNAVAILABLE")
        return null
      }
    },
  }), ...(googleStatus === "enabled" && googleClientId && googleClientSecret ? [
    GoogleProvider({ clientId: googleClientId, clientSecret: googleClientSecret, checks: ["pkce", "state", "nonce"] })
  ] : [])],
  callbacks: {
    async jwt({ token, user, account }) {
      if (account?.provider === "google") {
        const { user: backendUser, accessToken, backendExpiry } = await googleIdentity(account.id_token)
        return { sub: backendUser._id, role: backendUser.role, accessToken, backendExpiry }
      }
      if (user) Object.assign(token, { role: user.role, accessToken: user.accessToken, backendExpiry: user.backendExpiry, demoId: user.demoId })
      return token
    },
    async session({ session, token }) {
      const user = token.backendExpiry && token.backendExpiry > Date.now() / 1000
        ? await currentUser(token.accessToken, token.demoId).catch(() => null)
        : null
      return user ? { expires: session.expires, user: { id: user._id, role: user.role, name: user.firstName + " " + user.lastName, email: user.email } } : { expires: session.expires }
    }
  }
}
export const identity = cache(async (request?: NextRequest) => {
  const source = request?.headers ?? await headers()
  const authHeaders = { cookie: source.get("cookie") || "" }
  const authRequest = new NextRequest(process.env.NEXTAUTH_URL || "http://localhost:3000", { headers: authHeaders })
  const token = await getToken({ req: authRequest, secret: process.env.NEXTAUTH_SECRET })
  if (!token?.backendExpiry || token.backendExpiry <= Date.now() / 1000) return null
  const user = await currentUser(token.accessToken, token.demoId)
  return user ? { user, accessToken: token.accessToken } : null
})
export async function requireUser(permission: Permission) {
  const session = await identity()
  if (!session) redirect("/login")
  if (!hasPermission(session.user.role, permission)) redirect("/403")
  return session
}
