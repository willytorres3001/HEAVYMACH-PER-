import { protectedCallback } from "./permissions"

export const protectedReturnHeader = "x-heavymach-return-to"

export function isBackendSessionCurrent<T extends { backendExpiry?: number }>(
  token: T | null | undefined,
): token is T & { backendExpiry: number } {
  return typeof token?.backendExpiry === "number" && Number.isFinite(token.backendExpiry) &&
    token.backendExpiry > Date.now() / 1000
}

export function sessionLocation(reason: "login" | "expired" | "unavailable" | "rate-limited", destination: unknown) {
  const params = new URLSearchParams()
  const callback = protectedCallback(destination)
  if (callback) params.set("callbackUrl", callback)
  if (reason === "expired") params.set("error", "SessionExpired")
  if (reason === "rate-limited") params.set("reason", reason)
  const path = reason === "unavailable" || reason === "rate-limited" ? "/sesion-no-disponible" : "/login"
  return params.size ? path + "?" + params : path
}
