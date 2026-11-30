import { createServer } from "node:http"
import { createHmac } from "node:crypto"
import { expect, test } from "@playwright/test"

test("Google se separa del formulario y solo se habilita con Express configurado", async ({ page, baseURL }) => {
  const ready = process.env.HEAVYMACH_TEST_GOOGLE_BACKEND_READY !== "false"
  const response = await page.request.get("/api/auth/providers")
  expect(response.ok()).toBeTruthy()
  const providers = await response.json()
  expect(providers.credentials.type).toBe("credentials")
  await page.goto("/login")
  await expect(page.getByText("o", { exact: true })).toBeVisible()
  expect(await page.locator("form").getByRole("button", { name: "Continuar con Google" }).count()).toBe(0)
  const google = page.getByRole("button", { name: "Continuar con Google" })
  if (ready) {
    expect(providers.google.callbackUrl).toBe(baseURL + "/api/auth/callback/google")
    await expect(google).toBeEnabled()
  } else {
    expect(providers.google).toBeUndefined()
    await expect(google).toBeDisabled()
    await expect(page.getByText("El acceso con Google está pendiente de integración con Express.")).toBeVisible()
  }
  await expect(page.getByRole("button", { name: "Ingresar" })).toBeEnabled()
  const exchange = await page.request.post("/api/backend/auth/google", { data: {} })
  expect(exchange.status()).toBe(405)
})

