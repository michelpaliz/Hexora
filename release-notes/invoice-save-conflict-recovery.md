---
announcement_key: invoice-save-conflict-recovery
status: draft
verification: merged build/typecheck, 295 unit tests and 85 browser fixtures passed; live validation pending
release_status: not deployed
category: bug_fix
---

## English

Invoice date and note edits can be saved after unrelated server corrections,
including a corrected client CIF. The editor sends only changed fields and keeps
other server updates. Competing edits, changed invoice status and overlapping
financial changes still require review. Issuing retains the reviewed-version check.

## Español

Los cambios de fecha y notas de las facturas pueden guardarse después de
correcciones independientes en el servidor, incluido el CIF del cliente. El editor
envía solo los campos modificados y conserva los demás cambios del servidor. Los
cambios incompatibles, de estado o financieros coincidentes siguen requiriendo
revisión. La emisión mantiene la comprobación de la versión revisada.

## Internal boundary

Frontend preflight reconciliation only; the existing backend preflight-to-write
race remains outside this fix. No live data or deployment changes in this merge.
