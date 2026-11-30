# Contrato de API

Todas las rutas usan el prefijo `/api`. Los cuerpos JSON usan camelCase. Éxito devuelve `{ success, message, data }`; listados agregan `pagination: { page, limit, total, totalPages }`. Los errores devuelven `{ success: false, message, errors? }`. `page` predeterminado es 1, `limit` 10 y el máximo 100. Los filtros se construyen con listas permitidas; los operadores MongoDB enviados por el cliente no se aceptan.

Los montos se reciben y responden en soles PEN, y se almacenan en céntimos enteros. Fechas comerciales usan `YYYY-MM-DD`, America/Lima (UTC-05:00), con el fin del intervalo excluido. Respuestas habituales: 200, 201, 401, 403, 404, 409 y 422; errores inesperados usan 500.

## Autenticación

| Método | Ruta | Acceso | Resultado |
|---|---|---|---|
| POST | `/auth/register` | Público | Registra CLIENT activo |
| POST | `/auth/login` | Público | Devuelve Bearer JWT |
| GET | `/auth/me` | Autenticado | Identidad segura actual |

Los roles de solicitudes protegidas se consultan en MongoDB. Token inválido/inactivo: 401; rol insuficiente: 403.

## Usuarios

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| PATCH | `/users/me` | ADMIN, STAFF, CLIENT | Edita firstName, lastName, phone, companyName, documentType, documentNumber |
| PATCH | `/users/me/password` | ADMIN, STAFF, CLIENT | Verifica currentPassword y cambia a newPassword |
| GET | `/users` | ADMIN | Listado paginado |
| POST | `/users` | ADMIN | Alta ADMIN, STAFF o CLIENT; 201 |
| GET | `/users/:id` | ADMIN | Detalle administrativo |
| PATCH | `/users/:id` | ADMIN | Actualiza datos de perfil (sin email/rol/estado/contraseña) |
| PATCH | `/users/:id/role` | ADMIN | Cambia `{ "role": "STAFF" }` |
| PATCH | `/users/:id/status` | ADMIN | Cambia `{ "active": false }` |

Listado admite `search`, `role`, `active`, `page`, `limit`, `sortBy` (createdAt, firstName, lastName, email, role) y `sortOrder` (asc/desc). La búsqueda solo recorre nombre, apellido y correo. El email no se edita en estos endpoints. El perfil propio rechaza propiedades adicionales, roles y estado. Las contraseñas siguen las reglas de bcrypt (8 caracteres, máximo 72 bytes UTF-8), verifican la contraseña actual, no permiten reutilizarla y actualizan `passwordChangedAt`; el frontend debe solicitar inicio de sesión nuevamente.

Se rechaza la autodesactivación/cambio de rol propio y se conserva al menos un administrador activo. Las escrituras de rol/estado toman un candado de documento dentro de una transacción MongoDB compartida por todas las instancias.

## Categorías

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| GET | `/categories` | Público; token opcional | Categorías activas; ADMIN autenticado puede filtrar también inactivas |
| GET | `/categories/:id` | Público; token opcional | Activa públicamente; ADMIN puede consultar inactivas |
| POST | `/categories` | ADMIN | Crea categoría, 201 |
| PUT | `/categories/:id` | ADMIN | Actualiza nombre, descripción, imagen o estado |
| DELETE | `/categories/:id` | ADMIN | Baja lógica (`active=false`) |

El listado acepta `search`, `page`, `limit`, `sortBy` (name, slug, createdAt) y `sortOrder`; solo ADMIN puede filtrar `active`. Los slugs se generan del nombre, se normalizan sin acentos y se regeneran si cambia el nombre. Una colisión devuelve 409. No se puede desactivar una categoría con máquinas activas; una transacción serializa esa comprobación con altas/reactivaciones de máquinas. La reactivación administrativa usa `PUT /categories/:id` con `{ "active": true }`.

## Maquinaria

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| GET | `/machines` | Público; token opcional | Catálogo activo; ADMIN/STAFF autenticados reciben datos internos |
| GET | `/machines/:id` | Público; token opcional | Detalle visible; ADMIN/STAFF reciben DTO interno |
| GET | `/machines/:id/availability` | Público | Consulta intervalo y estimación |
| POST | `/machines` | ADMIN, STAFF | Crea máquina; 201 |
| PUT | `/machines/:id` | ADMIN, STAFF | Actualiza ficha |
| DELETE | `/machines/:id` | ADMIN | Baja lógica, sujeta a conflictos |

Listados admiten `search`, `categoryId`, `brand`, `location`, `operationalStatus`, `minPrice`, `maxPrice`, `featured`, `page`, `limit`, `sortBy` (dailyRate, name, year, brand, createdAt) y `sortOrder`. Solo la autenticación real de ADMIN/STAFF habilita registros inactivos e información interna; `active=false` en una solicitud pública no cambia el alcance. El catálogo público requiere categoría activa.

