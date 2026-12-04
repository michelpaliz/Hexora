---
announcement_key: compact-document-editing
status: draft
verification: passed
release_status: released
category: improvement
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title
A more compact document editor

### Summary
Review more concepts and keep saving, totals and navigation together in the React web app.

### Content
Invoice and quotation concepts use compact rows and one expanded editor at a time. Optional organisation fields and PDF notes can be collapsed without losing their contents. Receipts retain their own fields in the same compact layout. One footer brings together draft status, saving, totals and navigation, while payment controls clearly distinguish saved and unsaved changes. Navigating backwards keeps an unchanged saved draft ready to continue.

## Español

### Título
Un editor de documentos más compacto

### Resumen
Revisa más conceptos y mantén el guardado, los importes y la navegación juntos en la aplicación web React.

### Contenido
Los conceptos de facturas y presupuestos utilizan filas compactas y un único editor desplegado. Los campos opcionales de organización y las notas del PDF se pueden plegar sin perder su contenido. Los recibos mantienen sus campos propios con la misma presentación compacta. Una barra reúne el estado del borrador, el guardado, los importes y la navegación; los controles de pago distinguen los cambios guardados y pendientes. Volver a un paso anterior conserva el estado de un borrador guardado sin cambios.

### Internal verification

See `hexora-web-react/docs/design/document-editing.md`. 290 unit tests and 30 targeted browser cases passed, with one intentionally skipped unit test. Browser checks use fixtures; physical mobile keyboards and live historical PDF fidelity remain outside this verification. This announcement is not approved or published.

Deployed to the React web app on 2026-12-04 at 10:20 UTC. Announcement remains an unpublished draft.
