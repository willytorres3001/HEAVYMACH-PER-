import "server-only"
import { cache } from "react"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import type { NextAuthOptions } from "next-auth"
import CredentialsProvider from "next-auth/providers/credentials"
import GoogleProvider from "next-auth/providers/google"
import { getToken } from "next-auth/jwt"
import { NextRequest } from "next/server"
import { z } from "zod"
import { adapter, authUserSchema, currentUser, demo, read } from "@/services/server"
import { hasPermission, sameOriginUrl, type Permission } from "@/lib/permissions"
import { isBackendSessionCurrent, protectedReturnHeader, sessionLocation } from "@/lib/session-paths"
import { ServiceError } from "@/lib/errors"
import { loginSchema } from "@/lib/schemas"
import { exchangeGoogleIdentity } from "@/services/google-auth"

const invalidSession = new Error("INVALID_BACKEND_SESSION")
const loginResponse = z.object({
  user: authUserSchema,
  accessToken: z.string().min(1),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int().positive()
})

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
  logger: {
    error(code, metadata) {
      if (metadata !== invalidSession) console.error("[next-auth]", code)
    }
  },
  providers: [CredentialsProvider({
    name: "HeavyMach",
    credentials: { email: { type: "email" }, password: { type: "password" } },
    async authorize(credentials) {
      const input = loginSchema.safeParse(credentials)
      if (!input.success) throw new Error("INVALID_INPUT")
      try {
        const { data } = await read<unknown>(await adapter("auth/login", "POST", undefined, input.data))
        const apiLogin = demo ? null : loginResponse.parse(data)
        const user = apiLogin?.user ?? z.object({ user: authUserSchema }).parse(data).user
        if (!user.active) throw new ServiceError(403)
        const accessToken = apiLogin?.accessToken
        const backendExpiry = demo ? Math.floor(Date.now() / 1000) + 28800 : expiration(accessToken || "")
        if (backendExpiry <= Date.now() / 1000) throw new ServiceError(503)
        return { id: user._id, email: user.email, name: user.firstName + " " + user.lastName, role: user.role, backendExpiry, ...(demo ? { demoId: user._id } : { accessToken }) }
      } catch (error) {
        const status = error instanceof ServiceError ? error.status : 503
        if (status === 401) return null
        const code = ({ 403: "ACCOUNT_INACTIVE", 422: "INVALID_INPUT", 429: "RATE_LIMIT" } as Record<number, string>)[status]
        throw new Error(code || "SERVICE_UNAVAILABLE")
      }
    },
  }), ...(googleStatus === "enabled" && googleClientId && googleClientSecret ? [
    GoogleProvider({ clientId: googleClientId, clientSecret: googleClientSecret, checks: ["pkce", "state", "nonce"] })
  ] : [])],
  callbacks: {
    async redirect({ url, baseUrl }) {
      return sameOriginUrl(url, baseUrl)?.href ?? baseUrl
    },
    async jwt({ token, user, account }) {
      if (account?.provider === "google") {
        const { user: backendUser, accessToken, backendExpiry } = await googleIdentity(account.id_token)
        return { sub: backendUser._id, role: backendUser.role, accessToken, backendExpiry }
      }
      if (user) Object.assign(token, { role: user.role, accessToken: user.accessToken, backendExpiry: user.backendExpiry, demoId: user.demoId })
      return token
    },
    async session({ session, token }) {
      if (!isBackendSessionCurrent(token)) throw invalidSession
      const expires = new Date(Math.min(Date.parse(session.expires), token.backendExpiry * 1000)).toISOString()
      const user = await currentUser(token.accessToken, token.demoId).catch(() => undefined)
      if (!isBackendSessionCurrent(token)) throw invalidSession
      if (user === undefined) return { expires, verification: "unavailable" }
      if (!user || user._id !== token.sub) throw invalidSession
      return { expires, user: { id: user._id, role: user.role, name: user.firstName + " " + user.lastName, email: user.email } }
    }
  }
}
export const identity = cache(async (request?: NextRequest) => {
  const source = request?.headers ?? await headers()
  const authHeaders = { cookie: source.get("cookie") || "" }
  const authRequest = new NextRequest(process.env.NEXTAUTH_URL || "http://localhost:3000", { headers: authHeaders })
  const token = await getToken({ req: authRequest, secret: process.env.NEXTAUTH_SECRET })
  if (!isBackendSessionCurrent(token)) return null
  try {
    const user = await currentUser(token.accessToken, token.demoId)
    return isBackendSessionCurrent(token) && user && user._id === token.sub ? { user, accessToken: token.accessToken } : null
  } catch (error) {
    if (!isBackendSessionCurrent(token)) return null
    throw error
  }
})
export async function redirectForSession(reason: "expired" | "unavailable" | "rate-limited"): Promise<never> {
  return redirect(sessionLocation(reason, (await headers()).get(protectedReturnHeader)))
}
export async function requireUser(permission: Permission) {
  const session = await identity().catch(async error => {
    if (error instanceof ServiceError && error.status === 429) return redirectForSession("rate-limited")
    if (error instanceof ServiceError && error.status === 503) return redirectForSession("unavailable")
    throw error
  })
  if (!session) return redirectForSession("expired")
  if (!hasPermission(session.user.role, permission)) redirect("/403")
  return session
}