Creación recibe `code`, `name`, `categoryId`, `brand`, `model`, `serialNumber`, `year`, `hourMeter`, `dailyRate`, `location`, `description`, y opcionalmente `powerHP`, `operatingWeight`, `images`, `operationalStatus`, `featured`. Categoría debe estar activa; code y serialNumber son únicos. El actor se asigna desde JWT. `active` siempre inicia true. STAFF no puede controlar `featured` ni desactivar una máquina. Imágenes aceptan rutas locales o URL HTTPS; el servidor nunca las descarga. El DTO público convierte `dailyRateCents` a `dailyRate` y omite serialNumber, hourMeter, active y campos de actor.

El detalle conserva `categoryId` y añade un resumen seguro `{ _id, name, slug }` de categoría.

La baja de máquina devuelve 409 cuando existen reservas CONFIRMED/IN_PROGRESS o mantenimientos SCHEDULED/IN_PROGRESS. La reactivación administrativa se hace mediante `PUT /machines/:id` con `{ "active": true }`; no está permitida a STAFF.

### Disponibilidad

`GET /machines/:id/availability?startDate=2026-12-05&endDate=2026-12-08` requiere fechas comerciales válidas y un intervalo de al menos un día. Comprueba máquina/categoría activas, estado OPERATIONAL, reservas CONFIRMED/IN_PROGRESS y mantenimientos SCHEDULED/IN_PROGRESS. Solapamiento: `existingStart < requestedEnd && existingEnd > requestedStart`; rangos consecutivos no chocan. La respuesta incluye `available`, `rentalDays`, `dailyRate`, `estimatedRentalTotal`, `currency` y razón pública segura (`RESERVATION_CONFLICT`, `MAINTENANCE_CONFLICT`, `MACHINE_NOT_OPERATIONAL` o `null`). No revela datos de clientes. La consulta es informativa y no reserva el equipo; la exclusión transaccional de reservas corresponde a fases futuras.

## Cotizaciones

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| POST | `/quotes` | CLIENT | Crear solicitud con precio y maquinaria guardados como foto histórica |
| GET | `/quotes/me` | CLIENT | Listar cotizaciones propias |
| GET | `/quotes` | ADMIN/STAFF | Listar y filtrar solicitudes |
| GET | `/quotes/:id` | Propietario o ADMIN/STAFF | Consultar detalle |
| PATCH | `/quotes/:id/respond` | ADMIN/STAFF | Cotizar tarifa operador/transporte y vigencia |
| PATCH | `/quotes/:id/decision` | CLIENT propietario | Aceptar o rechazar |
| PATCH | `/quotes/:id/cancel` | Propietario o ADMIN/STAFF | Cancelar PENDING/QUOTED |

La tarifa diaria se copia al crear; importes se guardan en céntimos. El total comercial es días × (tarifa diaria + operador) + transporte. La vigencia vencida se trata como EXPIRED al consultar o decidir y se persiste al decidir; no depende de cron.

## Reservas y alquileres

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| POST | `/reservations` | CLIENT propietario | Crear desde cotización aceptada (idempotente por quoteId) |
| GET | `/reservations/me` | CLIENT | Listar propias |
| GET | `/reservations` | ADMIN/STAFF | Listar y filtrar |
| GET | `/reservations/:id` | Propietario o ADMIN/STAFF | Consultar detalle |
| PATCH | `/reservations/:id/status` | ADMIN/STAFF | CONFIRMED, IN_PROGRESS, COMPLETED o CANCELLED |
| POST | `/reservations/:id/cancellation-requests` | CLIENT propietario | Solicitar cancelación |
| PATCH | `/reservations/:id/cancellation-request` | ADMIN/STAFF | Rechazar solicitud pendiente |

Solo CONFIRMED puede iniciar dentro de fechas; completar recibe observaciones. Una reserva IN_PROGRESS ocupa físicamente la máquina hasta completar, aunque su fecha prevista haya pasado. El historial de solicitudes de cancelación se conserva.

## Mantenimiento

| Método | Ruta | Acceso | Función |
|---|---|---|---|
| POST | `/maintenance` | ADMIN/STAFF | Programar mantenimiento |
| GET | `/maintenance` | ADMIN/STAFF | Listar/filtrar |
| GET | `/maintenance/:id` | ADMIN/STAFF | Consultar detalle |
| PATCH | `/maintenance/:id` | ADMIN/STAFF | Editar programación o datos permitidos |
| PATCH | `/maintenance/:id/status` | ADMIN/STAFF | Iniciar, completar o cancelar |

Completar exige `operationalStatus: OPERATIONAL|OUT_OF_SERVICE`. La disponibilidad usa intervalos semiabiertos y excluye reservas PENDING. Las confirmaciones, alquileres activos y mantenimientos comparten un candado transaccional por máquina; requiere MongoDB replica set.

## Errores y privacidad

