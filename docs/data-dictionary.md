# Diccionario de datos

`createdAt` y `updatedAt` son automáticos salvo AuditLog, que solo tiene `createdAt`. Las referencias requieren validación en servicios.

## User — users

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| firstName / lastName | String | Sí | — | trim; 2–80 / 2–100 | — |
| email | String | Sí | — | trim, lowercase, formato; único | — |
| password | String | Sí | — | select:false; hash bcrypt generado por servicios de autenticación/usuarios | — |
| phone | String | No | — | formato telefónico | — |
| role / active | String / Boolean | Sí/No | CLIENT / true | ADMIN, STAFF, CLIENT; baja lógica | — |
| companyName | String | No | — | máximo 160 | — |
| documentType / documentNumber | String | No | — | DNI/RUC/CE; número máx. 20 | — |
| lastLogin / passwordChangedAt | Date | No | — | marcas internas | — |

## Category — categories

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| name | String | Sí | — | trim, 2–100 | — |
| slug | String | Sí | — | lowercase, slug URL, único | — |
| description | String | Sí | — | trim, máximo 1000 | — |
| image | String | No | — | referencia, máximo 2048 | — |
| active | Boolean | No | true | baja lógica | — |

## Machine — machines

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| code / serialNumber | String | Sí | — | uppercase, únicos | — |
| name / brand / model / location / description | String | Sí | — | texto recortado y limitado | — |
| categoryId | ObjectId | Sí | — | categoría | Category |
| year | Number | Sí | — | entero, 1900 a año actual+1 | — |
| powerHP / operatingWeight | Number | No | — | positivos; toneladas métricas | — |
| hourMeter | Number | Sí | — | >=0 | — |
| dailyRateCents | Number | Sí | — | entero positivo, céntimos | — |
| currency | String | No | PEN | enum PEN | — |
| images | String[] | No | [] | máximo 12 referencias | — |
| operationalStatus | String | No | OPERATIONAL | OPERATIONAL/MAINTENANCE/OUT_OF_SERVICE | — |
| active / featured | Boolean | No | true / false | filtros independientes | — |
| createdBy / updatedBy | ObjectId | No | — | autoría | User |

## Quote — quotes

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| code | String | Sí | — | único | — |
| userId / machineId | ObjectId | Sí | — | solicitante/unidad | User / Machine |
| startDate / endDate | Date | Sí | — | fin posterior, excluido | — |
| projectLocation / workType | String | Sí | — | texto comercial | — |
| dailyHours | Number | Sí | — | >0 y <=24 | — |
| rentalDays | Number | Sí | — | entero consistente con intervalo | — |
| includeOperator / includeTransport | Boolean | No | false | servicios solicitados | — |
| dailyRateCents / operatorRateCents / transportCostCents | Number | Sí/No | — / 0 / 0 | céntimos no negativos | — |
| estimatedTotalCents / finalTotalCents | Number | Sí/No | — | céntimos no negativos | — |
| currency / status | String | No | PEN / PENDING | moneda y estado enumerado | — |
| observations / staffObservations | String | No | — | notas, máximo 2000 | — |
| validUntil / respondedAt / acceptedAt / rejectedAt / cancelledAt | Date | No | — | vigencia/transiciones | — |
| respondedBy | ObjectId | No | — | usuario que responde | User |

## Reservation — reservations

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| code | String | Sí | — | único | — |
| quoteId | ObjectId | Sí | — | único, una reserva por cotización | Quote |
| userId / machineId | ObjectId | Sí | — | propietario y unidad | User / Machine |
| startDate / endDate | Date | Sí | — | fin posterior | — |
| rentalDays | Number | Sí | — | entero coherente | — |
| totalCents | Number | Sí | — | céntimos no negativos | — |
| currency / status | String | No | PEN / PENDING | moneda y estado | — |
| confirmedBy / cancellationResolvedBy | ObjectId | No | — | usuarios responsables | User |
| confirmedAt / startedAt / completedAt / cancelledAt / cancellationRequestedAt | Date | No | — | marcas de estado | — |
| cancellationReason / observations | String | No | — | texto limitado | — |

