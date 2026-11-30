import type { JSX as ReactJSX } from "react"

declare global {
  // NextAuth v4's SessionProvider declaration uses React 18's global JSX namespace.
  namespace JSX {
    type Element = ReactJSX.Element
  }
}
