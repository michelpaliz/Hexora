---
announcement_key: invoice-draft-session
status: draft
verification: local_build_unit_and_browser_tests_passed
release_status: deployed
deployed_commit: 3df2f1ca
deployed_release: hexora-react-20261203T214624Z-jiYFb2XR
category: improvement
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title
Keep your invoice draft while reviewing and editing

### Summary
Move between invoice lines and review without saving an unchanged draft again.

### Content
This prepared update keeps the existing draft identity throughout the creation
session. Returning to Review reuses the saved PDF when nothing has changed;
changed content updates the same draft, and restoring saved values clears the
unsaved indicator. Saving remains separate from issuing and sending. Failed saves
retain your work; uncertain results keep the existing recovery safeguards.

On phones, proposals show localized units and aligned amounts, confirmations are
centered, and a compact review footer prioritizes the next appropriate action.
The PDF toolbar uses one row, with secondary actions in its overflow menu.
Applying AI proposals to an empty invoice skips replacement confirmation;
replacing existing concepts still asks for confirmation.

## Español

### Título
Conserva el borrador al revisar y editar tu factura

### Resumen
Alterna entre las líneas y la revisión sin volver a guardar un borrador que no ha cambiado.

### Contenido
Esta actualización preparada mantiene la identidad del borrador durante la
creación. Al volver a Revisión se reutiliza el PDF guardado si no hay cambios;
las modificaciones actualizan el mismo borrador y restaurar los valores guardados
elimina el indicador de cambios pendientes. Guardar sigue siendo independiente de
emitir y enviar. Los errores conservan el trabajo; los resultados inciertos
mantienen las protecciones de recuperación existentes.

En móvil, las propuestas muestran unidades localizadas e importes alineados,
las confirmaciones aparecen centradas y el pie de revisión destaca la acción
adecuada. La barra del PDF ocupa una fila y agrupa las acciones secundarias en su
menú. Aplicar una propuesta de IA a una factura vacía no pide confirmar una
sustitución; reemplazar conceptos existentes sigue requiriendo confirmación.

## Verification and availability

Draft for internal review. Production build/typecheck, 50 unit checks and 119
desktop/mobile fixture browser checks passed (one desktop-only check skipped on
mobile). Two further focused runs checked PDF/footer bounds across all six phone
widths. Light/dark screenshots were visually inspected. No deployment,
customer-data write, announcement publication or physical-device certification
is implied. Session drafts remain scoped in memory; this change does not add
browser-reload or cross-device recovery.
