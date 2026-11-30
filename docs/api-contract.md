# Contrato inicial de API

## Convenciones

- Rutas bajo `/api`, nombres ingleses, sustantivos plurales.
- Éxito: `{ "success": true, "message": "Operación realizada correctamente", "data": {} }`.
- Error: `{ "success": false, "message": "...", "errors": { "campo": ["detalle"] } }` cuando haya validaciones.
- Paginación: `{ "page": 1, "limit": 20, "total": 0, "totalPages": 0 }` dentro de `pagination`.
- Importes públicos PEN en soles; fechas comerciales `YYYY-MM-DD` en America/Lima; timestamps ISO 8601 UTC.

## Implementado

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/api/health` | Estado API y conexión MongoDB sin datos sensibles | 200 disponible, 503 desconectada |

Los DTO de negocio y endpoints siguientes son planificados, no implementados.

## DTO previstos

- **User propio:** `_id`, `firstName`, `lastName`, `email`, `phone`, `role`, `active`, `companyName`, `documentType`, `documentNumber`, `createdAt`, `updatedAt`. No incluye password ni passwordChangedAt. GUEST no se persiste.
- **Category:** `_id`, `name`, `slug`, `description`, `image`, `active`, `createdAt`, `updatedAt`.
- **Machine catálogo:** `_id`, `code`, `name`, `categoryId`, `brand`, `model`, `year`, `powerHP`, `operatingWeight`, `dailyRate`, `location`, `description`, `images`, `operationalStatus`, `featured`. DTO administrativo añade `serialNumber`, `hourMeter`, `active`, `createdBy`, `updatedBy`, `createdAt`, `updatedAt`. Catálogo público no muestra serie ni horómetro. `dailyRate` va en soles, nunca `dailyRateCents`.
- **Quote:** `_id`, `code`, `userId`, `machineId`, `startDate`, `endDate`, `rentalDays`, `projectLocation`, `workType`, `dailyHours`, `estimatedTotal`, `finalTotal`, `currency`, `status`, `validUntil`.
- **Reservation:** `_id`, `code`, `quoteId`, `userId`, `machineId`, `startDate`, `endDate`, `rentalDays`, `total`, `currency`, `status`.
- **Maintenance:** `_id`, `code`, `machineId`, `type`, `startDate`, `endDate`, `description`, `cost`, `currency`, `status`.

### Ejemplos

```json
{"_id":"...","name":"Excavadoras","slug":"excavadoras","description":"Equipos hidráulicos","active":true}
```

```json
{"_id":"...","code":"HM-001","name":"Excavadora hidráulica","categoryId":"...","brand":"Marca","model":"X1","year":2025,"powerHP":180,"operatingWeight":20.5,"dailyRate":1200,"currency":"PEN","location":"Lima","description":"Movimiento de tierras","images":[],"operationalStatus":"OPERATIONAL","featured":true}
```

```json
{"_id":"...","code":"COT-2026-001","startDate":"2026-12-05","endDate":"2026-12-08","rentalDays":3,"estimatedTotal":3600,"finalTotal":3600,"currency":"PEN","status":"QUOTED"}
```

```json
{"_id":"...","code":"RES-2026-001","startDate":"2026-12-05","endDate":"2026-12-08","rentalDays":3,"total":3600,"currency":"PEN","status":"CONFIRMED"}
```

```json
{"_id":"...","code":"MAN-2026-001","type":"PREVENTIVE","startDate":"2026-12-05","endDate":"2026-12-06","description":"Servicio programado","cost":450,"currency":"PEN","status":"SCHEDULED"}
```

## Estados

| Estados | Etiquetas en español |
|---|---|
| OPERATIONAL / MAINTENANCE / OUT_OF_SERVICE | Operativa / En mantenimiento / Fuera de servicio |
| PENDING / QUOTED / ACCEPTED / REJECTED / CANCELLED / EXPIRED | Pendiente / Cotizada / Aceptada / Rechazada / Cancelada / Vencida |
| PENDING / CONFIRMED / IN_PROGRESS / COMPLETED / CANCELLED | Pendiente / Confirmada / En curso / Completada / Cancelada |
| PREVENTIVE / CORRECTIVE | Preventivo / Correctivo |
| SCHEDULED / IN_PROGRESS / COMPLETED / CANCELLED | Programado / En curso / Completado / Cancelado |

ADMIN administra usuarios, roles y recursos, reportes, auditoría y configuración. STAFF gestiona maquinaria, cotizaciones, reservas y mantenimiento, consulta categorías y reportes operativos. CLIENT gestiona perfil, cotizaciones y reservas propias. Visitantes consultan catálogo. El CRUD administrativo y los módulos de negocio siguen pendientes.

## Autenticación (implementada)

| Método | Ruta | Acceso | Resultado |
|---|---|---|---|
| POST | `/api/auth/register` | Público | 201, crea CLIENT activo; no entrega token |
| POST | `/api/auth/login` | Público | 200, devuelve access token y usuario seguro |
| GET | `/api/auth/me` | Bearer JWT | 200, usuario autenticado actual |

Registro acepta `firstName`, `lastName`, `email`, `password` y opcionalmente `phone`, `companyName`, `documentType`, `documentNumber`. Rechaza propiedades adicionales (incluidos `role` y `active`), normaliza email y requiere password de 8 a 72 bytes UTF-8. El rol asignado siempre es CLIENT.

Login recibe email y password. En éxito: `data: { "accessToken": "<JWT>", "tokenType": "Bearer", "expiresIn": 3600, "user": { "_id": "...", "firstName": "Luis", "lastName": "Garcia", "email": "cliente@example.com", "role": "CLIENT", "active": true } }`. `expiresIn` depende de `JWT_EXPIRES_IN`; 3600 ejemplifica `1h`. Credenciales incorrectas comparten HTTP 401 y mensaje. Cuenta inactiva responde 403.

`/me` requiere `Authorization: Bearer <accessToken>` y no acepta ID del cliente. Token ausente/inválido/expirado o usuario inactivo: 401. Rol insuficiente en rutas futuras: 403. Registro duplicado: 409 (revela existencia; decisión aceptada para el prototipo). Rate limit excedido: 429. Errores Zod: 422 con `errors` como mapa de campo a mensajes.

El backend firma HS256 con `iss`, `aud`, `sub`, `iat` y `exp`; `JWT_SECRET` es independiente de `NEXTAUTH_SECRET`. NextAuth debe conservar `data.accessToken` del lado servidor; no usar localStorage como estrategia recomendada. Al expirar, limpiar sesión y solicitar login; no existe refresh ni revocación individual.
