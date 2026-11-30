# Hoja de ruta del backend

1. **Fase 1 — Configuración inicial y arquitectura base:** completada.
2. **Fase 2 — Base de datos y modelos:** implementada localmente; restricciones efectivas de índices en Atlas no se han aplicado desde este trabajo.
3. **Fase 3 — Autenticación:** implementada; registro, login, bcrypt, JWT y autorización.
4. **Fase 4 — Usuarios, roles y permisos:** implementada localmente.
5. **Fase 5 — Categorías:** implementada localmente.
6. **Fase 6 — Maquinaria y disponibilidad:** implementada localmente.
7. **Fase 7 — Cotizaciones:** implementada localmente y con pruebas de servicio añadidas.
8. **Fase 8 — Reservas y alquileres:** implementada localmente y con pruebas de servicio añadidas.
9. **Fase 9 — Mantenimientos:** implementada localmente y con pruebas de servicio añadidas.
10. **Fase 10 — Dashboard y estadísticas:** implementada localmente; dashboard ADMIN/STAFF operativo, CLIENT aislado y finanzas solo ADMIN.
11. **Fase 11 — Archivos e imágenes:** implementada localmente con Cloudinary opcional, MediaAsset y eliminación coordinada.
12. **Fase 12 — Reportes:** implementada localmente con reportes operativo, financiero y reservas, además de exportaciones CSV.
13. **Fase 13 — Auditoría:** servicio, integración en mutaciones, archivos y exportaciones, y consulta ADMIN implementados localmente. El registro ocurre después de la mutación y no comparte todas las transacciones de negocio.
14. **Fase 14 — Documentación de API:** contrato y guías de almacenamiento, reportes y auditoría actualizados; Swagger sigue pendiente.
15. **Fase 15 — Ampliación de pruebas:** pruebas de servicio y HTTP con mocks agregadas. Falta integración transaccional real sobre un replica set aislado.
16. **Fase 16 — Despliegue:** pendiente.

Las transacciones de integridad requieren replica set compatible. Las pruebas locales no prueban concurrencia real. No se ejecutaron seeds ni escrituras de datos de negocio en Atlas.
