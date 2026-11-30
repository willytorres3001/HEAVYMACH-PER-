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
