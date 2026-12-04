---
announcement_key: client-directory-workspace
status: draft
verification: build_unit_and_deployed_browser_fixture_tests_passed
release_status: deployed_2026-12-04
category: improvement
---

## English

### A more useful client workspace

Prepared update: scan compact client rows with clear active/inactive badges,
open existing actions from the row menu, and inspect contact and billing details
in a resizable desktop panel. Copy email addresses and tax IDs, or browse the
client's invoices, receipts and quotations without leaving the list. Editing
retains search, filters, pagination and scroll. Tablet drawers and full-screen
mobile details keep navigation and editing accessible.

Client totals are calculated in the background through the existing paginated
list API. Until the full count is available, a plus sign indicates more results.
Document history remains accessible even if a client's current document
preferences exclude that type; no unsupported creation actions are added.

## Español

### Un espacio de clientes más práctico

Actualización preparada: consulta filas compactas con estados activo e inactivo
claros, abre las acciones existentes desde el menú de cada cliente y revisa sus
datos de contacto y fiscales en un panel de escritorio ajustable. Copia correos
y NIF/CIF, o consulta facturas, recibos y presupuestos sin salir de la lista.
La edición conserva búsqueda, filtros, página y desplazamiento. En tabletas se
utiliza un panel superpuesto y en móviles una vista a pantalla completa.

El total de clientes se calcula en segundo plano mediante la lista paginada
existente. Hasta completar el recuento, el signo «+» indica que hay más resultados.
El historial sigue disponible aunque las preferencias actuales del cliente no
incluyan ese tipo de documento; no se añaden acciones de creación no compatibles.

## Verification boundaries

TypeScript/production build and 290 unit tests passed (one optional backend check
skipped). 58 desktop/mobile browser cases passed. Fixtures cover existing editing safeguards,
relationship scoping, resize keyboard controls, navigation, copy success/failure,
list state after editing and 320–1024 px overflow. No backend/schema changes or live
business record writes. Announcement remains an internal, unpublished draft.


Deployment: commit `e0181775` was pushed and released from an isolated checkout,
excluding concurrent unrelated invoice-editor work. Active release:
`/var/www/hexora-react-20261204T101116Z-UFNJLEdz`. All 58 desktop/mobile browser
cases also passed against the deployed assets using intercepted API fixtures.
Public entry and /clients HTML matched the isolated release, with correct asset
MIME types and no-cache entry responses. No announcement was published.
