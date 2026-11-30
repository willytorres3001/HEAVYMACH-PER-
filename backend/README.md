# HeavyMach Perú — Backend

API REST inicial para el sistema de gestión, cotización y alquiler de maquinaria pesada. La Fase 1 establece la configuración y arquitectura base; los módulos funcionales se implementarán por fases.

## Tecnologías

Node.js (20 o superior), Express 5, MongoDB con Mongoose, dotenv, CORS, Helmet, Morgan, express-rate-limit, Zod y Nodemon. Las pruebas usan el runner nativo de Node y Supertest.

## Fases 7–9: cotizaciones, reservas y mantenimiento

El backend implementa solicitudes/respuestas comerciales, decisión del cliente, conversión idempotente a reserva, flujo de alquiler, solicitudes de cancelación con historial y ciclo de mantenimiento. Consulte el contrato, modelo y diccionario en `../docs/`.

Las mutaciones que compiten por disponibilidad usan transacciones MongoDB y un candado persistido por máquina. El despliegue requiere replica set o clúster compatible. La suite local no acredita concurrencia real contra Atlas; no ejecute seeds ni pruebas de negocio en una base compartida.

## Requisitos y configuración

Instala Node.js 20 o superior y npm. Copia `.env.example` como `.env` en esta carpeta y completa `MONGODB_URI` con la cadena de conexión de tu clúster MongoDB Atlas. No compartas ni subas `.env`.

En Atlas, crea un clúster, un usuario de base de datos con contraseña, permite la IP desde la que se conectará el backend y copia el URI de conexión. Sustituye usuario, contraseña y nombre de base de datos según los valores reales. No guardes estas credenciales en el repositorio.

Variables disponibles:

| Variable | Uso |
| --- | --- |
| `NODE_ENV` | `development`, `test` o `production` |
| `PORT` | Puerto HTTP; valor local predeterminado `5000` |
| `MONGODB_URI` | URI obligatoria de MongoDB |
| `FRONTEND_URL` | Origen permitido para CORS |
| `JWT_SECRET` | Secreto aleatorio de al menos 32 bytes; obligatorio fuera de `test` |
| `JWT_EXPIRES_IN` | Duración del access token, por ejemplo `1h` |
| `JWT_ISSUER` / `JWT_AUDIENCE` | Emisor y audiencia validados por JWT |
| `BCRYPT_ROUNDS` | Factor bcrypt entre 8 y 14; predeterminado 12 |
| `AUTH_LOGIN_LIMIT` / `AUTH_LOGIN_WINDOW_MS` | Límite login por IP y ventana en milisegundos |
| `AUTH_REGISTER_LIMIT` / `AUTH_REGISTER_WINDOW_MS` | Límite registro por IP y ventana en milisegundos |

## Ejecutar desde PowerShell

```powershell
cd backend
Copy-Item .env.example .env
# Edita .env y asigna MONGODB_URI antes de iniciar
npm.cmd install
npm.cmd run dev
```

Para producción local: `npm.cmd start`. Pruebas: `npm.cmd test`. El servidor valida el entorno y espera una conexión correcta con MongoDB antes de escuchar solicitudes.

Genera `JWT_SECRET` localmente sin compartirlo ni pegarlo en el repositorio:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Pega el resultado solo en el `backend/.env` local. No se imprime por la aplicación. El backend no tiene un secreto JWT predeterminado.

## Endpoints disponibles

`GET http://localhost:5000/api/health` informa la disponibilidad de la API y de MongoDB. Devuelve HTTP 200 cuando MongoDB está conectado y HTTP 503 cuando no está disponible.

- `POST /api/auth/register`: alta pública de clientes; no emite token.
- `POST /api/auth/login`: verifica bcrypt y devuelve `data.accessToken` y `data.user`.
- `GET /api/auth/me`: perfil asociado al bearer token actual.

Las fases 4–6 agregan administración de usuarios, categorías, maquinaria y consulta de disponibilidad. El contrato con detalle de métodos, filtros, roles, DTOs, errores y límites está en [`docs/api-contract.md`](../docs/api-contract.md).

Resumen de permisos:

