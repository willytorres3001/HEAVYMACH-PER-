if (process.env.NODE_ENV === "production" && process.env.HEAVYMACH_MODE === "demo") {
  throw new Error("El modo demostración requiere un servidor de desarrollo.")
}
const hostname = process.env.MACHINE_IMAGE_HOST
export default { distDir: process.env.HEAVYMACH_BUILD_DIR || ".next", typescript: { tsconfigPath: process.env.HEAVYMACH_TSCONFIG || "tsconfig.json" }, env: { NEXT_PUBLIC_MACHINE_IMAGE_HOST: hostname || "" }, images: { remotePatterns: hostname ? [{ protocol: "https", hostname }] : [] } }
