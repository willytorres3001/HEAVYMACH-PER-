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
  const user = { _id: "fixture-user", firstName: "Elena", lastName: "Prueba", email: "fixture@heavymach.test", role: "ADMIN", active: true,
    createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }
  let loginStatus = 200
  let meStatus = 200
  let gatewayUnauthorized = false
  let quoteStatus = 409
  const quoteRequests: unknown[] = []
  let finishQuote = () => {}
  const pendingQuote = new Promise<void>(resolve => { finishQuote = resolve })
  let registrationStatus = 409
  const registrations: unknown[] = []
  let completeRegistration = () => {}
  const registrationGate = new Promise<void>(resolve => { completeRegistration = resolve })
  const machineId = "6b0d5851d5752680f0c140d2"
  const machine = {
    _id: machineId, id: machineId, code: "TEST-01", name: "Excavadora del contrato",
    brand: "Prueba", location: "Lima", dailyRate: 1525, images: ["/images/excavadora.jpg", "/images/excavadora-lateral.jpg"],
    operationalStatus: "OPERATIONAL", categoryId: "6b0d584ed5752680f0c140a0", model: "HM-082", year: 2025,
    category: { name: "Excavadoras" }, powerHP: 0, description: "Descripción pública del equipo."
  }
  const quoteId = "6b0d5851d5752680f0c140e0"
  const proposalId = "6b0d5851d5752680f0c140e1"
  const foreignId = "6b0d5851d5752680f0c140e2"
  const quoteReads: URLSearchParams[] = []
  let quoteReadStatus = 200
  const secondMachine = { ...machine, _id: "6b0d5851d5752680f0c140d3", name: "Cargador del contrato" }
  let machineResponse: typeof machine[] | null = [machine, secondMachine]
  const peru = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Lima" })
  const day = (offset: number) => peru.format(new Date(Date.now() + offset * 86400000))
  const start = day(10), availableEnd = day(11), reservedEnd = day(12), staleEnd = day(13), errorEnd = day(14), maintenanceEnd = day(15)
  const intervals: { startDate: string | null; endDate: string | null }[] = []
  let releaseStale = () => {}
  const staleResponse = new Promise<void>(resolve => { releaseStale = resolve })
  let staleReplySent = false
  const upstream = new Promise<ReturnType<typeof createServer>>((resolve, reject) => {
    const server = createServer((req, res) => {
      const reply = (status: number, data: unknown) => {
        res.writeHead(status, { "Content-Type": "application/json", "X-Internal-Fixture": "hidden" })
        res.end(JSON.stringify({ success: status < 400, message: status < 400 ? "Operación completada." : "Respuesta de prueba.", data }))
      }
      const catalog = new URL(req.url || "/", "http://localhost")
      if (catalog.pathname === "/api/categories") {
        if (req.headers.authorization || catalog.searchParams.get("limit") !== "100") { reply(400, {}); return }
        res.writeHead(200, { "Content-Type": "application/json" })
        res.end(JSON.stringify({
          success: true, data: [{ _id: machine.categoryId, name: machine.category.name }],
          pagination: { page: 1, limit: 100, total: 1, totalPages: 1 }
        }))
        return
      }
      if (catalog.pathname === "/api/machines") {
        if (req.headers.authorization) { reply(400, {}); return }
        if (!machineResponse) { reply(503, {}); return }
        res.writeHead(200, { "Content-Type": "application/json" })
        const search = catalog.searchParams.get("search")?.toLowerCase() ?? ""
        const categoryId = catalog.searchParams.get("categoryId")
        const items = machineResponse.filter(item => item.name.toLowerCase().includes(search) &&
          (!categoryId || item.categoryId === categoryId))
        const page = Number(catalog.searchParams.get("page") || "1")
        const limit = 1
        res.end(JSON.stringify({
          success: true, data: items.slice((page - 1) * limit, page * limit),
          pagination: { page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) }
        }))
        return
      }
      if (req.url?.startsWith("/api/machines/" + machineId + "/availability?")) {
        if (req.method !== "GET" || req.headers.authorization) { reply(400, {}); return }
        const params = new URL(req.url, "http://localhost").searchParams
        const startDate = params.get("startDate"), endDate = params.get("endDate")
        intervals.push({ startDate, endDate })
        if (startDate !== start || !endDate) { reply(422, {}); return }
        if (endDate === errorEnd) { reply(503, {}); return }
        const reason = endDate === reservedEnd ? "RESERVATION_CONFLICT" :
          endDate === maintenanceEnd ? "MAINTENANCE_CONFLICT" : null
        const send = () => reply(200, {
          machineId, available: !reason, reason, startDate, endDate, currency: "PEN",
          rentalDays: 1, dailyRate: 1525, estimatedRentalTotal: 1525
        })
        if (endDate === staleEnd) {
          void staleResponse.then(() => { send(); staleReplySent = true })
          return
        }
        send()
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
      if (req.url === "/api/auth/register" && req.method === "POST") {
        let input = ""
        req.setEncoding("utf8")
        req.on("data", chunk => { input += chunk })
        req.on("end", () => {
          registrations.push(JSON.parse(input))
          if (registrationStatus === 422) {
            res.writeHead(422, { "Content-Type": "application/json" })
            res.end(JSON.stringify({ success: false, message: "Error de validación", errors: { firstName: ["Revisa los nombres de prueba."], phone: ["Revisa el teléfono de prueba."] } }))
          } else if (registrationStatus === 201) {
            void registrationGate.then(() => reply(201, { ...user, role: "CLIENT" }))
          } else reply(registrationStatus, {})
        })
        return
      }
      if (req.url === "/api/auth/login" && req.method === "POST") {
        reply(loginStatus, loginStatus === 200 ? { accessToken: token, tokenType: "Bearer", expiresIn: 180, user } : {})
        return
      }
      if (req.headers.authorization !== "Bearer " + token || !user.active) { reply(401, {}); return }
      if (req.url === "/api/auth/me") {
        if (gatewayUnauthorized) { res.writeHead(401, { "Content-Type": "text/html" }); res.end("Gateway error"); return }
        if (meStatus === 429) { res.writeHead(429, { "Content-Type": "text/html", "Retry-After": "88" }); res.end("Too many requests"); return }
        reply(meStatus, meStatus === 200 ? user : {})
        return
      }
      if (req.method === "GET" && (catalog.pathname === "/api/quotes/me" || catalog.pathname.startsWith("/api/quotes/"))) {
        if (user.role !== "CLIENT") { reply(403, {}); return }
        if (quoteReadStatus !== 200) { reply(quoteReadStatus, {}); return }
        const request = {
          _id: quoteId, userId: user._id, code: "COT-TEST-1", status: "PENDING", machineId,
          machine: { name: machine.name, code: machine.code }, startDate: start, endDate: availableEnd,
          createdAt: user.createdAt, includeOperator: true, includeTransport: false,
        }
        const proposal = { ...request, _id: proposalId, code: "COT-TEST-2", status: "QUOTED",
          estimatedTotal: 1525, finalTotal: 0, operatorRate: 0, validUntil: availableEnd, respondedAt: user.updatedAt }
        if (catalog.pathname === "/api/quotes/me") {
          const params = catalog.searchParams
          quoteReads.push(params)
          if ([...params.keys()].some(key => !["page", "limit", "status", "search", "machineId", "sortBy", "sortOrder"].includes(key))) { reply(422, {}); return }
          const rows = [request, proposal].filter(row => row.code.includes(params.get("search") || "") &&
            (!params.has("machineId") || row.machineId === params.get("machineId")) &&
            (!params.has("status") || row.status === params.get("status")))
          const page = Number(params.get("page") || 1), limit = Number(params.get("limit") || 10)
          res.writeHead(200, { "Content-Type": "application/json" })
          res.end(JSON.stringify({ success: true, data: rows.slice((page - 1) * limit, page * limit),
            pagination: { page, limit, total: rows.length, totalPages: Math.ceil(rows.length / limit) } }))
        } else if (catalog.pathname.endsWith("/" + quoteId)) reply(200, request)
        else if (catalog.pathname.endsWith("/" + proposalId)) reply(200, proposal)
        else if (catalog.pathname.endsWith("/" + foreignId)) reply(200, { ...proposal, _id: foreignId, userId: "another-client", code: "COT-PRIVATE" })
        else reply(404, {})
        return
      }
      if (req.url === "/api/quotes" && req.method === "POST") {
        if (user.role !== "CLIENT") { reply(500, {}); return }
        let body = ""
        req.setEncoding("utf8")
        req.on("data", chunk => { body += chunk })
        req.on("end", () => {
          quoteRequests.push(JSON.parse(body))
          if (quoteStatus === 409) {
            res.writeHead(409, { "Content-Type": "application/json" })
            res.end(JSON.stringify({ success: false, message: "La maquinaria no está disponible para el intervalo solicitado.", errors: { reason: ["RESERVATION_CONFLICT"] } }))
          } else if (quoteStatus === 201) {
            void pendingQuote.then(() => reply(201, { _id: "6b0d5851d5752680f0c140e0", code: "COT-TEST-1", status: "PENDING" }))
          } else reply(quoteStatus, {})
        })
        return
      }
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
    await expect(page.getByText("2 equipos encontrados · 1 por página")).toBeVisible()
    await page.getByRole("link", { name: "Siguiente" }).click()
    await expect(page).toHaveURL(/page=2$/)
    await expect(page.getByRole("heading", { name: secondMachine.name })).toBeVisible()
    await page.reload()
    await expect(page.getByRole("heading", { name: secondMachine.name })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole("heading", { name: machine.name })).toBeVisible()
    await page.goForward()
    await expect(page.getByRole("heading", { name: secondMachine.name })).toBeVisible()
    await page.locator('select[name="categoryId"]').selectOption({ label: "Excavadoras" })
    await page.locator('input[name="search"]').fill("Excavadora")
    await page.getByRole("button", { name: "Aplicar filtros" }).click()
    await expect(page).toHaveURL(/search=Excavadora/)
    expect(new URL(page.url()).searchParams.get("page")).toBeNull()
    expect(new URL(page.url()).searchParams.get("categoryId")).toBe(machine.categoryId)
    await expect(page.getByText("1 equipos encontrados · 1 por página")).toBeVisible()
    await page.locator('input[name="search"]').fill("Sin coincidencias")
    await page.getByRole("button", { name: "Aplicar filtros" }).click()
    await expect(page.getByText("No encontramos equipos con estos filtros.")).toBeVisible()
    await page.getByRole("link", { name: "Limpiar filtros" }).click()
    await expect(page).toHaveURL(/\/maquinaria$/)
    await expect(page.getByText("2 equipos encontrados · 1 por página")).toBeVisible()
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
    const quote = page.getByRole("link", { name: "Solicitar cotización" })
    await expect(quote).toHaveAttribute("href", "/cliente/cotizaciones/nueva?machineId=" + machineId)
    const consult = page.getByRole("button", { name: "Consultar disponibilidad" })
    const startInput = page.getByLabel("Inicio", { exact: true })
    const endInput = page.getByLabel("Devolución", { exact: true })
    await startInput.fill(day(-1))
    await endInput.fill(availableEnd)
    await expect(page.getByText("Elige fechas desde hoy.")).toBeVisible()
    await expect(consult).toBeDisabled()
    await startInput.fill(start)
    await endInput.fill(start)
    await expect(page.getByText(/una devolución posterior/)).toBeVisible()
    await expect(consult).toBeDisabled()
    expect(intervals).toHaveLength(0)

    await endInput.fill(availableEnd)
    await consult.click()
    await expect(page.getByText(/Disponible en las fechas consultadas/)).toBeVisible()
    expect(intervals[0]).toEqual({ startDate: start, endDate: availableEnd })
    await endInput.fill(staleEnd)
    await expect(page.getByText(/Disponible en las fechas consultadas/)).toHaveCount(0)
    await consult.click()
    await expect(page.getByRole("button", { name: "Consultando…" })).toHaveCSS("cursor", "progress")
    await expect.poll(() => intervals.some(interval => interval.endDate === staleEnd)).toBe(true)
    await endInput.fill(reservedEnd)
    await expect(consult).toBeEnabled()
    await consult.click()
    const reserved = page.getByText(/Hay una reserva que coincide/)
    await expect(reserved).toBeVisible()
    releaseStale()
    await expect.poll(() => staleReplySent).toBe(true)
    await expect(reserved).toBeVisible()
    await expect(page.getByText(/Disponible en las fechas consultadas/)).toHaveCount(0)

    await endInput.fill(maintenanceEnd)
    await expect(reserved).toHaveCount(0)
    await consult.click()
    await expect(page.getByText(/Hay un mantenimiento programado/)).toBeVisible()
    await endInput.fill(errorEnd)
    await consult.click()
    await expect(page.locator(".inline-error")).toBeVisible()
    await expect(consult).toBeEnabled()
    await expect(quote).toHaveAttribute("href", "/cliente/cotizaciones/nueva?" + new URLSearchParams({ machineId, startDate: start, endDate: errorEnd }))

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

    await test.step("registro público con el contrato HTTP simulado", async () => {
      await page.goto("/registro")
      const submit = page.getByRole("button", { name: "Crear cuenta" })
      const names = page.locator('[name="firstName"]')
      const email = page.locator('[name="email"]')
      const phone = page.locator('[name="phone"]')
      const confirmation = page.locator('[name="confirmPassword"]')
      await expect(page.locator('[name="role"]')).toHaveCount(0)
      await names.fill(" Elena ")
      await page.locator('[name="lastName"]').fill(" Prueba ")
      await email.fill("NUEVA@HEAVYMACH.TEST")
      await page.locator('[name="password"]').fill("fixture-password")
      await confirmation.fill("no-coincide")
      await page.locator('[name="terms"]').check()
      await submit.click()
      await expect(confirmation).toHaveAccessibleDescription("Las contraseñas deben coincidir.")
      expect(registrations).toHaveLength(0)

      await confirmation.fill("fixture-password")
      await submit.click()
      await expect(email).toHaveAccessibleDescription("Ya existe una cuenta con ese correo electrónico.")
      expect(registrations[0]).toEqual({ firstName: "Elena", lastName: "Prueba", email: "nueva@heavymach.test", password: "fixture-password" })

      registrationStatus = 422
      await phone.fill("+51 987 654 321")
      await submit.click()
      await expect(names).toHaveAccessibleDescription("Revisa los nombres de prueba.")
      await expect(phone).toHaveAccessibleDescription("Revisa el teléfono de prueba.")
      expect(registrations[1]).toMatchObject({ phone: "+51 987 654 321" })

      registrationStatus = 503
      await submit.click()
      await expect(page.getByText(/El servicio de registro no está disponible temporalmente/)).toBeVisible()

      const rejected = await page.request.post("/api/backend/auth/register", {
        headers: { Origin: new URL(page.url()).origin },
        data: { ...(registrations[0] as object), role: "ADMIN" },
      })
      expect(rejected.status()).toBe(422)
      expect(registrations).toHaveLength(3)

      registrationStatus = 201
      await submit.click()
      const pending = page.getByRole("button", { name: "Procesando…" })
      await expect(pending).toBeDisabled()
      await email.press("Enter")
      await expect.poll(() => registrations.length).toBe(4)
      completeRegistration()
      await expect(page).toHaveURL(/\/login\?registered=1$/)
      await expect(page.getByText("Tu cuenta está lista. Inicia sesión con tus credenciales.")).toBeVisible()
      expect(registrations).toHaveLength(4)
      expect(await (await page.request.get("/api/auth/session")).json()).toEqual({})
    })

    const login = async () => {
      await page.getByLabel("Correo electrónico").fill(user.email)
      await page.getByLabel("Contraseña", { exact: true }).fill("fixture-password")
      await page.getByRole("button", { name: "Ingresar" }).click()
    }
    await page.goto("/login")
    await expect(page.getByText(/Modo demostración/)).toHaveCount(0)
    for (const [status, message] of [
      [401, "Correo o contraseña incorrectos."],
      [403, "Tu cuenta está desactivada. Contacta con el administrador."],
      [429, "Demasiados intentos. Vuelve a intentarlo en unos minutos."],
      [503, "El servicio de autenticación no está disponible. Intenta nuevamente."],
    ] as const) {
      loginStatus = status
      await login()
      await expect(page.getByText(message, { exact: true })).toBeVisible()
    }
    loginStatus = 200
    await page.goto("/login?callbackUrl=" + encodeURIComponent("//example.invalid/admin/dashboard"))
    await login()
    await expect(page).toHaveURL(/\/admin\/dashboard$/)
    await page.reload()
    await expect(page.getByRole("heading", { name: "Panel administrativo" })).toBeVisible()
    const session = await (await page.request.get("/api/auth/session")).text()
    expect(session).toContain(user.email)
    expect(session).not.toContain(token)
    expect(session).not.toContain("accessToken")
    expect(JSON.parse(session).expires).toBe(new Date(payload.exp * 1000).toISOString())
    const sessionCookie = (await page.context().cookies()).find(cookie => /next-auth\.session-token/.test(cookie.name))
    expect(sessionCookie?.httpOnly).toBe(true)
    expect(sessionCookie?.value.includes(token)).toBe(false)

    const report = await page.request.get("/api/backend/reports/financial")
    expect(report.status()).toBe(200)
    expect(await report.text()).not.toContain(token)
    expect(report.headers()["x-internal-fixture"]).toBeUndefined()
    const headers = { Origin: new URL(page.url()).origin }
    const edit = await page.request.patch("/api/backend/users/me", { headers, data: { firstName: user.firstName, lastName: user.lastName, email: user.email, phone: "987654321" } })
    expect(edit.status()).toBe(204)
    expect(await edit.text()).toBe("")
    expect((await page.request.post("/api/backend/reservations", { headers, data: { quoteId: "fixture-quote" } })).status()).toBe(409)
    expect((await page.request.post("/api/backend/quotes", { headers, data: {} })).status()).toBe(403)

    meStatus = 429
    const limited = await page.request.get("/api/backend/auth/me")
    expect(limited.status()).toBe(429)
    expect(limited.headers()["retry-after"]).toBe("88")
    expect((await page.request.get("/api/backend/reports/financial")).status()).toBe(429)
    expect((await page.request.patch("/api/backend/users/me", { headers, data: {} })).status()).toBe(429)
    await page.goto("/admin/dashboard?origen=navegacion")
    await expect(page).toHaveURL(/reason=rate-limited/)
    await expect(page.getByText(/límite de solicitudes/)).toBeVisible()
    expect(await (await page.request.get("/api/auth/session")).json()).toMatchObject({ verification: "unavailable" })

    meStatus = 503
    expect((await page.request.get("/api/backend/auth/me")).status()).toBe(503)
    expect((await page.request.get("/api/backend/reports/financial")).status()).toBe(503)
    expect((await page.request.patch("/api/backend/users/me", { headers, data: {} })).status()).toBe(503)
    const temporary = await (await page.request.get("/api/auth/session")).json()
    expect(temporary).toMatchObject({ verification: "unavailable" })
    expect(temporary.user).toBeUndefined()
    await page.goto("/admin/dashboard?origen=navegacion")
    await expect(page).toHaveURL(/\/sesion-no-disponible\?/)
    await expect(page.getByRole("heading", { name: "No se pudo verificar la sesión" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Ingresar" })).toHaveCount(0)
    const retry = page.getByRole("link", { name: "Reintentar" })
    await expect(retry).toHaveAttribute("href", "/admin/dashboard?origen=navegacion")
    await retry.click()
    await expect(page).toHaveURL(/\/sesion-no-disponible\?/)
    meStatus = 200
    gatewayUnauthorized = true
    expect((await page.request.get("/api/backend/auth/me")).status()).toBe(503)
    expect(await (await page.request.get("/api/auth/session")).json()).toMatchObject({ verification: "unavailable" })
    gatewayUnauthorized = false
    await retry.click()
    await expect(page).toHaveURL(/\/admin\/dashboard\?origen=navegacion$/)
    await expect(page.getByRole("heading", { name: "Panel administrativo" })).toBeVisible()

    user.role = "STAFF"
    expect((await page.request.post("/api/backend/quotes", { headers, data: {} })).status()).toBe(403)
    expect((await page.request.get("/api/backend/reports/financial")).status()).toBe(403)
    await page.goto("/admin/dashboard")
    await expect(page).toHaveURL(/\/403$/)
    await page.goto("/login")
    await expect(page).toHaveURL(/\/gestion\/dashboard$/)
    await page.getByRole("button", { name: "Cerrar sesión" }).click()
    await expect(page).toHaveURL(/\/login$/)
    await page.goBack()
    await expect(page).toHaveURL(/\/login(?:\?|$)/)
    expect((await page.request.get("/api/backend/auth/me")).status()).toBe(401)

    await page.goto("/login?callbackUrl=" + encodeURIComponent("/gestion/dashboard?from=test"))
    await login()
    await expect(page).toHaveURL(/\/gestion\/dashboard\?from=test$/)
    user.active = false
    expect((await page.request.get("/api/backend/auth/me")).status()).toBe(401)
    expect(await (await page.request.get("/api/auth/session")).json()).toEqual({})
    expect((await page.context().cookies()).some(cookie => /next-auth\.session-token/.test(cookie.name))).toBe(false)
    await page.goto("/gestion/dashboard")
    await expect(page).toHaveURL(/\/login/)

    user.active = true
    user.role = "CLIENT"
    await page.goto("/login?callbackUrl=" + encodeURIComponent("/admin/dashboard"))
    await login()
    await expect(page).toHaveURL(/\/cliente\/dashboard$/)
    await expect(page.getByRole("heading", { name: "Resumen de mi cuenta" })).toBeVisible()
    expect((await page.request.get("/api/backend/dashboard/stats")).status()).toBe(403)
    expect((await page.request.post("/api/backend/reservations", { headers, data: {} })).status()).toBe(403)
    await page.goto("/gestion/dashboard")
    await expect(page).toHaveURL(/\/403$/)

    await test.step("solicitud CLIENT, disponibilidad cambiante y confirmación", async () => {
      await page.goto("/cliente/dashboard")
      await page.getByRole("button", { name: "Cerrar sesión" }).click()
      await expect(page).toHaveURL(/\/login$/)
      expect((await page.request.post("/api/backend/quotes", { headers, data: {} })).status()).toBe(401)
      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto("/maquinaria/" + machineId)
      await startInput.fill(start)
      await endInput.fill(availableEnd)
      await consult.click()
      await expect(page.getByText(/Disponible en las fechas consultadas/)).toBeVisible()
      await quote.click()
      await expect(page).toHaveURL(/\/login\?callbackUrl=/)
      expect(new URL(page.url()).searchParams.get("callbackUrl")).toBe(
        "/cliente/cotizaciones/nueva?" + new URLSearchParams({ machineId, startDate: start, endDate: availableEnd })
      )
      await login()
      await expect(page).toHaveURL(/\/cliente\/cotizaciones\/nueva\?/)
      await expect(startInput).toHaveValue(start)
      await expect(endInput).toHaveValue(availableEnd)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      const send = page.getByRole("button", { name: "Enviar solicitud" })
      const location = page.getByLabel("Ubicación del proyecto")
      await location.fill("Lurín")
      await page.getByLabel("Tipo de trabajo").fill("Excavación")
      await page.getByLabel("Horas diarias").fill("0.75")
      await endInput.fill(start)
      await send.click()
      await expect(endInput).toHaveAccessibleDescription(/devolución debe ser posterior/)
      await endInput.fill(availableEnd)
      await startInput.fill(day(-1))
      await send.click()
      await expect(startInput).toHaveAccessibleDescription("Elige un inicio desde hoy.")
      expect(quoteRequests).toHaveLength(0)
      await startInput.fill(start)
      await send.click()
      await expect(page.getByText(/La maquinaria no está disponible para el intervalo solicitado/)).toBeVisible()
      expect(quoteRequests[0]).toEqual({
        machineId, startDate: start, endDate: availableEnd, projectLocation: "Lurín", workType: "Excavación",
        dailyHours: 0.75, includeOperator: false, includeTransport: false
      })
      const rejected = await page.request.post("/api/backend/quotes", { headers, data: {
        ...(quoteRequests[0] as object), userId: "arbitrary", role: "ADMIN", finalTotal: 1
      } })
      expect(rejected.status()).toBe(422)
      expect(quoteRequests).toHaveLength(1)

      await endInput.fill(maintenanceEnd)
      await expect(page.getByText(/La maquinaria no está disponible para el intervalo solicitado/)).toHaveCount(0)
      quoteStatus = 503
      await send.click()
      await expect(page.getByText("El servicio no está disponible temporalmente.")).toBeVisible()

      quoteStatus = 201
      await send.click()
      await expect(page.getByRole("button", { name: "Enviando…" })).toBeDisabled()
      await location.press("Enter")
      await expect.poll(() => quoteRequests.length).toBe(3)
      finishQuote()
      await expect(page.getByRole("heading", { name: "Solicitud de cotización enviada" })).toBeVisible()
      await expect(page.getByText("COT-TEST-1")).toBeVisible()
      await expect(page.getByRole("link", { name: "Ver mis cotizaciones" })).toHaveAttribute("href", "/cliente/cotizaciones")
      expect(quoteRequests).toHaveLength(3)
    })
    await test.step("lectura de cotizaciones propias y propuesta", async () => {
      await page.setViewportSize({ width: 1280, height: 720 })
      const path = "/cliente/cotizaciones"
      const filters = new URLSearchParams({ limit: "1", search: "COT-TEST", machineId, sortBy: "startDate", sortOrder: "asc" })
      await page.goto(path + "?" + filters + "&userId=arbitrary&startDate=" + start)
      await expect(page.getByRole("heading", { name: "Mis cotizaciones" })).toBeVisible()
      await expect(page.getByText("2 cotizaciones", { exact: true })).toBeVisible()
      await expect(page.getByRole("link", { name: "COT-TEST-1" })).toBeVisible()
      expect(Object.fromEntries(quoteReads.at(-1)!)).toEqual(Object.fromEntries(filters))
      const next = page.getByRole("link", { name: "Siguiente" })
      await next.click()
      await expect(page.getByRole("link", { name: "COT-TEST-2" })).toBeVisible()
      const query = new URL(page.url()).searchParams
      expect(Object.fromEntries(query)).toEqual({ ...Object.fromEntries(filters), page: "2" })
      await page.reload()
      await expect(page.getByRole("link", { name: "COT-TEST-2" })).toBeVisible()
      await page.goBack()
      await expect(page.getByRole("link", { name: "COT-TEST-1" })).toBeVisible()
      await page.locator('[name="status"]').selectOption("QUOTED")
      await page.getByRole("button", { name: "Filtrar" }).click()
      await expect(page.getByRole("link", { name: "COT-TEST-2" })).toBeVisible()
      expect(new URL(page.url()).searchParams.get("page")).toBeNull()
      await page.getByRole("link", { name: "COT-TEST-2" }).click()
      await expect(page).toHaveURL(new RegExp("/" + proposalId + "$"))
      await expect(page.getByRole("heading", { name: machine.name })).toBeVisible()
      await expect(page.getByText("Solicitado", { exact: true })).toBeVisible()
      await expect(page.getByText("No solicitado", { exact: true })).toBeVisible()
      await expect(page.getByText("Importe referencial")).toBeVisible()
      await expect(page.locator("dt").filter({ hasText: /^Importe definitivo$/ }).locator("xpath=following-sibling::dd")).toHaveText(/0[.,]00/)
      await expect(page.locator("dt").filter({ hasText: /^Costo de transporte$/ }).locator("xpath=following-sibling::dd")).toHaveText("Sin dato")
      await expect(page.getByRole("button", { name: /Aceptar|Rechazar|Cancelar|reservar/ })).toHaveCount(0)
      await page.reload()
      await expect(page.getByRole("heading", { name: "Cotización COT-TEST-2" })).toBeVisible()

      await page.setViewportSize({ width: 390, height: 844 })
      await page.goto(path + "/" + quoteId)
      await expect(page.getByText(/aún no ha devuelto una propuesta comercial/)).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.getByRole("link", { name: "Ver cotizaciones de este equipo" }).click()
      await expect(page.locator('[name="machineId"]')).toHaveValue(machineId)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      await page.goto(path + "?search=sin-resultados")
      await expect(page.getByText("No hay registros para estos filtros.")).toBeVisible()
      for (const id of [foreignId, "000000000000000000000001"]) {
        await page.goto(path + "/" + id)
        await expect(page.getByText("No se encontró la cotización o no tienes acceso a ella.")).toBeVisible()
        await expect(page.getByText("COT-PRIVATE")).toHaveCount(0)
      }
      quoteReadStatus = 503
      await page.goto(path)
      await expect(page.getByText("No se pudieron cargar tus cotizaciones. Intenta nuevamente.")).toBeVisible()
      await page.goto(path + "/" + quoteId)
      await expect(page.getByText("No se pudo cargar la cotización. Intenta nuevamente.")).toBeVisible()
      quoteReadStatus = 401
      meStatus = 401
      await page.goto(path + "/" + quoteId)
      await expect(page).toHaveURL(/\/login/)
    })
  } finally {
    finishQuote()
    completeRegistration()
    releaseStale()
    await new Promise<void>((resolve, reject) => { server.close(error => error ? reject(error) : resolve()); server.closeAllConnections() })
  }
  expect((await page.request.get("/api/backend/health")).status()).toBe(503)
})
