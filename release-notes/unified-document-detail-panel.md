---
announcement_key: unified-document-detail-panel
status: draft
verification: focused_widget_tests_passed
release_status: unreleased
category: improvement
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title

Open receipts and proposals in the same detail panel

### Summary

Receipts and proposals now open their details in the shared right-side workspace panel when selected.

### Content

Clicking a receipt or proposal keeps the list visible and opens its detail panel, matching the invoice workflow. Editing, PDF preview, issuing and other actions remain available as explicit actions, so selecting a document is predictable and does not unexpectedly leave the list.

## Español

### Título

Abre recibos y presupuestos en el mismo panel de detalle

### Resumen

Los recibos y presupuestos ahora abren sus detalles en el panel lateral compartido al seleccionarlos.

### Contenido

Al pulsar un recibo o un presupuesto, la lista permanece visible y se abre su panel de detalle, igual que en el flujo de facturas. Editar, previsualizar el PDF, emitir y el resto de acciones siguen disponibles como acciones explícitas, para que seleccionar un documento sea predecible y no abandone la lista inesperadamente.

## Internal validation

- Existing proposal table and document preview tests remain covered.
- The primary proposal row action now selects the shared detail panel; explicit PDF preview continues using its dedicated action.
- Not yet verified on a physical device or against production data.
