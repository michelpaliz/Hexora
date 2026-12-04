---
announcement_key: invoice-save-conflict-recovery
status: draft
verification: merged build/typecheck, 295 unit tests and 85 browser fixtures passed; live validation pending
release_status: backend preview fix deployed; frontend merge deployment not verified in this follow-up
backend_preview_verification: regression reproduces old failure and passes fixed behavior; authorization and issued QR/PDF checks passed; 4 desktop/mobile date-conflict and issuing fixtures passed
backend_preview_deployed_at: 2026-12-04
category: bug_fix
---

## English

Opening a draft PDF preview no longer changes the saved invoice or blocks issuing
with a false server-change warning. Previews still show current billing details.

Invoice date and note edits can be saved after unrelated server corrections,
including a corrected client CIF. The editor sends only changed fields and keeps
other server updates. Competing edits, changed invoice status and overlapping
financial changes still require review. Issuing retains the reviewed-version check.

## Español

Abrir la vista previa de un borrador ya no modifica la factura guardada ni bloquea
su emisión con un aviso incorrecto de cambios en el servidor. La vista previa
sigue mostrando los datos fiscales actuales.

Los cambios de fecha y notas de las facturas pueden guardarse después de
correcciones independientes en el servidor, incluido el CIF del cliente. El editor
envía solo los campos modificados y conserva los demás cambios del servidor. Los
cambios incompatibles, de estado o financieros coincidentes siguen requiriendo
revisión. La emisión mantiene la comprobación de la versión revisada.

## Internal boundary

Frontend preflight reconciliation only; the existing backend preflight-to-write
race remains outside this fix. Backend follow-up makes the editor preview read-only,
including language inference. No changes to historical PDFs or issued invoices.
Backend regression, authorization and issued-PDF checks are tracked separately
from the earlier frontend merge.

The broader pre-existing create/edit browser fixture timed out at its Document note
locator on desktop and mobile, before reaching save/issue. This follow-up does not
claim that broader fixture passes. Targeted date/conflict/issuing checks are separate.
