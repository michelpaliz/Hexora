---
announcement_key: worker-month-row-selection
status: draft
verification: passed
release_status: released
category: bug_fix
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title
Select worker hours by clicking the full month row

### Summary
The annual month list responds across the whole row.

### Content
Click a month name, its hours, its amount or the space around them to show that month's records in the details panel. Keyboard navigation and mobile month selection remain available, and switching months preserves each month's pending draft.

## Español

### Título
Consulta las horas pulsando cualquier parte de la fila del mes

### Resumen
El resumen anual responde en toda la fila.

### Contenido
Pulsa el nombre del mes, las horas, el importe o el espacio alrededor para mostrar sus registros en el panel de detalle. Se mantienen la navegación con teclado y la selección de mes en móvil, y cambiar de mes conserva el borrador pendiente de cada mes.

## Verification
24 worker-hours browser tests passed across desktop/mobile, including full-row and keyboard selection, retained monthly drafts, permissions and error handling. 297 unit tests passed (1 skipped); production build and deployment health checks passed. Browser API writes use fixtures; no customer time records modified.

Deployed on 2026-12-04 as `/var/www/hexora-react-20261204T161324Z-7CnL3uyZ`. Announcement remains an unpublished draft.
