---
announcement_key: selected-business-state-isolation
status: draft
verification: not_run
release_status: unreleased
category: bug_fix
visibility: authenticated
placements:
  - home
  - news
is_pinned: false
notify_users: false
---

## English

### Title
Business workspaces keep their own status

### Summary
Documents, client and service lists, VAT summaries, notes, insights, map locations, worker views, notifications, budget templates, Telegram import previews, bank connection feedback and live calendar updates remain associated with the selected business.

### Content
When you work with more than one business, Hexora now verifies access before listing invoices, receipts or quotes and before opening quote details. Client and service lists, VAT summaries, Quick Notes, Insights, Map, worker summaries, time history, visits, notifications and event panels reload cleanly for the selected business and ignore late responses from the previous one. Shared budget templates no longer contain another business's identity, tax details, contact details or client references. Telegram worker-hour imports clear their source, workers and preview rows when the selected business changes. Hexora also keeps browser banking connection feedback, cached workspace tabs and live calendar deletion updates within the business where they occurred. Switching businesses no longer carries this workspace state into another business.

## Español

### Título
Cada espacio de empresa mantiene su propio estado

### Resumen
Los documentos, las listas de clientes y servicios, los resúmenes de IVA, las notas, los informes, las ubicaciones del mapa, las vistas de trabajadores, las notificaciones, las plantillas de presupuestos, las vistas previas de importación de Telegram, la información de conexión bancaria y las actualizaciones del calendario permanecen asociados a la empresa seleccionada.

### Contenido
Cuando trabajas con más de una empresa, Hexora ahora verifica el acceso antes de mostrar facturas, recibos o presupuestos y antes de abrir el detalle de un presupuesto. Las listas de clientes y servicios, los resúmenes de IVA, las notas rápidas, los informes, el mapa, los resúmenes de trabajadores, el historial de horas, las visitas, las notificaciones y los paneles de eventos se recargan para la empresa seleccionada e ignoran respuestas tardías de la empresa anterior. Las plantillas compartidas de presupuestos ya no contienen la identidad, los datos fiscales, los datos de contacto ni las referencias de clientes de otra empresa. Las importaciones de horas desde Telegram limpian su origen, trabajadores y filas de vista previa al cambiar de empresa. Hexora también mantiene la información de conexión bancaria del navegador, las pestañas de trabajo almacenadas y las eliminaciones del calendario en tiempo real dentro de la empresa donde ocurrieron. Al cambiar de empresa, este estado ya no se traslada a otro negocio.

## Internal validation

- Verification was not run because frontend testing was excluded for this task.
