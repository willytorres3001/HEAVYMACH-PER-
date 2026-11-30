# Hoja de ruta del backend

1. **Fases 1-12:** implementadas localmente. La disponibilidad transaccional requiere replica set; las pruebas offline no prueban concurrencia real.
2. **Fase 13 — Auditoría:** listados y mutaciones integrados. Errores de persistencia posteriores a mutaciones se registran como evento estructurado `audit_write_failed` y no generan una respuesta de fallo engañosa. La auditoría todavía no se inserta en las transacciones de negocio; conciliación/reparación es operativa y debe tratarse como limitación pendiente.
3. **Fase 14 — OpenAPI/Swagger:** especificación OpenAPI 3.0.3 generada para 53 operaciones, UI `/api/docs`, JSON `/api/docs.json`, JWT Bearer y CSP limitada a documentación. Los cuerpos son esquemas de referencia concisos y requieren revisión de contrato campo por campo antes de declarar OpenAPI contractual exhaustivo.
4. **Fase 15 — Seguridad/pruebas/integración:** revisión y tests locales ampliados, documentación Next.js/NextAuth, tipos TS de referencia, Postman generado y CI. Tests MongoDB con transacciones/concurrencia reales siguen pendientes de replica set aislado; frontend real no se integró ni verificó.
5. **Fase 16 — Preparación técnica Render:** `render.yaml`, guía y CI listos. No se creó servicio ni URL pública. La aplicación manual del seed, credenciales y publicación requieren autorización/configuración externa.

El seed demo es previsualización por defecto y, aplicado explícitamente, solo crea cuentas ausentes opcionales, hasta ocho categorías y dieciséis máquinas. No crea historiales comerciales de quotes/reservations/maintenance. No se ejecutaron seeds ni escrituras de negocio en Atlas. No se hizo commit ni push.
