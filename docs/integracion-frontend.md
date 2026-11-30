# Integración del frontend con Express

La especificación se encontró inicialmente en la raíz. Se conservó el archivo original y se copió a `docs/especificacion-frontend.txt`. El [contrato inicial](api-contract.md) describe la base de Express y MongoDB presente en esta rama. El servidor publicado en Render tiene un contrato más reciente. La integración verificada cubre el listado y la ficha pública de maquinaria.

## Adaptadores y seguridad

- `frontend/src/services/server.ts` selecciona explícitamente demo o API. El modo API usa Fetch contra la URL de servidor configurada. La indisponibilidad de Express devuelve 503. Las solicitudes privadas usan `no-store`.
- `CredentialsProvider` llama a `POST /auth/login`. El BFF no expone esa ruta de Express. NextAuth conserva el token en su JWT de sesión cifrado y cookie HttpOnly. `/api/auth/session` expone una proyección de identidad. `GET /auth/me` se vuelve a consultar para comprobar bloqueo y rol. Un JWT real debe incluir `exp`. Al expirar se solicita login.
- Los layouts requieren sesión y permiso. El BFF aplica una lista por método y ruta, valida origen en mutaciones, reenvía `Authorization: Bearer` y conserva 204 y demás errores de API. Para detalles de clientes, Express debe autorizar propiedad.
- Express debe aplicar sus permisos en cada endpoint, incluyendo transiciones, restricciones de STAFF, campos mutables, protección del último administrador y bloqueo propio. Los registros y solicitudes del cliente se resuelven usando el usuario autenticado.

## Contrato por validar

Las rutas se expresan respecto a `API_URL`, que ya incluye `/api`. Se espera JSON con `success`, `message` y `data`. Los listados usan `pagination` con `page`, `limit`, `total` y `totalPages`. Los errores de campo usan `errors: { campo: string[] }`. Los modelos esperan `_id`, referencias por ID y campos de la sección 14 de la especificación.

| Módulo | Operaciones y acuerdos pendientes |
| --- | --- |
| Salud y autenticación | El inicio por contraseña y la sesión se describen abajo. El alta de clientes se describe en la sección de registro público. La verificación de los datos de los paneles queda para otra etapa. |
| Perfil y usuarios | `PATCH /users/me` con nombres, apellidos, email y teléfono. `PATCH /users/me/password` con `currentPassword` y `newPassword`. Confirmar listados, alta STAFF, edición, `PATCH /users/:id/role` con `role`, y `PATCH /users/:id/status` con `active`. Entregar solo campos públicos del usuario. |
| Maquinaria y categorías | El contrato público verificado se describe en las secciones siguientes. Pendiente confirmar CRUD de gestión, `scope=management` para incluir inactivos tras autorización, `machineCount` y reactivación mediante PUT de categorías. |
| Cotizaciones | La creación pública autenticada se describe abajo. La lectura propia se describe abajo. Quedan pendientes el listado global, `respond`, `decision` y `cancel`. Express determina estimaciones e importes finales, vigencia y propietarios. |
| Reservas | Confirmar creación con `{quoteId}` desde una cotización aceptada, filtro por `quoteId`, listados, detalles, `status` y `cancel-request`. Para rechazar la solicitud se propone `{cancellationDecision: "REJECTED"}` en `status`. Evitar duplicados y resolver conflictos de concurrencia con 409. |
| Mantenimientos | `GET/POST /maintenances` y `PATCH /maintenances/:id`. Confirmar validación de fechas, costos y conflictos con alquileres. |
| Archivos | `POST /uploads` multipart con uno o más campos `images`, respuesta `data.urls: string[]`. El cliente actualmente valida hasta 5 archivos JPG, PNG o WebP de 2 MB cada uno. Alinear restricciones y host de almacenamiento con Express. |
| Dashboard y reportes | `GET /dashboard/stats` por rol y `GET /reports/{operational,reservations,financial}`. Contrato propuesto para gráficos: `data.indicators[{label,value,currency?}]`, `data.series[{label,value}]` y `data.activity[{label,detail}]`. Filtrar por fechas, estado, categoría y equipo. Exportar desde Express mediante `format=csv` con MIME `text/csv`. Los reportes financieros son exclusivos de ADMIN. Acordar campos separados para estimación y cobros. |
| Auditoría | `GET /audit-logs` con filtros `search`, `resource`, `startDate`, `endDate` y paginación. Confirmar `userName`, `action`, `resource`, `resourceId` y `createdAt`. |
| Configuración y contacto | `GET/PATCH /settings` espera `companyName`, `email`, `phone`, `address`. La vista informa si el servicio está indisponible. Contacto usa `CONTACT_EMAIL` como enlace real cuando se configura. |

