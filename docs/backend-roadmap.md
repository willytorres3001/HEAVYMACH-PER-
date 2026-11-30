# Hoja de ruta del backend

1. **Fase 1 — Configuración inicial y arquitectura base:** completada.
2. **Fase 2 — Base de datos y modelos:** implementada localmente; siete modelos, utilidades, pruebas offline y documentación. Las restricciones efectivas de índices en Atlas y reglas transaccionales quedan para las fases de servicios.
3. **Fase 3 — Autenticación:** implementada; registro de clientes, login, bcrypt, JWT, middlewares de autenticación/autorización, rate limiting y script manual de administrador. Refresh, revocación individual y CRUD de usuarios quedan fuera de alcance.
4. **Fase 4 — Usuarios, roles y permisos:** implementada localmente; perfil, cambio de contraseña, CRUD administrativo, controles del último ADMIN.
5. **Fase 5 — Categorías:** implementada localmente; catálogo público/admin, slug, baja lógica, seed manual idempotente.
6. **Fase 6 — Maquinaria y disponibilidad:** implementada localmente; catálogo/CRUD, DTO públicos/internos, disponibilidad informativa.
7. **Fase 7 — Cotizaciones:** implementada localmente; solicitudes, respuesta comercial, decisión del cliente, vigencia efectiva y foto de precio.
8. **Fase 8 — Reservas y alquileres:** implementada localmente; conversión idempotente de cotización aceptada, flujo de estados, entrega/devolución y solicitud de cancelación con historial.
9. **Fase 9 — Mantenimientos:** implementada localmente; programación, edición por estado, flujo de ejecución y sincronización transaccional del estado de máquina.
10. **Fase 10 — Dashboard y estadísticas.**
11. **Fase 11 — Archivos e imágenes.**
12. **Fase 12 — Reportes.**
13. **Fase 13 — Auditoría.**
14. **Fase 14 — Documentación de API.**
15. **Fase 15 — Ampliación de pruebas.**
16. **Fase 16 — Despliegue.**

Las transacciones de integridad requieren replica set compatible; las pruebas locales usan mocks y no verifican concurrencia real contra Atlas. No se ejecutaron seeds ni operaciones de escritura de datos de negocio en Atlas. Dashboard, archivos, reportes, auditoría consultable, Swagger y despliegue siguen pendientes.
