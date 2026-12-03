---
announcement_key: receipt-register-parity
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

Receipts work like your invoice list

### Summary

Find, review and export receipts with the same tools you already use for invoices.

### Content

Planned for the next release: the receipts list shows the date next to the receipt number and can display each receipt's concept and notes. Search now also finds receipts by concept, notes or amount, and active filters appear as chips you can remove one by one. You can download the receipts you are viewing as an Excel file, issue all visible drafts at once after confirming, and selecting a receipt opens its preview. Totals use the euro sign consistently, issued receipts read "Emitido", and each receipt shows the same date it is grouped under.

## Español

### Título

Los recibos funcionan como tu lista de facturas

### Resumen

Busca, revisa y exporta recibos con las mismas herramientas que ya usas en las facturas.

### Contenido

Previsto para la próxima versión: la lista de recibos muestra la fecha junto al número y puede mostrar el concepto y las notas de cada recibo. La búsqueda también encuentra recibos por concepto, notas o importe, y los filtros activos aparecen como etiquetas que puedes quitar una a una. Puedes descargar en Excel los recibos que estás viendo, emitir de una vez todos los borradores visibles tras confirmarlo y, al seleccionar un recibo, se abre su vista previa. Los totales usan el símbolo del euro de forma coherente, los recibos emitidos indican «Emitido» y cada recibo muestra la misma fecha por la que se agrupa.

## Internal validation

- Flutter: 9 new tests pass (8 widget tests at 390, 820, 1000 and 1700 dp, 1 Excel export test); the receipts, invoices, recurring invoices, shared widget and invoicing service suites show the same 33 pre-existing failures with and without this change.
- The receipt Excel export is generated in the app from the rows on screen; no backend export endpoint is used.
- "Emitir todos" reuses the existing confirmation dialog and issue flow for selected drafts.
- Not yet verified on a physical device or against production data.
- The React receipt register changes are tracked separately under `react-web-preview`.
