# Contrato inicial de API

## Convenciones

- Los endpoints de negocio usan el prefijo `/api`, nombres en inglés y sustantivos plurales.
- Respuesta exitosa: `{ "success": true, "message": "...", "data": {} }`.
- Respuesta de error: `{ "success": false, "message": "..." }`; los errores de validación pueden incluir `errors`.
- Para colecciones paginadas se añade `pagination` con `page`, `limit`, `total` y `totalPages`.

## Roles previstos

ADMIN, STAFF y CLIENT se almacenarán y autorizarán en fases posteriores. Los visitantes no son un rol de base de datos. Registro, roles, autenticación y autorización todavía no tienen endpoints.

## Endpoint implementado

| Método | Ruta | Descripción | Respuestas |
| --- | --- | --- | --- |
| GET | `/api/health` | Estado de la API y conexión a MongoDB, sin datos sensibles. | 200 disponible, 503 base de datos no disponible |

## Módulos pendientes

Usuarios y autenticación, categorías, maquinaria, cotizaciones, reservas, alquileres, mantenimientos, estadísticas, archivos, reportes, auditoría y configuración todavía no están implementados.