ObjectId inválido y datos de entrada inválidos: 422. Recurso invisible/inexistente: 404. Duplicados y conflictos de integridad: 409. Los serializadores excluyen contraseñas, hash, `passwordChangedAt`, `__v` y detalles internos no autorizados. No se implementa aún escritura real de AuditLog; las operaciones usan campos permitidos y actores explícitos para la fase de auditoría.

## Scripts y pruebas

- `npm.cmd test`: pruebas offline con repositorios simulados; no conecta Atlas.
- `npm.cmd run verify:models`: inspecciona modelos e índices declarados localmente.
- `npm.cmd run seed:categories`: inserta categorías iniciales faltantes por slug; omite las existentes y no las modifica/reactiva. Requiere `MONGODB_URI`; ejecutar solo manualmente tras confirmar el entorno.
- `npm.cmd run seed:admin`: crea el primer ADMIN si el correo no existe; manual.

El candado de integridad usa transacciones y requiere un replica set o clúster compatible con transacciones, como Atlas. Los tests mock no demuestran concurrencia real. La unicidad efectiva de índices y configuración de transacciones deben verificarse en el entorno de despliegue. No se ha ejecutado ningún seed en esta fase.

## Dashboard, archivos, reportes y auditoría (fases 10-12)

| Método | Ruta | Acceso | Resultado |
|---|---|---|---|
| GET | `/dashboard/stats` | ADMIN, STAFF | Indicadores actuales, conteos del período y series mensuales. `startDate` y `endDate` deben enviarse juntos; default: mes comercial actual Lima. |
| GET | `/dashboard/my` | CLIENT | Conteos y actividad reciente del usuario autenticado. |
| POST | `/uploads/images` | ADMIN, STAFF | `multipart/form-data`, campo `image`, JPEG/PNG/WebP. Devuelve asset y URL segura. |
| DELETE | `/uploads/images/:id` | ADMIN | Elimina asset propio solo si no está asociado a maquinaria. |
| GET | `/reports/operational` | ADMIN, STAFF | Resumen operativo filtrable por período, categoría, máquina y ubicación. |
| GET | `/reports/financial` | ADMIN | Importes contratados/completados/cancelados y costos de mantenimiento; no representa cobros ni utilidad. |
| GET | `/reports/reservations` | ADMIN, STAFF | Listado paginado con filtros por estado, usuario, máquina, categoría, fechas y código. |
| GET | `/reports/reservations/export` | ADMIN, STAFF | CSV UTF-8 con los filtros del reporte, máximo 5000 filas. |
| GET | `/reports/financial/export` | ADMIN | CSV financiero UTF-8, máximo 5000 filas. |
| GET | `/audit-logs` | ADMIN | Listado paginado y filtrable; orden predeterminado `createdAt` descendente. |
| GET | `/audit-logs/:id` | ADMIN | Detalle seguro de auditoría. No hay rutas de modificación o borrado. |

Los importes se suman en céntimos. El financiero atribuye confirmaciones a `confirmedAt`, alquileres en curso a `startedAt`, alquileres y mantenimientos terminados a `completedAt`, y cancelaciones a `cancelledAt`. Uso operativo cuenta días comerciales realmente transcurridos dentro del período, recortando el intervalo de alquiler a sus fechas solicitadas; no equivale a días reservados. CSV neutraliza prefijos de fórmula en textos y escapa comillas, comas y saltos de línea. STAFF nunca recibe el objeto financiero global.

Cloudinary es opcional para arrancar. Sin credenciales, la subida devuelve error controlado. La eliminación usa estados persistentes para recuperar `ACTIVE` si falla el proveedor; por ser dos sistemas separados no es atómica.

## Referencia de operación final

- Base local: `http://localhost:5000/api`.
- OpenAPI JSON: `GET /api/docs.json`; Swagger UI: `GET /api/docs`. Configuración: `SWAGGER_ENABLED=true|false`. Swagger se desactiva por defecto en producción si la variable no se establece; CSP permisiva para Swagger se aplica solo al subpath de documentación.
- API total documentada: 53 operaciones de negocio/health, más Swagger UI y JSON. Revisa `/api/docs.json` como fuente navegable de rutas.
- Exportaciones CSV responden `text/csv; charset=utf-8` y `Content-Disposition: attachment`; no usan el sobre JSON.

Consulta [frontend-integration.md](frontend-integration.md) para NextAuth y [deployment.md](deployment.md) para Render.

Los fallos de escritura audit trail posteriores a una mutación producen un log estructurado `audit_write_failed` con actor, tipo/recurso, acción, campos de respuesta permitidos y código de error; se conserva la respuesta exitosa para no comunicar falsamente que la mutación falló. Operaciones: alertar/buscar ese evento en logs del proveedor, contrastar recurso/estado con `audit_logs` y crear una incidencia de conciliación administrativa. No hay retry automático ni outbox; los logs pueden expirar según retención del host. La auditoría en la misma sesión transaccional para todas las mutaciones críticas sigue pendiente.
