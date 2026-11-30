# Preparación y despliegue en Render

La preparación técnica está en `render.yaml`. No hay un despliegue publicado ni se han ingresado credenciales en Render. La configuración no fija un plan de pago. Render admite Blueprints, `rootDir`, build/start commands y `healthCheckPath`; el proceso debe escuchar en `0.0.0.0` y en el `PORT` provisto por la plataforma. Consulte [Blueprint YAML](https://render.com/docs/blueprint-spec), [health checks](https://render.com/docs/health-checks) y [web services](https://render.com/docs/web-services).

## Configuración externa necesaria

1. En Render crea/importa un Blueprint desde el repositorio y revisa el diff propuesto antes de aplicar.
2. Revisa `rootDir: backend`, build `npm ci`, start `npm start` y health `/api/health`.
3. Elige rama y plan en el dashboard; ningún plan se elige automáticamente por esta configuración.
4. En variables del servicio añade `MONGODB_URI` de la base de aplicación con red restringida al origen de egreso estable/privado disponible para el plan. Evita permitir todas las IP (`0.0.0.0/0`) como configuración habitual; confirma opciones de egreso de Render vigentes y limita Atlas a esas direcciones cuando el plan lo permita.
5. Proporciona `JWT_SECRET` aleatorio de al menos 32 bytes, `FRONTEND_URL` con el origin de Vercel y variables Cloudinary solo si se habilitarán uploads. Mantén `SWAGGER_ENABLED=false` por defecto en producción.
6. Configura el origin de backend en variables del proyecto Vercel del frontend y, si procede, imágenes remotas Cloudinary en `next.config`.
7. Tras el deploy verifica logs, `/api/health` (200 con Mongo conectado) y login desde el frontend. No ejecutes seeds como parte del build o arranque.

`render.yaml` deja secretos marcados `sync: false`; Render los solicita durante la configuración. Nunca copies `.env` a Git. CORS permite `FRONTEND_URL` y la lista `FRONTEND_URLS` separada por comas. Trust proxy se limita a un salto en producción para el proxy de plataforma.

## Fallos frecuentes

- **Health 503:** revisa conectividad Atlas, nombre de base, credenciales codificadas en URI y allowlist de red; la respuesta no revela el URI.
- **Error de arranque por variables:** compara con `backend/.env.example`; no añadas espacios o comillas a secretos salvo requerimiento del proveedor.
- **CORS:** define exactamente el origin (esquema y host, sin path) en `FRONTEND_URL`.
- **Upload deshabilitado:** configura Cloudinary en el entorno del backend y vuelve a desplegar.
- **Cierre de instancia:** el servidor procesa SIGTERM, detiene HTTP y cierra Mongoose.

Las acciones en Render/Vercel/Atlas requieren la intervención de quien administra esos servicios. Este repositorio no contiene tokens para operar esas cuentas.
