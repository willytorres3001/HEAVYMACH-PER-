# Contrato inicial de API

## Convenciones

- Rutas bajo `/api`, nombres ingleses, sustantivos plurales.
- Éxito: `{ "success": true, "message": "Operación realizada correctamente", "data": {} }`.
- Error: `{ "success": false, "message": "...", "errors": [] }` cuando haya validaciones.
- Paginación: `{ "page": 1, "limit": 20, "total": 0, "totalPages": 0 }` dentro de `pagination`.
- Importes públicos PEN en soles; fechas comerciales `YYYY-MM-DD` en America/Lima; timestamps ISO 8601 UTC.

## Implementado

| Método | Ruta | Descripción | Respuestas |
|---|---|---|---|
| GET | `/api/health` | Estado API y conexión MongoDB sin datos sensibles | 200 disponible, 503 desconectada |

Todos los DTO y endpoints siguientes son planificados, no implementados.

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

ADMIN administra usuarios, roles y recursos, reportes, auditoría y configuración. STAFF gestiona maquinaria, cotizaciones, reservas y mantenimiento, consulta categorías y reportes operativos. CLIENT gestiona perfil, cotizaciones y reservas propias. Visitantes consultan catálogo. Autenticación y permisos aún no están implementados. El frontend puede continuar usando datos simulados con estos nombres.