Las fechas de alquiler se envían en `YYYY-MM-DD`. El intervalo es `[inicio, devolución)`. Los precios de maquinaria se expresan en soles. Las vistas resuelven los nombres asociados usando los IDs disponibles. Cuando un usuario no tiene permiso para consultar el directorio, se muestra el identificador del cliente.

## Acceso por correo, sesión y roles

- `POST /auth/login` es público y recibe JSON con `email` y `password`. El correo se normaliza y la contraseña se conserva tal como se escribió, con un máximo de 72 bytes UTF-8. El 200 presenta `{ success, message, data: { accessToken, tokenType: "Bearer", expiresIn, user } }`. El servicio mapea 401 a credenciales incorrectas, 403 a cuenta desactivada, 422 a datos inválidos, 429 a límite de intentos y fallos de conexión o de servidor a indisponibilidad.
- `GET /auth/me` requiere `Authorization: Bearer …`. El 200 devuelve el usuario vigente en `data`, con ID, nombre, correo, rol, estado activo y metadatos públicos. Las páginas privadas y el BFF confían en esta identidad para cada autorización. Un 401 bloquea la página o devuelve 401 en el BFF. Al consultar la sesión de NextAuth, una identidad inválida elimina la cookie. Una interrupción en Express bloquea temporalmente el acceso sin borrar la sesión y devuelve 503 en el BFF.
- El JWT de Express se guarda en el contenido cifrado de la cookie HttpOnly de NextAuth. El navegador recibe una proyección pública de identidad y la expiración, o un estado de verificación temporal sin identidad. Se usa el `exp` del JWT para cortar el acceso y limitar la expiración visible. La configuración de referencia de Express usa una hora por defecto y `expiresIn` refleja su duración efectiva. Express valida la firma y revocación. Este flujo vuelve a pedir credenciales cuando el token vence.
- ADMIN, STAFF y CLIENT llegan a `/admin/dashboard`, `/gestion/dashboard` y `/cliente/dashboard`. Un destino pedido se acepta únicamente si es una ruta interna protegida y corresponde a permisos del rol vigente. Los paneles abren en modo API con su estructura y navegación. Sus indicadores quedan para otra etapa.
- Swagger de Render respondió y los sondeos sin cuentas devolvieron 422 en login sin campos y 401 en `/auth/me` sin Bearer. El formato de éxito, los errores de credenciales y la expiración se contrastaron con el código de `origin/develop`. Los accesos correctos de los tres roles, el cambio de rol, la baja, la recuperación tras 503 y el cierre se prueban con un servidor HTTP simulado. El usuario del proyecto verificó manualmente que el login funciona con cuentas reales en Render. La duración efectiva del JWT en Render sigue pendiente de verificación.

## Registro público de clientes

`/registro` envía a Express mediante el BFF `POST /api/backend/auth/register`. Render exige `firstName`, `lastName`, `email` y `password`. Los nombres admiten de 2 a 80 caracteres y los apellidos de 2 a 100. El teléfono es opcional y admite de 7 a 20 caracteres del conjunto de dígitos, espacios, paréntesis y guiones, con un prefijo `+` opcional. La contraseña conserva su contenido y debe tener al menos 8 caracteres y como máximo 72 bytes UTF-8. Los campos opcionales de empresa y documento están disponibles en el contrato de Express. El formulario público mantiene sus campos actuales.

El BFF acepta solo los campos del formulario público que consume Express. La confirmación de contraseña y la aceptación de términos se validan en el formulario y no se envían. Express asigna `CLIENT` al crear el usuario. El 201 devuelve el usuario público sin token. El frontend confirma el alta en `/login` para que el cliente inicie sesión con sus credenciales.

El 409 de correo duplicado aparece junto al correo. Los errores de validación 422 se asocian a los campos informados. La interfaz diferencia el límite de intentos y una interrupción temporal. Swagger se consultó en Render y un cuerpo vacío devolvió 422 con los campos requeridos. Las altas automatizadas se ejecutan contra un servidor simulado. El usuario del proyecto verificó manualmente en Render el registro y el inicio de sesión con la cuenta creada.

## Listado público de maquinaria

El servicio de servidor consulta `GET /api/machines` y `GET /api/categories` sin autenticación. El catálogo usa `pagination.page`, `limit`, `total` y `totalPages` devueltos por Render. El listado público verificado usa un límite predeterminado de 10 y las categorías se recorren en lotes de hasta 100.

