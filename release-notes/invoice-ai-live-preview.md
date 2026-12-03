---
announcement_key: invoice-ai-live-preview
status: draft
verification: not_run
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

Preview invoice AI proposals before saving

### Summary

Switch between editing invoice lines and an unsaved PDF preview in the AI workspace.

### Content

The new Preview tab renders the proposed invoice with the current PDF template, including its client, line items, amounts, discounts, and invoice-wide note. Switch back to the editor to change lines, then reopen Preview to refresh the PDF. The proposal remains unsaved until the user applies it. If the PDF is unavailable, the editor keeps the proposed lines and offers a retry.

## Español

### Título

Previsualiza las propuestas de facturas de la IA antes de guardar

### Resumen

Alterna entre la edición de líneas y una vista previa PDF sin guardar en el espacio de trabajo de la IA.

### Contenido

La nueva pestaña Vista previa genera el PDF de la factura propuesta con la plantilla actual, el cliente, los conceptos, los importes, los descuentos y la nota general. Vuelve al editor para cambiar las líneas y abre de nuevo Vista previa para actualizar el PDF. La propuesta permanece sin guardar hasta que el usuario la aplica. Si el PDF no está disponible, el editor conserva las líneas propuestas y ofrece la opción de reintentar.

## Pending workspace refinement — English

The invoice AI workspace places the conversation beside a structured proposal.
Review concepts, quantities, units, prices, discounts and VAT before confirming
Apply and continue or Apply and edit. Discard keeps the current editor lines.
Mobile stacks the panels and provides a shortcut to review the proposal. This
refinement is not deployed; the existing PDF availability rules remain unchanged.

## Mejora del espacio de trabajo pendiente — Español

El chat de facturas sitúa la conversación junto a una propuesta estructurada.
Revisa conceptos, cantidades, unidades, precios, descuentos e IVA antes de confirmar
Aplicar y continuar o Aplicar y editar. Descartar conserva los conceptos actuales.
En móvil, los paneles se apilan y un acceso directo permite revisar la propuesta.
Esta mejora no está desplegada; se mantienen las condiciones actuales de acceso al PDF.

## Verification scope

The new structured workspace uses the existing invoice calculation functions.
Other taxes/withholdings are not available in the current draft calculation model;
no values are invented. The earlier PDF-preview claims above are separate historical
draft scope and are not newly certified by this workspace task.

Workspace verification: production build, 26 unit checks and 14 focused browser
checks passed; latest visibility and action checks also passed on desktop/mobile.
Physical-device and live-account validation remain pending. New invoice AI rows do
not provide discount fields; existing row discounts remain preserved. No new tax
or withholding support was introduced. No deployment or publication performed.

### Pending save-before-review improvement

English: When you continue from Lines (step 3), Hexora asks to save an unsaved invoice
draft before opening Review and its PDF preview. Cancelling or a failed save keeps
your current step and content. Saving the draft does not issue or send the invoice.

Español: Al continuar desde Líneas (paso 3), Hexora pide guardar el borrador pendiente
antes de abrir Revisión y la vista previa PDF. Si cancelas o falla el guardado,
se conservan el paso y los datos. Guardar el borrador no emite ni envía la factura.

Save-before-review validation: production build/typecheck and four desktop/mobile
fixture checks passed, including cancellation, save failure, successful draft save
and AI application followed by separate save confirmation. Not deployed.
