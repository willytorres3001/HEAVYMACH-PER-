// NextAuth v4 references three signatures from the optional Auth.js database
// adapter. This app uses JWT sessions and does not load that adapter at runtime.
declare module "@auth/core/adapters" {
  import type { Awaitable } from "next-auth"
  import type { AdapterAccount, AdapterUser } from "next-auth/adapters"

  export interface Adapter {
    createUser?: (user: AdapterUser) => Awaitable<AdapterUser>
    linkAccount?: (account: AdapterAccount) => Awaitable<AdapterAccount | null | undefined | void>
    unlinkAccount?: (account: Pick<AdapterAccount, "provider" | "providerAccountId">) => Awaitable<AdapterAccount | undefined | void>
  }
}