test("adaptador HTTP, JWT privado, permisos vigentes, 204 y errores de Express", async ({ page }) => {
  const payload = { sub: "fixture-user", exp: Math.floor(Date.now() / 1000) + 180 }
  const base = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url") + "." + Buffer.from(JSON.stringify(payload)).toString("base64url")
  const token = base + "." + createHmac("sha256", "fixture-only").update(base).digest("base64url")
  const user = { _id: "fixture-user", firstName: "Elena", lastName: "Prueba", email: "fixture@heavymach.test", role: "ADMIN", active: true }
  const machineId = "6b0d5851d5752680f0c140d2"
  const machine = {
    _id: machineId, id: machineId, code: "TEST-01", name: "Excavadora del contrato",
    brand: "Prueba", location: "Lima", dailyRate: 1525, images: ["/images/excavadora.jpg", "/images/excavadora-lateral.jpg"],
    operationalStatus: "OPERATIONAL", categoryId: "6b0d584ed5752680f0c140a0", model: "HM-082", year: 2025,
    category: { name: "Excavadoras" }, powerHP: 0, description: "Descripción pública del equipo."
  }
  let machineResponse: unknown[] | null = [machine]
  const upstream = new Promise<ReturnType<typeof createServer>>((resolve, reject) => {
    const server = createServer((req, res) => {
      const reply = (status: number, data: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json", "X-Internal-Fixture": "hidden" })
        res.end(JSON.stringify({ success: status < 400, message: status < 400 ? "Operación completada." : "Respuesta de prueba.", data }))
      }
      if (req.url === "/api/machines?limit=100") {
        if (req.headers.authorization) { reply(400, {}); return }
        if (!machineResponse) { reply(503, {}); return }
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({ success: true, data: machineResponse, pagination: { total: machineResponse.length } }))
        return
      }
      if (req.url?.startsWith("/api/machines/")) {
        if (req.headers.authorization) { reply(400, {}); return }
        if (req.url === "/api/machines/" + machineId) { reply(200, machine); return }
        if (req.url.endsWith("000000000000000000000001")) { reply(503, {}); return }
        reply(404, {})
        return
      }
      if (req.url === "/api/health") { reply(200, { ready: true }); return }
      if (req.url === "/api/auth/login" && req.method === "POST") { reply(200, { accessToken: token, user }); return }
      if (req.headers.authorization !== "Bearer " + token || !user.active) { reply(401, {}); return }
      if (req.url === "/api/auth/me") { reply(200, user); return }
      if (req.url === "/api/dashboard/stats") { reply(200, { indicators: [] }); return }
      if (req.url === "/api/reports/financial") { reply(200, { indicators: [], accessToken: token }); return }
      if (req.url === "/api/users/me" && req.method === "PATCH") { res.writeHead(204); res.end(); return }
      if (req.url === "/api/reservations" && req.method === "POST") { reply(409, {}); return }
      reply(404, {})
    })
    server.once("error", reject)
    server.listen(Number(process.env.HEAVYMACH_FIXTURE_PORT || "3199"), "127.0.0.1", () => resolve(server))
  })
  const server = await upstream
  try {
    await page.goto("/maquinaria")
    await expect(page.getByRole("heading", { name: "Excavadora del contrato" })).toBeVisible()
    await expect(page.getByText(/1,525\.00/)).toBeVisible()
    await expect(page.getByText(/Modo demostración/)).toHaveCount(0)
    await page.getByRole("link", { name: "Excavadora del contrato", exact: true }).click()
    await expect(page).toHaveURL(new RegExp("/maquinaria/" + machineId + "$"))
    await page.reload()
    await expect(page.getByRole("heading", { name: machine.name })).toBeVisible()
    await expect(page).toHaveTitle(/Excavadora del contrato/)
    await expect(page.getByText(machine.description)).toBeVisible()
    await expect(page.getByText("0 HP", { exact: true })).toBeVisible()
    await expect(page.getByText("Sin dato", { exact: true })).toHaveCount(1)
    await expect(page.getByText("Horómetro", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Consultar disponibilidad" })).toBeDisabled()
    await expect(page.getByRole("button", { name: "Solicitar cotización" })).toBeDisabled()
    const secondPhoto = page.getByRole("button", { name: "Ver foto 2" })
    await secondPhoto.click()
    await expect(secondPhoto).toHaveAttribute("aria-pressed", "true")
    await expect(page.getByRole("img", { name: machine.name })).toHaveAttribute("src", /excavadora-lateral/)
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)

    await page.goto("/maquinaria/000000000000000000000000")
    await expect(page.getByRole("heading", { name: "Equipo no encontrado" })).toBeVisible()
    await page.goto("/maquinaria/000000000000000000000001")
    await expect(page.getByRole("alert").filter({ hasText: "No se pudo consultar la ficha." })).toBeVisible()
    await page.setViewportSize({ width: 1280, height: 720 })
    machineResponse = []
    await page.goto("/maquinaria")
    await page.reload()
    await expect(page.getByText("Todavía no hay maquinaria publicada.")).toBeVisible()
    machineResponse = null
    await page.reload()
    await expect(page.getByText("No se pudo consultar el catálogo.")).toBeVisible()
    await expect(page.locator(".machine-card")).toHaveCount(0)

    await page.goto("/login")
    await expect(page.getByText(/Modo demostración/)).toHaveCount(0)
    await page.getByLabel("Correo electrónico").fill(user.email)
    await page.getByLabel("Contraseña", { exact: true }).fill("fixture-password")
    await page.getByRole("button", { name: "Ingresar" }).click()
    await expect(page).toHaveURL(/\/admin\/dashboard/)
    const session = await (await page.request.get("/api/auth/session")).text()
    expect(session).toContain(user.email)
    expect(session).not.toContain(token)
    expect(session).not.toContain("accessToken")

    const report = await page.request.get("/api/backend/reports/financial")
    expect(report.status()).toBe(200)
    expect(await report.text()).not.toContain(token)
    expect(report.headers()["x-internal-fixture"]).toBeUndefined()
    const headers = { Origin: new URL(page.url()).origin }
    const edit = await page.request.patch("/api/backend/users/me", { headers, data: { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: "987654321" } })
    expect(edit.status()).toBe(204)
    expect(await edit.text()).toBe("")
    expect((await page.request.post("/api/backend/reservations", { headers, data: { quoteId: "fixture-quote" } })).status()).toBe(409)

    user.role = "STAFF"
    expect((await page.request.get("/api/backend/reports/financial")).status()).toBe(403)
    user.active = false
    expect((await page.request.get("/api/backend/auth/me")).status()).toBe(401)
  } finally {
    await new Promise<void>((resolve, reject) => { server.close(error => error ? reject(error) : resolve()); server.closeAllConnections() })
  }
  expect((await page.request.get("/api/backend/health")).status()).toBe(503)
})