Los filtros de maquinaria son `search`, `categoryId`, `brand`, `location`, `operationalStatus`, `minPrice`, `maxPrice` y `featured`. La marca se compara por nombre completo sin distinguir mayúsculas. Los estados son `OPERATIONAL`, `MAINTENANCE` y `OUT_OF_SERVICE`. `featured` acepta `true` y `false`. El orden usa `sortBy` con `createdAt`, `name`, `dailyRate`, `year` o `brand`, y `sortOrder` con `asc` o `desc`.

Los filtros y el orden viajan en la URL. Aplicar filtros vuelve a la primera página y Limpiar filtros restaura el catálogo inicial. Por ejemplo, `/maquinaria?sortBy=dailyRate&sortOrder=asc&page=2` conserva el orden por tarifa al navegar. El listado público no admite filtrar por disponibilidad en un intervalo.

La respuesta verificada es `{ success, message, data, pagination }`. La tarjeta usa `_id`, `code`, `name`, `brand`, `location`, `dailyRate`, `images` y `operationalStatus`. Los registros públicos observados no incluyen `active`. Se respeta la selección que devuelve el listado público. Las fotos devueltas usan `res.cloudinary.com`. El catálogo muestra un aviso si la consulta falla y un estado vacío si `data` es un arreglo vacío.

## Solicitud de cotización

Desde la ficha, el enlace conserva `machineId`, `startDate` y `endDate` en la ruta privada. NextAuth permite retomar esa ruta interna después del login de un CLIENT. El BFF valida el rol vigente con `/auth/me` antes de invocar `POST /quotes`; Express toma la identidad del JWT.

El cuerpo estricto incluye `machineId`, `startDate`, `endDate`, `projectLocation`, `workType` y `dailyHours`. Los campos opcionales son `includeOperator`, `includeTransport` y `observations`. Los límites de texto son 2–200 caracteres para ubicación, 2–120 para tipo de trabajo y hasta 2000 para observaciones. Las horas deben ser mayores que cero y como máximo 24. El inicio debe ser desde el día comercial actual de Lima y la devolución debe ser posterior. Las fechas viajan como `YYYY-MM-DD`.

Express vuelve a verificar disponibilidad al recibir la solicitud. Un 409 muestra el conflicto y permite cambiar las fechas. El 201 devuelve la cotización pendiente en `data`; la confirmación muestra su `code` o `_id` y enlaza a la sección de cotizaciones. El envío de respuestas comerciales queda para otra etapa. Se consultó Swagger de Render y se verificó el envío con un servidor simulado. El usuario del proyecto verificó manualmente en Render que el equipo y las fechas se conservaron después del inicio de sesión y que la misma referencia apareció en la confirmación y en Mis cotizaciones.

## Mis cotizaciones

Las pantallas de lectura usan `GET /quotes/me` y `GET /quotes/{id}` con el Bearer de la sesión vigente, procesado en el servidor. Express limita ambos resultados al titular cuando el rol es CLIENT. El frontend verifica el titular antes de renderizar.

El listado conserva en la URL `search`, `status`, `machineId`, `sortBy`, `sortOrder`, `page` y `limit`. La búsqueda aplica sobre la referencia, la ubicación y el tipo de trabajo. El estado acepta `PENDING`, `QUOTED`, `ACCEPTED`, `REJECTED`, `CANCELLED` y `EXPIRED`. Los campos de orden son `createdAt`, `startDate`, `validUntil` y `status`, con `asc` o `desc`. El límite del backend es 1–100, con 10 por defecto. Los enlaces de página conservan filtros y usan `pagination` de Express. Aplicar filtros vuelve a la primera página.

La referencia enlaza al detalle. Ambos muestran el equipo resumido por Express. El detalle incluye intervalo, servicios solicitados y, cuando existe, propuesta comercial con importe definitivo, costos informados y vigencia. Los importes ausentes se muestran como tales. Las notas internas se excluyen de la vista del cliente.

Swagger de Render y los dos 401 sin Bearer se comprobaron en vivo. El usuario ya había visto una solicitud real en Mis cotizaciones al probar su creación. Los casos de lectura autenticada, paginación y acceso a una cotización ajena se verificaron con un servidor simulado.

## Ficha pública de maquinaria

Las tarjetas enlazan con `_id` a `/maquinaria/[id]`. El servidor consulta `GET /api/machines/{id}` sin token, con un identificador hexadecimal de 24 caracteres. El sobre verificado contiene `success`, `message` y `data`. El detalle añade `category.name` a los campos públicos usados en el listado. La API observada omite `active`, el número de serie y el horómetro.

