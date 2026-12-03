---
announcement_key: aligned-financial-table-summaries
status: draft
verification: focused_widget_tests_passed; React build and 12 calculation/contract unit checks passed; React browser geometry and workflow checks passed
release_status: unreleased
category: improvement
---

## English

### Title
Clearer totals in document tables

### Content
Planned improvement: invoice, receipt, proposal and expense lists keep the document count on the left while taxable base, VAT and final totals are grouped on the right. The final amount follows the table's Total column, making long lists easier to scan when navigation or document details change the available width.

The summary remains compact on smaller screens and uses aligned numerals for easier comparison.

## Español

### Título
Totales más claros en las tablas de documentos

### Contenido
Mejora prevista: las listas de facturas, recibos, presupuestos y gastos mantienen el contador de documentos a la izquierda y agrupan la base imponible, el IVA y el total final a la derecha. El importe final sigue la columna Total de la tabla, facilitando la lectura cuando la navegación o el detalle del documento reducen el espacio disponible.

El resumen se mantiene compacto en pantallas pequeñas y utiliza cifras alineadas para facilitar la comparación.

## React increment — local, not deployed

English: Invoice and receipt totals now appear directly inside their tables, aligned
under the matching amount columns. The compact footer remains visible while scrolling,
with pagination below. Totals still include all filtered documents across pages, and
different currencies remain separate. Existing filters and selection are preserved.

Español: Los totales de facturas y recibos aparecen dentro de la tabla, alineados bajo
sus columnas de importes. El pie compacto sigue visible al desplazarse, con la
paginación debajo. Los totales incluyen todos los documentos filtrados de todas las
páginas y mantienen separadas las distintas monedas. Se conservan filtros y selección.

## Internal validation

- Three focused widget tests passed for shared footer alignment and expenses. Focused static analysis passed.

- React: build/typecheck and 12 existing calculation/contract unit tests passed. Desktop/mobile browser fixtures cover exact cell geometry, 40–44px footer height, scrollbar/horizontal scrolling, resized columns, sidebar/window resizing, filtering across pages, currencies and incomplete values. Live-device validation and deployment are pending.
