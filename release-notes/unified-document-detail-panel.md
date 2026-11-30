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

Clicking a receipt or proposal keeps the list visible and opens a summary-first detail panel, matching the invoice workflow. Separate data and line sections make information easier to scan, with PDF preview in its own tab and history showing the information available for each document. Editing, issuing and other actions remain explicit, so selecting a document does not unexpectedly leave the list.

## Español

### Título

Abre recibos y presupuestos en el mismo panel de detalle

### Resumen

Los recibos y presupuestos ahora abren sus detalles en el panel lateral compartido al seleccionarlos.

### Contenido

Al pulsar un recibo o un presupuesto, la lista permanece visible y se abre un panel de detalle con el resumen como vista inicial, igual que en el flujo de facturas. Los datos y las líneas se consultan en secciones separadas, con el PDF en su propia pestaña y un historial que muestra la información disponible para cada documento. Editar, emitir y el resto de acciones siguen siendo explícitas, sin abandonar la lista inesperadamente.

## Internal validation

- 30 focused widget tests passed for proposal selection, summary/preview navigation, receipt refresh and delivery status, and shared panel layouts at 320 and 560 dp.
- Focused static analysis passed for the shared tabs and receipt/proposal panels.
- The primary proposal row action now selects the shared detail panel; explicit PDF preview continues using its dedicated action.
- Not yet verified on a physical device or against production data.
