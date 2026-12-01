import "server-only"
import { ServiceError } from "@/lib/errors"
import { adapter, authSessionSchema, demo, read, userView } from "./server"

export async function exchangeGoogleIdentity(idToken?: string) {
  if (demo || !idToken) throw new ServiceError(401)

  const { data } = await read<unknown>(
    await adapter("auth/google", "POST", undefined, { idToken })
  )
  const session = authSessionSchema.safeParse(data)
  if (!session.success) throw new ServiceError(503)
  if (!session.data.user.active) throw new ServiceError(401)
  return { user: userView(session.data.user), accessToken: session.data.accessToken }
}
