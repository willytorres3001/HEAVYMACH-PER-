# Diseño de base de datos

Base de datos MongoDB `heavymach_db`, con Mongoose como capa de esquemas, validación e índices. Las referencias ObjectId conectan recursos con historial. Validaciones locales no sustituyen transacciones ni verifican documentos relacionados.

## Colecciones y cardinalidades

```mermaid
erDiagram
  User ||--o{ Quote : solicita
  User ||--o{ Reservation : posee
  User ||--o{ AuditLog : ejecuta
  Category ||--o{ Machine : clasifica
  Machine ||--o{ Quote : cotizada
  Machine ||--o{ Reservation : reservada
  Machine ||--o{ Maintenance : recibe
  Quote ||--o| Reservation : origina
```

Colecciones explícitas: `users`, `categories`, `machines`, `quotes`, `reservations`, `maintenances`, `audit_logs`, `integrity_locks` (candados de concurrencia de integridad).

## Índices

- Users: email único; role+active; createdAt descendente.
- Categories: slug único; active+name.
- Machines: code/serialNumber únicos; categoryId+active; brand+active; operationalStatus+active; tarifa; featured+active.
- Quotes: code único; userId+createdAt; machineId+intervalo; status+createdAt y status+validUntil.
- Reservations: code/quoteId únicos; userId+createdAt; machineId+status+intervalo; status+startDate.
- Maintenances: code único; machineId+status+intervalo; status+startDate; machineId+createdAt.
- Audit logs: actorId+createdAt; action+createdAt; resourceType+resourceId+createdAt; createdAt.

`unique` declara un índice, no un validador de Mongoose. El script local no sincroniza índices con Atlas. No se ha comprobado la unicidad efectiva en la base desplegada.

`integrity_locks` tiene una clave `_id` para cada regla compartida (`active-admin-integrity` y `category-machine-integrity`) y un contador `version`. Las rutas que cambian roles/estado de usuarios o relación de máquina/categoría modifican el mismo documento dentro de una transacción MongoDB. Ese conflicto de escritura serializa instancias concurrentes. MongoDB debe operar como replica set o clúster compatible; mocks no prueban esta garantía.

## Integridad y reglas

Estados acotados por enumeraciones, campos requeridos, límites, normalización, referencias ObjectId y coherencia local de fechas/días. Las fechas de alquiler usan intervalos semiabiertos `[inicio, devolución)`. La desactivación conserva historial; disponibilidad no es un estado permanente de la máquina.

Para prevenir solapamientos concurrentes de reservas y mantenimientos, los servicios futuros deben compartir transacciones y un mecanismo de serialización por máquina. Un índice compuesto no impide intervalos solapados por sí solo.

## Dinero y fechas

PEN se almacena como céntimos enteros seguros. La conversión rechaza negativos por defecto, valores no finitos, fuera de rango y más de dos decimales. Los DTO públicos usan soles: `dailyRate`, `estimatedTotal`, `finalTotal`, `total`, `cost`.

Las fechas comerciales usan `YYYY-MM-DD` y medianoche de Lima (`America/Lima`, UTC-05:00), independiente de la zona horaria del servidor. Timestamps usan Date/UTC. La devolución queda excluida del cómputo.

## Seguridad y limitaciones

`password` tiene `select: false` y se elimina de JSON; autenticación y gestión usan hashing explícito en servicios. La auditoría filtra nombres de claves sensibles, limita profundidad/tamaño, pero esto no la hace inmutable. La fase 4–6 prepara actor/campos permitidos, sin crear eventos AuditLog aún. No hay TTL.

Las actualizaciones parciales requieren `runValidators: true`; validadores de esquema no verifican transiciones de estado, permisos ni referencias existentes. No hay conexión ni operaciones destructivas en el script de inspección.
## Flujos de alquiler (fases 7–9)

- `Quote` conserva la tarifa diaria en céntimos y el cálculo comercial al momento de responder. Estados: PENDING → QUOTED → ACCEPTED/REJECTED; cancelación y vencimiento son terminales. La expiración es efectiva en lectura/decisión y puede persistirse en lote sin TTL.
- `Reservation.quoteId` es único. Reserva copia usuario, máquina, fechas, días e importe de la cotización aceptada; cambios futuros de tarifa no modifican ese importe. PENDING no bloquea disponibilidad. IN_PROGRESS sí ocupa físicamente la máquina hasta COMPLETED.
- `Reservation.cancellationRequests[]` conserva razón, fecha y resolución para que nuevas solicitudes no borren las anteriores.
- `Maintenance` guarda período semiabierto, estado, costo en céntimos, actor y marcas de inicio/cierre. IN_PROGRESS se refleja en `Machine.operationalStatus=MAINTENANCE`; el cierre fija OPERATIONAL u OUT_OF_SERVICE dentro de la misma transacción.
- Operaciones de disponibilidad toman el candado `machine:<id>` y vuelven a consultar intervalos con sesión dentro de transacción. Confirmación de reserva, inicio/cierre de alquiler, programación/edición/inicio/cierre de mantenimiento y cambios operativos/de actividad de máquina comparten ese punto de serialización. No existe fallback sin transacción; el clúster debe soportar transacciones MongoDB.

```mermaid
stateDiagram-v2
  [*] --> PENDING: solicitud de cotización
  PENDING --> QUOTED: respuesta STAFF/ADMIN
  QUOTED --> ACCEPTED: decisión CLIENT
  QUOTED --> REJECTED: decisión CLIENT
  ACCEPTED --> ReservationPending: crear reserva
  ReservationPending --> CONFIRMED: confirmar
  CONFIRMED --> IN_PROGRESS: entregar dentro del período
  IN_PROGRESS --> COMPLETED: devolución
```

No se ejecutaron escrituras de prueba ni seeds sobre Atlas. Las pruebas locales con dobles no acreditan concurrencia real entre procesos.

```mermaid
sequenceDiagram
  participant A as Confirmación de reserva
  participant L as integritylocks machine:id
  participant B as Programación de mantenimiento
  participant DB as MongoDB replica set
  A->>L: Incrementar versión dentro de transacción
  L->>DB: Comprobar conflictos con session
  DB-->>A: Confirmar o abortar
  B->>L: Esperar mismo candado de máquina
  L->>DB: Comprobar intervalos luego de A
  DB-->>B: Confirmar si no hay conflicto
```

`MediaAsset` añade la colección `media_assets` con `publicId` único y estado/fecha para las imágenes propias. La asociación continúa compatible con `Machine.images` (URLs). La creación/edición de máquinas y la eliminación coordinan el vínculo mediante el candado `media-machine-associations`; la llamada remota a Cloudinary se realiza fuera de la transacción y se compensa restaurando estado si falla. No se ejecuta `syncIndexes`.
