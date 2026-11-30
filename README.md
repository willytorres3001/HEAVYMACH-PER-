# HeavyMach Perú

Sistema académico para gestión, cotización y alquiler de maquinaria pesada. El backend Node.js/Express se mantiene en `backend/`; la aplicación Next.js independiente no se incluye en este repositorio.

## Backend

Requiere Node.js 24 recomendado (Node 20+ según `engines`) y MongoDB compatible con transacciones para las operaciones comerciales. Desde PowerShell:

```powershell
cd backend
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
# Completa MONGODB_URI y JWT_SECRET localmente; no compartas ni subas .env.
npm run dev
```

API local: `http://localhost:5000/api`; health: `/api/health`; Swagger: `/api/docs`; OpenAPI: `/api/docs.json`. Pruebas: `npm test`; inspección de modelos: `npm run verify:models`. `npm run seed:demo` solo genera una previsualización. Ningún seed se ejecuta al iniciar.

## Documentación

- [Contrato API](docs/api-contract.md)
- [Integración Next.js/NextAuth](docs/frontend-integration.md)
- [Tipos de referencia TypeScript](docs/frontend-types.ts)
- [Colección Postman](docs/postman/HeavyMach-API.postman_collection.json) y [entorno local](docs/postman/HeavyMach-local.postman_environment.json)
- [Despliegue preparado para Render](docs/deployment.md)
- [Hoja de ruta y limitaciones](docs/backend-roadmap.md)

Las fases 1–15 están implementadas parcialmente o listas localmente; aún falta auditoría transaccional completa e integración MongoDB real. Existe configuración técnica para Render, pero no hay servicio ni URL pública. Atlas, Cloudinary, Vercel y publicación requieren configuración externa.
