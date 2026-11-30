import "server-only"
import { ServiceError } from "@/lib/errors"
import { everyone } from "@/lib/permissions"
import type { User } from "@/types/domain"
import { adapter, demo, read, userView } from "./server"

export async function exchangeGoogleIdentity(idToken?: string) {
  if (demo || !idToken) throw new ServiceError(401)

  const { data } = await read<{ user: User; accessToken: string }>(
    await adapter("auth/google", "POST", undefined, { idToken })
  )
  const user = data?.user
  const accessToken = data?.accessToken
  if (!user || user.active !== true || !everyone.includes(user.role) ||
      typeof user._id !== "string" || !user._id || typeof accessToken !== "string" || !accessToken) {
    throw new ServiceError(401)
  }

  return { user: userView(user), accessToken }
}
