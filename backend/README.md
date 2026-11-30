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
- `npm run seed:demo`: preview por defecto. Aplicar requiere `--apply`, `SEED_DEMO_CONFIRM=HEAVYMACH-DEMO-ONLY`, base URI `heavymach_db`; opcionalmente `DEMO_USERS_JSON` con seis cuentas `.test` (1 ADMIN, 2 STAFF, 3 CLIENT), contraseñas distintas. Solo crea cuentas/categorías/máquinas ausentes (hasta 8/16), no edita ni reactiva documentos existentes y no crea historial comercial. Nunca se ejecutó aquí. Usa `images: []`; el frontend debe mostrar placeholders.
- `npm run generate:postman`: regenera la colección y entorno desde OpenAPI.

No ejecutes seeds contra una base compartida sin revisar URI y confirmación. No hay seeds en el arranque.

## Seguridad y documentación

`/api/docs` y `/api/docs.json` se configuran con `SWAGGER_ENABLED`; se recomienda desactivar en producción pública. CORS permite exactamente `FRONTEND_URL` y `FRONTEND_URLS` (separados por coma). En producción Express confía en un salto de proxy. JWT es HS256 con issuer/audience; `tokenVersion` invalida tokens anteriores tras el cambio de contraseña.

Cloudinary es opcional para arrancar. Las credenciales viven únicamente en variables de entorno. Uploads usan multer memory storage, firma de archivo y limitación de tamaño; Mongo guarda metadatos, no bytes.

## Limitaciones verificadas

Los cambios de rol/estado de usuario y los cambios de estado de reserva guardan su auditoría en la misma sesión que la mutación. Las demás mutaciones auditadas conservan el registro posterior mediante middleware o controlador: un fallo emite `audit_write_failed` (para middleware) y no devuelve un 500 engañoso. Requieren todavía migrar a auditoría transaccional la aceptación de cotización, creación/conversión de reserva y operaciones de mantenimiento/maquinaria; no existe outbox/retry.

Las pruebas comunes usan dobles. La suite opcional comprueba índice único y rollback básico en una base aislada, pero aún no implementa los escenarios de concurrencia comercial descritos en el cierre. `MONGODB_TEST_URI` no estaba disponible, por lo que no se probó MongoDB real. No se ejecutaron Atlas, Cloudinary, Render ni Vercel.

Ver [contrato API](../docs/api-contract.md), [integración frontend](../docs/frontend-integration.md), [despliegue](../docs/deployment.md) y [roadmap](../docs/backend-roadmap.md).
