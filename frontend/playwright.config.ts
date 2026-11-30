import { defineConfig } from "@playwright/test"
import { randomBytes } from "node:crypto"
const port = process.env.HEAVYMACH_TEST_PORT || "3111"
const url = "http://localhost:" + port
const run = randomBytes(8).toString("hex")
const contract = process.env.HEAVYMACH_TEST_MODE === "api"
export default defineConfig({
  testDir: "./tests",
  testMatch: contract ? "api-contract.spec.ts" : "demo.spec.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 90000,
  outputDir: contract ? "test-results/api-contract" : "test-results/demo",
  expect: { timeout: 10000 },
  use: { baseURL: url, trace: "retain-on-failure", screenshot: "only-on-failure", acceptDownloads: true },
  webServer: {
    command: "npm run dev -- --port " + port,
    url,
    timeout: 120000,
    env: {
      HEAVYMACH_MODE: contract ? "api" : "demo",
      HEAVYMACH_BUILD_DIR: ".next-playwright",
      HEAVYMACH_TSCONFIG: "tsconfig.playwright.json",
      HEAVYMACH_DEMO_DIR: ".demo/playwright/" + run,
      API_URL: "http://127.0.0.1:" + (process.env.HEAVYMACH_FIXTURE_PORT || "3199") + "/api",
      NEXTAUTH_URL: url,
      NEXT_PUBLIC_APP_URL: url,
      NEXTAUTH_SECRET: randomBytes(32).toString("hex"),
      GOOGLE_CLIENT_ID: "feature-check.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "feature-check-only",
      GOOGLE_AUTH_BACKEND_READY: process.env.HEAVYMACH_TEST_GOOGLE_BACKEND_READY ?? "true"
    }
  }
})
