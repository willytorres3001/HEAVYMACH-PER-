# HeavyMach Perú — Backend

API REST modular para gestión, cotizaciones y alquiler de maquinaria. Node.js 20+ (Node 24 recomendado), Express 5, Mongoose, Zod y JWT. Las pruebas usan el runner nativo de Node y Supertest.

## Local

```powershell
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Configura MONGODB_URI y JWT_SECRET en .env local
npm run dev
```

La API escucha en `PORT` (default 5000) y enlaza `0.0.0.0`. MongoDB debe soportar transacciones para flujos de integridad. El health check `/api/health` responde 503 cuando MongoDB no está conectado.

## Scripts

- `npm test`: suite local; la prueba real MongoDB queda omitida si falta `MONGODB_TEST_URI`.
- `npm run test:integration`: suite aislada opcional, solo acepta bases `heavymach_test` o `heavymach_test_<suffix>` y requiere `NODE_ENV=test`.
- `npm run verify:models`: modelos e índices declarados, sin sincronizar índices en Atlas.
- `npm run seed:admin`, `npm run seed:categories`: scripts manuales existentes.
- `npm run seed:demo`: preview por defecto. La aplicación requiere las seis cuentas privadas `.test` (1 ADMIN, 2 STAFF y 3 CLIENT), `--apply`, `SEED_DEMO_CONFIRM=HEAVYMACH-DEMO-ONLY` y un URI de `heavymach_db`. Crea categorías, máquinas, cotizaciones, reservas y mantenimientos que falten por código estable; omite códigos existentes y conflictos de integridad sin editar ni reactivar datos. No borra datos. Nunca se ejecutó aquí. Las máquinas usan `images: []`; el frontend debe mostrar placeholders.
- `npm.cmd run seed:images`: preview por defecto; aplica imágenes a las máquinas `DEMO-` de la API publicada solo con `-- --apply --confirm`. No se conecta a MongoDB ni usa credenciales Cloudinary.

### Seed comercial de demostración

El escenario previsto contiene 8 categorías, 16 máquinas, 12 cotizaciones, 6 reservas y 6 mantenimientos. También crea una cuenta de cada usuario requerido solo cuando se proporcionan sus credenciales. Para generar cotizaciones, reservas y mantenimientos se necesitan las 6 cuentas activas con los roles esperados y las 16 máquinas de demostración activas. Si faltan o hay conflictos con alquileres/mantenimientos existentes, el script informa y omite los registros comerciales afectados. Las tarifas y costos son ficticios, en PEN y no representan una oferta comercial.

Previsualiza sin conexión ni escrituras:

```powershell
npm.cmd run seed:demo
```

Para aplicar en PowerShell, ejecuta este bloque interactivo desde `backend`. Los correos son ficticios; cada contraseña se captura como SecureString, nunca forma parte de los comandos ni se escribe a un archivo. El JSON solo vive en el entorno del proceso hijo y se limpia al terminar:

```powershell
function Read-DemoPassword([string]$Label) {
  $secure = Read-Host "Contraseña para $Label" -AsSecureString
  $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
  try { [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) }
  finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr); $secure.Dispose() }
}

$accounts = @(
  @{ email = 'admin.demo@heavymach.test'; firstName = 'Admin'; lastName = 'Demo'; role = 'ADMIN' },
  @{ email = 'staff1.demo@heavymach.test'; firstName = 'Staff'; lastName = 'Demo Uno'; role = 'STAFF' },
  @{ email = 'staff2.demo@heavymach.test'; firstName = 'Staff'; lastName = 'Demo Dos'; role = 'STAFF' },
  @{ email = 'cliente1.demo@heavymach.test'; firstName = 'Cliente'; lastName = 'Demo Uno'; role = 'CLIENT' },
  @{ email = 'cliente2.demo@heavymach.test'; firstName = 'Cliente'; lastName = 'Demo Dos'; role = 'CLIENT' },
  @{ email = 'cliente3.demo@heavymach.test'; firstName = 'Cliente'; lastName = 'Demo Tres'; role = 'CLIENT' }
)

try {
  foreach ($account in $accounts) { $account.password = Read-DemoPassword $account.email }
  $env:DEMO_USERS_JSON = ConvertTo-Json -InputObject $accounts -Compress
  $env:SEED_DEMO_CONFIRM = 'HEAVYMACH-DEMO-ONLY'
  npm.cmd run seed:demo -- --apply
  if ($LASTEXITCODE -ne 0) { throw "Seed falló con código $LASTEXITCODE" }
}
finally {
  Remove-Item Env:DEMO_USERS_JSON -ErrorAction SilentlyContinue
  Remove-Item Env:SEED_DEMO_CONFIRM -ErrorAction SilentlyContinue
  foreach ($account in $accounts) { $account.password = $null }
  $accounts = $null
}
```

