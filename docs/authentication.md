# Autenticación y seguridad

## Arquitectura

```mermaid
sequenceDiagram
  participant C as Cliente / NextAuth
  participant A as Express Auth API
  participant D as MongoDB
  C->>A: POST /api/auth/login (email + password)
  A->>D: Busca usuario incluyendo password
  D-->>A: Usuario y hash bcrypt
  A->>A: Compara contraseña y valida cuenta activa
  A->>D: Guarda lastLogin
  A->>A: Firma access token HS256
  A-->>C: accessToken, expiresIn y usuario público
  C->>A: GET /api/auth/me con Bearer token
  A->>A: Verifica firma, exp, iss, aud, sub
  A->>D: Consulta usuario actual y estado
  A-->>C: Perfil seguro
```

Rutas, controladores, servicios, esquemas Zod y middlewares se mantienen en sus capas. El servicio de autenticación es el único flujo implementado que crea usuarios; `User.create()` directo no cifra automáticamente. Toda futura creación/cambio debe llamar `hashPassword` desde un servicio y persistir el resultado. No hay hook de hashing, para evitar doble hashing y mantener una sola responsabilidad.

## Passwords

`bcryptjs` usa operaciones asíncronas, 12 rounds por defecto (configurables entre 8 y 14), mínimo 8 caracteres y máximo 72 bytes UTF-8. No recorta ni normaliza la contraseña. El hash no se devuelve ni se adjunta a `req.user`. El modelo conserva `select: false`, pero una proyección explícita puede leerlo y debe limitarse a autenticación.

## JWT

`jsonwebtoken` firma exclusivamente HS256. `sub` contiene el ObjectId y se validan `exp`, `iss`, `aud`. El token solo incluye datos mínimos (rol como claim informativo); cada solicitud protegida consulta MongoDB para estado y rol actuales. El JWT está firmado, no cifrado. `expiresIn` refleja `JWT_EXPIRES_IN`. No hay refresh tokens ni blacklist.

Variables: `JWT_SECRET` aleatorio de al menos 32 bytes, `JWT_EXPIRES_IN`, `JWT_ISSUER`, `JWT_AUDIENCE`, `BCRYPT_ROUNDS`. No hay secreto predeterminado fuera de test. Genera un secreto local con:

```powershell
node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
```

Guárdalo solo en `backend/.env` o el gestor de secretos del despliegue. No se imprime ni comparte con NextAuth.

## Endpoints y errores

- `POST /api/auth/register`: campos permitidos, email normalizado, crea CLIENT activo, HTTP 201, sin token. Zod estricto rechaza `role`, `active` y campos internos. Duplicado responde 409 incluso ante carrera del índice; revela existencia y se acepta para el prototipo académico.
- `POST /api/auth/login`: credenciales incorrectas usan mismo 401 y mensaje genérico. Se compara con hash ficticio si el usuario no existe para reducir diferencias evidentes de tiempo. Cuenta inactiva responde 403.
- `GET /api/auth/me`: requiere `Authorization: Bearer <token>`, no acepta ID proporcionado por el cliente.

Login guarda `lastLogin`. Cada ruta protegida revisa existencia y estado actual, así que una cuenta borrada/inactiva deja de acceder. Un cambio de contraseña debe escribir `passwordChangedAt`; se invalidan tokens con `iat` en o antes del segundo de cambio. Por la precisión de un segundo, una sesión emitida en ese mismo segundo también deberá esperar al siguiente segundo y volver a iniciar sesión.

`authenticate` verifica bearer, firma, expiración, issuer, audience y subject, consulta el usuario y adjunta una proyección segura. Errores JWT son 401 genéricos; fallos inesperados de MongoDB pasan al middleware global como 500. `authorizeRoles('ADMIN')` acepta uno o varios roles; sin identidad devuelve 401 y rol insuficiente 403. `authorizePermission()` reutiliza `constants/permissions.js`.

## Rate limiting

Login: 10 solicitudes/IP por 15 minutos (`AUTH_LOGIN_LIMIT`, `AUTH_LOGIN_WINDOW_MS`). Registro: 5/IP por hora (`AUTH_REGISTER_LIMIT`, `AUTH_REGISTER_WINDOW_MS`). Devuelven JSON 429. El store en memoria se reinicia al reiniciar y no comparte contadores entre procesos/instancias. Detrás de proxy, configura `trust proxy` según los saltos conocidos de la plataforma; no habilites confianza amplia por comodidad.

## Integración con NextAuth

Express valida, firma y autoriza. NextAuth administra la sesión y conserva el access token del lado servidor, enviándolo como Bearer. No usar localStorage ni exponer el token innecesariamente a componentes cliente. `NEXTAUTH_SECRET` y `JWT_SECRET` son independientes. Cerrar sesión borra la sesión NextAuth, pero una copia del JWT puede seguir válida hasta expirar o hasta que la cuenta se desactive/cambie contraseña. Al recibir 401 por expiración, limpiar la sesión y solicitar nuevo login. No existe refresh ni endpoint logout con revocación.

## Primer administrador

`npm.cmd run seed:admin` requiere `ADMIN_FIRST_NAME`, `ADMIN_LAST_NAME`, `ADMIN_EMAIL` en la sesión y `MONGODB_URI`/JWT settings en `.env`. Pide la contraseña con entrada oculta, usa el mismo hash, crea ADMIN activo y no altera usuarios existentes. No acepta password en argumentos. No se ejecutó durante esta fase.

```powershell
$env:ADMIN_FIRST_NAME = 'Nombre'
$env:ADMIN_LAST_NAME = 'Apellido'
$env:ADMIN_EMAIL = 'admin@example.com'
npm.cmd run seed:admin
Remove-Item Env:ADMIN_FIRST_NAME, Env:ADMIN_LAST_NAME, Env:ADMIN_EMAIL
```

Confirma entorno y URI antes de usarlo; no ensayes contra producción.

## Pruebas con Postman

Variables locales: `baseUrl` (`http://localhost:5000`), `accessToken` (vacía), `email` de prueba. No guardes tokens reales en colecciones versionadas.

1. `POST {{baseUrl}}/api/auth/register` con nombre, apellido, email y password de prueba: 201.
2. `POST {{baseUrl}}/api/auth/login`: 200; guardar `data.accessToken` localmente.
3. `GET {{baseUrl}}/api/auth/me`, `Authorization: Bearer {{accessToken}}`: 200.
4. `/me` sin token o con token alterado: 401.
5. Password incorrecta: 401 genérico.
6. Registro repetido: 409.
7. Registro incluyendo `role: ADMIN`: 422.

Registro crea datos en la base configurada. Pruebas automatizadas usan repositorios simulados y no Atlas. No se ejecutaron solicitudes manuales.

## Límites de esta fase

Sin recuperación/cambio de contraseña, OAuth, refresh, revocación individual, verificación de correo, CRUD administrativo ni integración real NextAuth. Rate limit en memoria es inicial y no distribuido. Futuros servicios deben usar listas explícitas de campos y evitar devolver documentos Mongoose directamente.

## Invalidación de access tokens

Los access JWT incluyen una versión de token. El modelo User conserva `tokenVersion` (no serializada); al cambiar contraseña se incrementa atómicamente en la misma actualización que hash y `passwordChangedAt`. La autenticación compara la versión con el usuario vigente. Esto evita la ambigüedad de timestamps JWT en segundos y permite un nuevo login inmediato; tokens legacy sin versión mantienen la comprobación histórica de `passwordChangedAt`.
