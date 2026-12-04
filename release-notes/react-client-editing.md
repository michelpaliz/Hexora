---
announcement_key: react-client-editing
status: draft
verification: local_build_unit_and_browser_tests_passed
release_status: unreleased
category: feature
---

## English

### Edit clients in the web workspace

Prepared update: select a client and choose Edit client to update contact and
billing details, active status, allowed documents, PDF names and classification.
The form adapts to phones, protects unsaved changes and retains your input when
saving fails. A successful save updates the client list.

## Español

### Edita clientes desde el espacio de trabajo web

Actualización preparada: selecciona un cliente y pulsa Editar cliente para cambiar
sus datos de contacto y facturación, estado, documentos permitidos, nombres para
PDF y clasificación. El formulario se adapta al móvil, protege los cambios sin
guardar y conserva los datos si falla el guardado. Al guardar correctamente se
actualiza la lista de clientes.

## Verification

Production build/TypeScript and 284 unit tests passed (one optional backend test
skipped). Thirty desktop/mobile Chromium client creation/editing cases passed.
Editing cases assert no uncaught browser errors, cover all six phone widths,
Spanish/dark mode, permissions, scope mismatches, unchanged/reverted values,
duplicate clicks, discard cancellation, server conflicts, known failures and
uncertain-write recovery. API responses are fixtures; no live client was modified.
Not deployed or published. Photo and service-location editing remain in Flutter;
this editor preserves those values and uses the existing client PATCH endpoint.
