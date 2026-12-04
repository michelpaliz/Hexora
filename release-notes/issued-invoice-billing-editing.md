---
announcement_key: issued-invoice-billing-editing
status: draft
verification: build_unit_and_deployed_browser_fixture_tests_passed
release_status: deployed_2026-12-04
category: improvement
---

## English

### Correct issued invoices from the web workspace

Prepared update: use the invoice row's three-dot menu → Edit invoice to correct
standard issued invoices, including older invoices stored as lines. You can also
correct the invoice's client and issuer billing details or select another client.
Billing corrections apply to this invoice, without modifying client or business
records. A reason and confirmation remain required when saving, and the invoice
retains its number. Payment updates remain a separate action.

## Español

### Corrige facturas emitidas desde el espacio de trabajo web

Actualización preparada: abre el menú de tres puntos de la factura → Editar factura
para corregir facturas emitidas estándar, incluidas las antiguas guardadas como
líneas. También podrás corregir los datos fiscales del cliente y del emisor de esa
factura o seleccionar otro cliente. Las correcciones fiscales no modifican las
fichas del cliente o de la empresa. Guardar sigue requiriendo un motivo y
confirmación, y conserva el número de factura. Los pagos se actualizan por separado.

## Verification and limits

Production build/TypeScript and 287 unit tests passed (one optional backend check
skipped). 69 desktop/mobile Chromium editor/review cases passed (one desktop-only
case skipped in the mobile project). Backend routes were inspected read-only;
business writes were tested with fixtures, not real invoices. Deployed on 2026-12-04. No backend changes or announcement publication. Existing guards for special invoice types
and attached line evidence remain; these unsupported structures retain the Flutter
handoff. Preflight revision checks do not constitute atomic concurrency control.

Deployment verification: commit `39492fcd`, release
`/var/www/hexora-react-20261204T095138Z-dkG224vK`. All 287 unit tests passed
(one optional check skipped), and 34 desktop/mobile client and issued-invoice
browser cases passed against the public deployed assets with intercepted API
fixtures and no uncaught browser errors. No live business records were modified.