## Maintenance — maintenances

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| code | String | Sí | — | único | — |
| machineId | ObjectId | Sí | — | unidad | Machine |
| type | String | Sí | — | PREVENTIVE/CORRECTIVE | — |
| startDate / endDate | Date | Sí | — | fin posterior | — |
| description | String | Sí | — | máximo 2000 | — |
| costCents | Number | No | 0 | céntimos no negativos | — |
| currency / status | String | No | PEN / SCHEDULED | enum moneda/estado | — |
| createdBy / updatedBy | ObjectId | Sí/No | — | autoría | User |
| completedAt / cancelledAt | Date | No | — | marcas de estado | — |
| observations | String | No | — | máximo 2000 | — |

## AuditLog — audit_logs

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| actorId | ObjectId | No | — | actor humano; nulo para sistema | User |
| actorRole | String | Sí | — | ADMIN/STAFF/CLIENT/SYSTEM | — |
| action | String | Sí | — | enum de acciones auditables | — |
| resourceType | String | Sí | — | enum de recursos | — |
| resourceId | ObjectId | No | — | recurso afectado | — |
| description | String | Sí | — | máximo 1000 | — |
| changes / metadata | Object | No | — | filtra claves sensibles; metadata máx. 5000 caracteres | — |
| ipAddress / userAgent | String | No | — | máximos 64 / 500 | — |
| createdAt | Date | No | ahora | timestamp | — |

## IntegrityLock — integrity_locks

| Campo | Tipo | Obligatorio | Default | Validación / significado | Ref |
|---|---|---:|---|---|---|
| _id | String | Sí | — | Nombre estable de la regla concurrente | — |
| version | Number | Sí | 0 | Contador incrementado dentro de transacción para serializar escrituras | — |

La colección soporta los candados de último administrador activo y de categoría/máquina activa. No contiene datos personales.
# Campos de las fases 7–9

| Colección | Campos clave | Reglas |
|---|---|---|
| `quotes` | `code`, `userId`, `machineId`, `startDate`, `endDate`, `rentalDays`, `dailyRateCents`, `operatorRateCents`, `transportCostCents`, `estimatedTotalCents`, `finalTotalCents`, `validUntil`, `status` | Código único; fechas comerciales Lima; montos en céntimos PEN; `rentalDays` coherente con fechas. El precio diario es una foto histórica. |
| `reservations` | `quoteId`, `userId`, `machineId`, `startDate`, `endDate`, `rentalDays`, `totalCents`, `status`, `cancellationRequests[]` | `quoteId` único; el total se copia de la cotización aceptada; historial de cancelaciones preservado. |
| `maintenances` | `machineId`, `type`, `startDate`, `endDate`, `description`, `costCents`, `status`, `startedAt`, `completedAt` | Importes en céntimos; intervalos semiabiertos; estado operativo de la máquina se sincroniza en transacción al iniciar/cerrar. |
| `integritylocks` | `_id`, `version` | `_id=machine:<ObjectId>` serializa mutaciones de capacidad por máquina; incremento dentro de transacción replica set. |

## MediaAsset — media_assets

Registra únicamente imágenes gestionadas por HeavyMach en Cloudinary; MongoDB almacena metadatos, nunca bytes. `publicId` es único, `url` es la URL HTTPS, y se guardan formato, tamaño, dimensiones, usuario creador, estado (`ACTIVE`, `DELETING`, `DELETED`) y marcas de tiempo. La eliminación comprueba asociaciones con `Machine.images` bajo un candado compartido y conserva el registro histórico. Índice único en `publicId` e índice por estado/fecha.

## User.tokenVersion

Contador entero interno, default 0, no seleccionado por defecto ni expuesto en DTO. Se incrementa en el mismo update atómico que el cambio de hash de contraseña y permite invalidar JWT previos aunque compartan el mismo segundo `iat`.