Antes de aplicar, asegúrate de que `MONGODB_URI` apunte a la base objetivo aprobada `heavymach_db`; el script valida ese nombre, exige confirmación y bloquea producción por defecto. No pongas el URI ni contraseñas directamente en el historial de PowerShell.

### Fotografías de máquinas demo en Cloudinary

Coloca tus archivos locales en `backend/demo-images/` (esta carpeta está ignorada por Git). Se admite una imagen por categoría con extensión `.jpg`, `.jpeg`, `.png` o `.webp`, máximo 5 MiB cada una:

| Archivo base | Categoría DEMO |
| --- | --- |
| `excavadora` | excavadoras |
| `retroexcavadora` | retroexcavadoras |
| `cargador-frontal` | cargadores frontales |
| `bulldozer` | bulldozers |
| `motoniveladora` | motoniveladoras |
| `rodillo` | rodillos compactadores |
| `grua` | grúas |
| `minicargador` | minicargadores |

Desde PowerShell, cambia a `backend` y previsualiza. La vista consulta la API, muestra archivos faltantes y no pide contraseña ni escribe en la API:

```powershell
Set-Location C:\Users\Willy\Documents\GitHub\HEAVYMACH-PER-\backend
npm.cmd run seed:images
```

Para aplicar, usa el comando interactivo siguiente. Escribe el correo del administrador DEMO cuando se solicite y la contraseña en el prompt sin eco; no pases secretos como argumentos o variables, y no se guardan en el manifiesto. La confirmación `--apply --confirm` es obligatoria:

```powershell
npm.cmd run seed:images -- --apply --confirm
```

La carga usa login y rutas de la API de Render. Solo acepta rol `ADMIN`, lee todas las páginas y solo selecciona códigos `DEMO-`. Mantiene las imágenes existentes, agrega la URL segura retornada por Cloudinary y confirma cada asociación con otro GET. No cambia otros campos. El archivo `backend/demo-images/.seed-demo-images.json` conserva únicamente huellas y resultado de carga para que una nueva ejecución no suba otra vez la misma fotografía. Si el proceso pierde la respuesta de una subida, registra un estado incierto y bloquea reintentos; comprueba primero Cloudinary antes de resolver manualmente ese estado. No borres el manifiesto durante una recuperación. La subida remota real debe ejecutarse desde tu equipo y no se ejecutó durante el desarrollo.
- `npm run generate:postman`: regenera la colección y entorno desde OpenAPI.

No ejecutes seeds contra una base compartida sin revisar URI y confirmación. No hay seeds en el arranque.

## Seguridad y documentación

`/api/docs` y `/api/docs.json` se configuran con `SWAGGER_ENABLED`; se recomienda desactivar en producción pública. CORS permite exactamente `FRONTEND_URL` y `FRONTEND_URLS` (separados por coma). En producción Express confía en un salto de proxy. JWT es HS256 con issuer/audience; `tokenVersion` invalida tokens anteriores tras el cambio de contraseña.

Cloudinary es opcional para arrancar. Las credenciales viven únicamente en variables de entorno. Uploads usan multer memory storage, firma de archivo y limitación de tamaño; Mongo guarda metadatos, no bytes.

## Limitaciones verificadas

Los cambios de rol/estado de usuario y los cambios de estado de reserva guardan su auditoría en la misma sesión que la mutación. Las demás mutaciones auditadas conservan el registro posterior mediante middleware o controlador: un fallo emite `audit_write_failed` (para middleware) y no devuelve un 500 engañoso. Requieren todavía migrar a auditoría transaccional la aceptación de cotización, creación/conversión de reserva y operaciones de mantenimiento/maquinaria; no existe outbox/retry.

Las pruebas comunes usan dobles. La suite opcional comprueba índice único y rollback básico en una base aislada, pero aún no implementa los escenarios de concurrencia comercial descritos en el cierre. `MONGODB_TEST_URI` no estaba disponible, por lo que no se probó MongoDB real. No se ejecutaron Atlas, Cloudinary, Render ni Vercel.

Ver [contrato API](../docs/api-contract.md), [integración frontend](../docs/frontend-integration.md), [despliegue](../docs/deployment.md) y [roadmap](../docs/backend-roadmap.md).