- ADMIN gestiona usuarios, categorías y maquinaria; STAFF crea/actualiza maquinaria; CLIENT solo actualiza su perfil/contraseña.
- Categorías y máquinas activas se consultan públicamente. Un token válido ADMIN/STAFF habilita DTOs internos de maquinaria; ADMIN puede ver categorías inactivas.
- La disponibilidad es una consulta sin reserva ni garantía de exclusión futura.

Scripts locales: `npm.cmd run verify:models` inspecciona modelos; `npm.cmd run seed:categories` agrega categorías sugeridas faltantes por slug. El seed necesita conexión configurada y no se ejecuta automáticamente; verifica cuidadosamente el entorno antes de usarlo.

El access token se firma con HS256 y se vuelve a validar contra la cuenta actual en cada ruta protegida. Desactivar una cuenta bloquea su token inmediatamente; cambiar contraseña invalida tokens previos según su claim `iat`. No hay refresh token ni revocación individual: cerrar sesión en NextAuth elimina la sesión del cliente, pero una copia del JWT puede vivir hasta que expire.

El frontend NextAuth debe intercambiar credenciales con el backend y conservar `accessToken` en su sesión del lado servidor. No se recomienda `localStorage` ni exponer el token a componentes cliente. `NEXTAUTH_SECRET` y `JWT_SECRET` son independientes.

Rate limit inicial: login 10 intentos por IP cada 15 minutos; registro 5 por IP cada hora. Usa memoria local y cada instancia mantiene contadores separados. En un proxy como Render, configura `trust proxy` solo con el número de saltos conocido de la plataforma; no confíes indiscriminadamente en `X-Forwarded-For`.

Pruebas locales: `npm.cmd test`. Crear un administrador manualmente: establece `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME` y `ADMIN_EMAIL` en la sesión PowerShell, luego ejecuta `npm.cmd run seed:admin`; el script pide la contraseña sin mostrarla y no cambia cuentas existentes. No se ejecuta automáticamente.

## Arquitectura

El backend es un monolito modular con capas de rutas, controladores, servicios, modelos, validadores, configuración, middleware y utilidades. `app.js` configura Express sin abrir conexiones; `server.js` valida el entorno, conecta MongoDB y administra el ciclo de vida HTTP. El modelo `IntegrityLock` y transacciones serializan el último ADMIN activo y los cambios de categoría/maquinaria activa; se requiere MongoDB replica set o clúster compatible con transacciones.

## Roles previstos

ADMIN, STAFF y CLIENT son roles autenticados. El registro público solo crea CLIENT. La autorización revisa el rol actual almacenado en MongoDB.

## Estado actual

Fases 1–6: configuración, modelos, autenticación JWT, gestión de usuarios, categorías, maquinaria y consulta de disponibilidad implementados localmente. La auditoría real, cotizaciones, reservas, mantenimiento completo y fases posteriores siguen pendientes. Las pruebas automatizadas usan mocks; no verifican concurrencia real ni requieren Atlas.

## Dashboard, reportes y almacenamiento

El dashboard usa agregaciones y separa métricas actuales de métricas por período. El dashboard CLIENT limita las consultas a la identidad autenticada. Las cifras financieras son importes de reservas/costos registrados, no pagos, facturación ni utilidad neta. Los reportes aplican rangos acotados y CSV limita exportaciones a 5000 filas.

Las imágenes se suben a Cloudinary mediante `POST /api/uploads/images`, campo multipart `image`. Configura `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`; son opcionales para iniciar el backend. `UPLOAD_MAX_SIZE_MB` tiene default 5 y máximo 10. No se hacen llamadas reales al proveedor durante pruebas.

## Auditoría y pruebas

Las mutaciones auditadas guardan solo campos permitidos; errores de escritura de auditoría se propagan como error aunque la mutación de negocio ya haya terminado. Por eso la auditoría de ruta no es atómica con las transacciones previas y debe reconciliarse operacionalmente. Los registros no tienen endpoints de edición/borrado, pero eso no equivale a inmutabilidad de base de datos.

Ejecuta `npm test` y `npm audit` desde esta carpeta. Las pruebas con dobles de servicios y Cloudinary no prueban concurrencia real ni sustituyen una suite de integración sobre un replica set MongoDB aislado.
