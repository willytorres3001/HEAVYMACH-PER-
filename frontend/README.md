# HeavyMach Perú

Frontend del proyecto académico de TECSUP para consultar, cotizar y alquilar maquinaria pesada. Incluye un catálogo público, cuentas de cliente, gestión operativa y administración.

## Ejecutar en Windows

Requiere Node.js 22 o superior. Desde PowerShell, abre la carpeta del proyecto y ejecuta:

```powershell
cd frontend
npm.cmd ci
if (!(Test-Path .env.local)) { Copy-Item .env.example .env.local }
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Pega el valor generado en `NEXTAUTH_SECRET` dentro de `.env.local`. Para iniciar la demostración en esta terminal, ejecuta:

```powershell
$env:HEAVYMACH_MODE = "demo"
npm.cmd run dev
```

Abre [HeavyMach Perú](http://localhost:3000). Si el puerto está ocupado, fija un puerto con `npm.cmd run dev -- --port 3090` y ajusta `NEXTAUTH_URL` y `NEXT_PUBLIC_APP_URL` a ese mismo origen. El modo por defecto es `api`. En ese modo la aplicación usa `API_URL` y conserva los errores de conexión como estados de indisponibilidad.

### Cuentas de demostración

| Rol | Correo |
| --- | --- |
| Administrador | `admin@heavymach.test` |
| Empleado | `staff@heavymach.test` |
| Cliente | `client@heavymach.test` |

Contraseña ficticia inicial de las tres cuentas: `HeavyMach26!`. El catálogo, las cuentas, los cambios y las imágenes de demostración se guardan bajo `frontend/.demo/` en archivos locales. La demostración se ejecuta en un único servidor de desarrollo. Para reiniciar los datos, detén el servidor y renombra la carpeta `.demo`. El siguiente inicio vuelve a generar los datos iniciales. Playwright crea su propio conjunto de datos bajo `.demo/playwright/`. En producción se rechaza el arranque con `HEAVYMACH_MODE=demo`.

### Versiones y comprobaciones

Next.js 15.5.29, NextAuth 4.24.15, React 19 y Tailwind CSS 4. Consulta `package-lock.json` para las versiones exactas de todas las dependencias.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npx.cmd playwright install chromium
npm.cmd test
$env:HEAVYMACH_MODE = "api"
npm.cmd run build
npm.cmd run start
```

Playwright levanta un servidor propio en el puerto 3111. Si el puerto está ocupado, configura `HEAVYMACH_TEST_PORT`. Para comprobar el adaptador API con un servidor HTTP simulado, usa `$env:HEAVYMACH_TEST_MODE = "api"` antes de `npm.cmd test`. La integración real requiere Express y cuentas de prueba. Consulta [el contrato de integración](../docs/integracion-frontend.md).

### Vercel

Configura el framework Next.js, Root Directory `frontend`, instalación `npm ci` y compilación `npm run build`. Define estas variables en el entorno de destino:

| Variable | Valor esperado |
| --- | --- |
| `API_URL` | URL HTTPS de Express que termina en `/api`. |
| `NEXTAUTH_URL` | Origen HTTPS exacto del frontend. |
| `NEXTAUTH_SECRET` | Secreto aleatorio exclusivo del despliegue. |
| `NEXT_PUBLIC_APP_URL` | URL pública canónica para SEO. |
| `NEXT_PUBLIC_APP_NAME` | HeavyMach Perú. |
| `NEXT_PUBLIC_CURRENCY` | PEN. |
| `HEAVYMACH_MODE` | `api`. |
| `MACHINE_IMAGE_HOST` | Host HTTPS autorizado de imágenes, si corresponde. |
| `CONTACT_EMAIL` | Buzón de contacto real, si está disponible. |

Valida en un entorno de pruebas la conectividad, el JWT de Express, el origen de las mutaciones, las restricciones de cada rol, las imágenes y el CSV antes de promocionar el despliegue.

### Capturas para la sustentación

- Portada y catálogo en escritorio y móvil.
- Ficha con fecha consultada y tarifa referencial.
- Login y panel de cada rol, con una cuenta de demostración por perfil.
- Cotización pendiente, respuesta del empleado, aceptación y reserva del cliente.
- Alta de maquinaria con foto, restricción del empleado y auditoría del administrador.
- Evidencias de Playwright y salida de compilación. Identifica el modo demostración en las capturas.

Las [capturas de la implementación](../docs/capturas/README.md) muestran las pantallas públicas y los tres paneles en modo demostración.

Las fotos y sus licencias están en la página [Nosotros](http://localhost:3000/nosotros#creditos). Inter y Barlow Condensed se distribuyen con sus archivos OFL en `src/fonts`.