La ficha distingue mediciones ausentes de un cero explícito. Muestra el peso sin unidad mientras Swagger carezca de ese dato y el diccionario de `origin/develop` indique toneladas para valores como `36900`. Las fotos usan el mismo origen permitido de Cloudinary. Se verificó también la respuesta de equipo inexistente de Render.

### Disponibilidad por intervalo

El formulario usa el BFF con `GET /api/backend/machines/{id}/availability?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`. Render permite la consulta pública y devuelve `available`, `reason`, las fechas, `rentalDays`, `dailyRate`, `estimatedRentalTotal` y `currency`. Esta vista muestra `available` y el motivo público cuando se reconoce. La devolución es el extremo excluido del intervalo y debe ser posterior al inicio. Aunque Render permite consultar intervalos históricos, el formulario de alquiler rechaza fechas pasadas según el día comercial de Lima.

La consulta solo lee datos. El resultado se borra al editar las fechas y las respuestas canceladas se descartan. El mismo intervalo puede llevarse a la solicitud de cotización. El calendario mensual queda en una etapa separada.

[Swagger publicado en Render](https://heavymach-backend.onrender.com/api/docs/)

## Acceso con Google

La copia inicial de Express incluida en esta rama solo registra `GET /api/health`. El frontend prepara un intercambio de servidor a servidor mediante `POST /api/auth/google` cuando NextAuth completa el callback OAuth de Google. El BFF del navegador mantiene su lista de rutas y no publica este intercambio. El frontend habilita el proveedor cuando las credenciales están presentes y `GOOGLE_AUTH_BACKEND_READY=true` confirma que Express implementa tanto el intercambio como `GET /api/auth/me`.

**Solicitud** `Content-Type: application/json` con `{ "idToken": "<ID token de Google>" }`. El frontend envía únicamente el ID token obtenido del callback de Google.

**Respuesta 200 esperada**

```json
{
  "success": true,
  "message": "Autenticación completada",
  "data": {
    "accessToken": "<JWT emitido por HeavyMach con exp>",
    "user": {
      "_id": "<identificador HeavyMach>",
      "firstName": "Nombre",
      "lastName": "Apellido",
      "email": "usuario@example.com",
      "role": "CLIENT",
      "active": true
    }
  }
}
```

- Validar la firma, el emisor, la audiencia contra el ID del cliente OAuth autorizado y la expiración del ID token con la biblioteca de Google. Exigir `email_verified` cuando se use el correo. Identificar la cuenta de Google por su `sub` estable.
- Vincular cuentas existentes mediante una asociación de identidades segura. Un correo coincidente por sí solo no autoriza vincular cuentas, elevar roles ni acceder a una cuenta privilegiada. Si Express admite altas nuevas mediante Google, deben crearse con rol `CLIENT`.
- Obtener `active` y el rol vigente de MongoDB. Las cuentas bloqueadas se rechazan. Tanto OAuth como contraseña usan el mismo formato de JWT de HeavyMach y el mismo `GET /api/auth/me`.
- Devolver 400 para solicitudes inválidas, 401 para identidad inválida, 403 para cuentas bloqueadas o no autorizadas, 409 si se requiere vinculación explícita y 429 o 503 cuando corresponda. Aplicar límites de uso y evitar registrar ID tokens, secretos o access tokens.
- NextAuth guarda el JWT de HeavyMach en la sesión cifrada del servidor accesible via cookie HttpOnly. El ID token de Google se usa durante el intercambio y el access token de Google se descarta. La sesión pública sigue exponiendo solo identidad y rol. La autorización de las rutas se comprueba con el usuario vigente de HeavyMach.

[Verificación de ID tokens en Google](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token)

## Evidencias por entorno

Cinco pruebas de Playwright en Chromium pasaron con el adaptador de demostración. Cubren catálogo, responsive, autenticación, roles, cotización y reserva, conflicto de fechas, imágenes, CSV y operaciones administrativas. Pasaron también lint, TypeScript con comprobación de declaraciones y el build de producción en modo API. La prueba de contrato usa el adaptador HTTP con un servidor de prueba separado y comprueba el manejo del JWT, autorización vigente, 204, 409 y 503. Ambos entornos usan datos ficticios. El adaptador persiste JSON e imágenes en disco. El listado público se verificó por separado contra la API de Render. Las operaciones privadas, la persistencia de los flujos y el despliegue del frontend en Vercel quedan por comprobar.
