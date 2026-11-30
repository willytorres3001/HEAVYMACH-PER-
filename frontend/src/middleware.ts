import { getToken } from "next-auth/jwt"
import { NextResponse, NextRequest } from "next/server"
export async function middleware(request: NextRequest) {
  const authRequest = new NextRequest(request.url, { headers: { cookie: request.headers.get("cookie") || "" } })
  const token = await getToken({ req: authRequest, secret: process.env.NEXTAUTH_SECRET })
  if (!token?.backendExpiry || token.backendExpiry <= Date.now() / 1000) {
    const login = new URL("/login", request.url)
    login.searchParams.set("callbackUrl", request.nextUrl.pathname + request.nextUrl.search)
    return NextResponse.redirect(login)
  }
  return NextResponse.next()
}
export const config = { matcher: ["/cliente/:path*", "/gestion/:path*", "/admin/:path*", "/perfil"] }
