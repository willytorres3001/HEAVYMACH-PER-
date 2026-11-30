# Integración con Next.js y NextAuth

Este documento es el contrato de integración; el frontend no se modifica ni se considera validado contra la aplicación real.

## URL y variables

En el backend local la base es `http://localhost:5000/api`. En Next.js guarda `HEAVYMACH_API_URL` como variable de servidor (`http://localhost:5000/api` local y la URL HTTPS del backend publicado en producción). No uses `NEXT_PUBLIC_` para secretos. `NEXTAUTH_SECRET` es independiente de `JWT_SECRET` y nunca se comparte con el backend.

Configura `FRONTEND_URL` con el origen principal del frontend y `FRONTEND_URLS` con orígenes adicionales separados por comas. El backend permite exactamente esos orígenes y solicitudes sin `Origin` (SSR/CLI); no admite wildcard.

## Inicio de sesión

El Credentials Provider llama `POST /auth/login` con `{ "email": "...", "password": "..." }`. La respuesta exitosa contiene `data.accessToken`, `data.expiresIn` y `data.user`. Conserva el access token en el callback/sesión de NextAuth del lado servidor; no lo guardes en `localStorage` ni incluyas `JWT_SECRET` en el cliente.

Para rutas protegidas del backend envía `Authorization: Bearer <accessToken>`. La sesión frontend y sus roles son datos de interfaz: el backend consulta estado/rol actual y aplica permisos en cada solicitud. Maneja `401` renovando la autenticación; `403` indica identidad válida sin permiso. Tras cambio de contraseña exige nuevo login. `GET /auth/me` permite consultar identidad actual. Logout de NextAuth elimina la sesión frontend, pero el JWT emitido sigue válido hasta expirar salvo cambio de contraseña/desactivación; no existe revocación individual.

## Peticiones, listas y descargas

- JSON: solicita y procesa el sobre `{ success, message, data }`; los errores incluyen `message` y opcionalmente `errors`.
- Listas: usa `pagination.page`, `limit`, `total` y `totalPages` y envía filtros permitidos descritos en [api-contract.md](api-contract.md).
- Fechas de negocio: `YYYY-MM-DD`, America/Lima; el extremo final de intervalos comerciales es excluido.
- Importes: PEN en soles en DTO; se almacenan como céntimos.
- Imágenes: el servidor autenticado sube `FormData` con campo `image` a `/uploads/images`; no fijes manualmente el boundary de multipart. Guarda la URL devuelta en `Machine.images` usando la operación de maquinaria. Cloudinary permite configurar dominios en `images.remotePatterns` de Next.js, con hostname específico del cloud, nunca `*`.
- CSV: pide `/reports/.../export` como `blob`, conserva `Content-Disposition` y crea una descarga temporal en navegador. Las rutas financieras son solo ADMIN.

## SSR y CSR

En Server Components, Route Handlers o server actions, lee token desde la sesión del servidor y realiza la llamada al backend desde el servidor. Para CSR, usa un endpoint proxy propio de Next.js que recupere la sesión y adjunte el token; no expongas credenciales ni registres Authorization en logs. Evita duplicar reglas de autorización: el backend es la autoridad.

## Tipos de referencia

Consulta [frontend-types.ts](frontend-types.ts). Son DTO de referencia basados en serializadores backend y deben revisarse junto a OpenAPI cuando cambie el contrato.
