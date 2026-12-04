---
announcement_key: global-confirmation-feedback
status: draft
verification: local_tests_partial
release_status: deployed
category: improvement
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title
Clear confirmations and invoice saving feedback

### Summary
Review actions in Hexora dialogs and follow invoice draft saving before opening the PDF.

### Content
Shared feedback is available across React screens, including business selection. Hexora's React web application replaces browser confirmation boxes with compact themed dialogs, descriptive actions and keyboard support. Continuing from invoice lines to Review explains that a draft must first be saved to view its PDF. Saving shows progress and prevents duplicate submissions. A confirmed save shows “Draft saved” and opens Review without issuing or sending the invoice. Cancellation and errors preserve entered information. Safe failures allow another attempt; uncertain results retain existing recovery protections.

The existing shared notifications now use consistent durations, with persistent progress and important errors where needed.

## Español

### Título
Confirmaciones claras y seguimiento al guardar facturas

### Resumen
Revisa las acciones en diálogos de Hexora y sigue el guardado del borrador antes de abrir el PDF.

### Contenido
Los avisos compartidos están disponibles en todas las pantallas React, incluida la selección de empresa. La aplicación web React de Hexora sustituye las confirmaciones del navegador por diálogos compactos adaptados al tema, con acciones descriptivas y soporte de teclado. Al continuar desde las líneas de la factura a Revisión, se explica que primero debes guardar el borrador para visualizar su PDF. El guardado muestra su progreso e impide envíos duplicados. Cuando se confirma, aparece «Borrador guardado» y se abre Revisión sin emitir ni enviar la factura. Cancelar o encontrar un error conserva la información introducida. Los fallos que permiten reintentar ofrecen otra oportunidad; los resultados inciertos mantienen las protecciones de recuperación existentes.

Las notificaciones compartidas utilizan duraciones coherentes, con progreso y errores importantes persistentes cuando corresponde.

## Internal review and verification

Announcement draft; not approved or published. Application deployed on 2026-12-03 at 19:20 UTC (`hexora-react-20261203T192013Z-hCa6jzkv`). Deployment passed 274 unit tests (one skipped), production build/typecheck and public entry/deep-link asset checks. Six targeted desktop/mobile cases verify the application-root host and invoice save gates; public desktop/mobile sign-in smoke checks passed. Source audit: application alert/confirm/prompt calls removed; browser-controlled beforeunload remains for unsaved work. Production TypeScript/build and targeted unit/browser checks performed locally with mocked APIs. See `hexora-web-react/docs/design/feedback-migration-audit.md` for exact coverage and known test limitations. This does not claim exhaustive runtime verification of every migrated module, live backend validation or full toast adoption for every existing inline-only mutation.
