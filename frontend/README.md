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

### Catálogo conectado a Render

En modo API, `/maquinaria` consulta el listado público del backend configurado en `API_URL`. La plantilla apunta a Render y permite servir las fotos de `res.cloudinary.com` mediante `MACHINE_IMAGE_HOST`. Si ya tienes `.env.local`, actualiza esas dos variables allí y reinicia Next.js.

El catálogo consulta los filtros, las categorías y la paginación públicos de Render. La URL conserva los filtros, el orden y la página al recargar. Las tarjetas enlazan a `/maquinaria/[id]`, cuya ficha muestra los datos públicos y permite consultar disponibilidad por intervalo. En modo API, el CLIENT puede enviar una solicitud de cotización desde la ficha. Mis cotizaciones permite filtrar, paginar y abrir el detalle en modo API. El calendario mensual queda pendiente. El modo demo conserva sus propios controles.

### Acceso por correo y contraseña

Con `HEAVYMACH_MODE=api`, `API_URL=https://heavymach-backend.onrender.com/api` y `NEXTAUTH_SECRET` configurado localmente, abre [el login](http://localhost:3090/login) si usas el puerto 3090. Usa una cuenta de prueba autorizada en Render. NextAuth comprueba la sesión y el rol actual con Express. El [contrato de integración](../docs/integracion-frontend.md#acceso-por-correo-sesión-y-roles) describe los estados y las verificaciones.

### Acceso con Google

En el frontend local que usa el puerto **3090**, la URI de retorno exacta es:

```text
http://localhost:3090/api/auth/callback/google
```

1. En Google Cloud Console, abre **Google Auth platform**. Configura **Branding** y **Audience**. Si la aplicación es externa y está en pruebas, agrega las cuentas autorizadas en **Test users**.
2. En **Clients**, crea un cliente OAuth de tipo **Web application**. En **Authorized redirect URIs**, agrega la URI completa de arriba. Debe coincidir con el esquema, host, puerto y ruta usados por NextAuth.
3. En la copia de `feature/frontend`, guarda el ID y secreto en `frontend/.env.local`, un archivo ignorado por Git. Conserva o genera también un `NEXTAUTH_SECRET` como se indica en la sección anterior.

```dotenv
API_URL=http://localhost:5000/api
NEXTAUTH_URL=http://localhost:3090
NEXT_PUBLIC_APP_URL=http://localhost:3090
HEAVYMACH_MODE=api
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_AUTH_BACKEND_READY=false
```

4. Libera el puerto 3090 si allí sigue abierta la demo anterior. Desde `frontend/`, ejecuta `npm.cmd run dev -- --port 3090` y abre [el inicio de sesión](http://localhost:3090/login). Si eliges otro puerto, actualiza las dos URL locales y registra ese callback exacto en Google Cloud.

El botón queda visible y deshabilitado hasta tener las dos credenciales OAuth y confirmar que Express implementa `POST /api/auth/google` y `GET /api/auth/me`. Solo entonces establece `GOOGLE_AUTH_BACKEND_READY=true` en modo API. Consulta el [contrato de integración](../docs/integracion-frontend.md#acceso-con-google). El login por contraseña conserva su flujo y sigue disponible en la demo. Para producción configura ambos secretos OAuth en el servidor y registra el callback con el dominio HTTPS de destino.

[Crear un cliente OAuth en Google Cloud](https://developers.google.com/workspace/guides/create-credentials) · [Configurar Google en NextAuth v4](https://next-auth.js.org/providers/google)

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
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Credenciales OAuth web de Google para activar el acceso con Google. |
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
