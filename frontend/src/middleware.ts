import { isBackendSessionCurrent, protectedReturnHeader, sessionLocation } from "@/lib/session-paths"
import { getToken } from "next-auth/jwt"
import { NextResponse, NextRequest } from "next/server"
export async function middleware(request: NextRequest) {
  const authRequest = new NextRequest(request.url, { headers: { cookie: request.headers.get("cookie") || "" } })
  const token = await getToken({ req: authRequest, secret: process.env.NEXTAUTH_SECRET })
  const destination = request.nextUrl.pathname + request.nextUrl.search
  if (!isBackendSessionCurrent(token)) {
    return NextResponse.redirect(new URL(sessionLocation(token ? "expired" : "login", destination), request.url))
  }
  const forwarded = new Headers(request.headers)
  forwarded.set(protectedReturnHeader, destination)
  return NextResponse.next({ request: { headers: forwarded } })
}
export const config = { matcher: ["/cliente/:path*", "/gestion/:path*", "/admin/:path*", "/perfil"] }
