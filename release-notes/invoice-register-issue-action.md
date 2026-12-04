---
announcement_key: invoice-register-issue-action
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
Issue a selected invoice from the register

### Summary
A direct issuing action for saved invoice drafts.

### Content
Select one draft and choose Issue invoice. Review the confirmation before issuing; the register refreshes after the server confirms the result. Unsaved changes offer Review and issue to reopen the same draft without losing edits; ongoing and uncertain saves have distinct guidance. Permissions and uncertain submissions remain protected. Multiple selection continues to work, with issuance limited to one invoice at a time.

## Español

### Título
Emite una factura seleccionada desde el listado

### Resumen
Una acción directa para emitir borradores guardados.

### Contenido
Selecciona un borrador y pulsa Emitir factura. Revisa la confirmación antes de emitir; el listado se actualiza cuando el servidor confirma el resultado. Los cambios sin guardar ofrecen Revisar y emitir para volver al mismo borrador sin perder las ediciones; los guardados en curso o inciertos muestran indicaciones específicas. Se respetan los permisos y la protección ante resultados inciertos. La selección múltiple se mantiene, con emisión de una factura cada vez.

Issuing now checks reviewed invoice content rather than timestamp-only changes from backend amount normalization. Real customer, line, financial and document changes still require review.

La emisión compara los datos revisados de la factura, sin bloquear por cambios de fecha técnica causados por la normalización de importes del servidor. Los cambios reales de cliente, conceptos, importes o documento siguen requiriendo revisión.

## Verification

Production-build browser validation: 57 passed, 1 skipped across desktop/mobile invoice register issuing, document review and issued-invoice editing. Unit suite: 297 passed, 1 skipped; TypeScript and production build passed. Covered timestamp-only read updates, real conflicts, confirmation, cancellation, permissions, server rejection, uncertain requests and reopening retained edits. API write tests use fixtures; no live invoice was issued for verification.

Deployed on 2026-12-04 to `/var/www/hexora-react-20261204T105039Z-3gseOeJI` through the standard checked deployment flow. Announcement remains a draft and has not been published.
