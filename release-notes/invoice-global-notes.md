---
announcement_key: invoice-global-notes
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

Invoice-wide notes stay outside line items

### Summary

Add a note that applies to the whole invoice without repeating it under each billed concept.

### Content

Pending fix: saving a note revision on an issued invoice now authorizes only the supported template transition, provided the same save records the previous appearance, author, reason and incremented version. Direct appearance mutations remain blocked. If preservation still prevents saving, the editor retains the changes and displays a localized recovery message. Regression checks for this authorization are prepared, not executed on the VM.

Additional safeguards process unambiguous date-removal requests directly and require clarification for an unspecified line. New or changed AI service dates require a complete date in the latest message; dates read from attachments must be confirmed in chat or entered manually. Cleared dates carry a persistent flag so PDF fallbacks cannot restore them from legacy values or headings. Regression checks are prepared but have not been run on the VM. No historical-document migration is required.

Pending changes also preserve explicit service-date removal when applying AI revisions, including dates previously inherited from headings. The AI is instructed to ask for a missing year and keep incident dates in the general note. New PDF template versions give the note compact spacing, a restrained label and readable multiline text. Previous template versions and stored historical PDFs remain unchanged; an explicitly saved note revision can adopt the new styling while retaining the prior version in history. Runtime verification has not been performed.

The invoice form and AI review use the same multiline note editor with clear customer visibility guidance. Users can edit the note directly, remove it with an undo option, and see when a change is waiting to be saved. Editing the proposed note refreshes the PDF when Preview is reopened.

The invoice AI can propose a separate invoice-wide note and show it for review before saving, even when the note is the only requested change. Existing invoice concepts stay in the review, and saving the note does not duplicate lines. Its written response remains visible beside the proposed draft, including any clarification it needs about measurement units. New invoice PDFs display the note once beneath the line table. Audited revisions of issued invoices can also use the note section while retaining the previous appearance in version history.

## Español

### Título

Notas generales fuera de las líneas de factura

### Resumen

Añade una nota para toda la factura sin repetirla bajo cada concepto facturado.

### Contenido

Corrección pendiente: al guardar una revisión de nota en una factura emitida, se autoriza únicamente la transición de plantilla admitida, siempre que el mismo guardado registre la apariencia anterior, el autor, el motivo y la nueva versión. Los cambios directos de apariencia siguen bloqueados. Si la protección impide guardar, el editor conserva los cambios y muestra un mensaje localizado para recuperarlos. Las comprobaciones de regresión de esta autorización están preparadas, sin ejecutar en la VM.

Las protecciones adicionales procesan directamente las peticiones inequívocas de eliminar fechas y piden aclaración cuando no se especifica la línea. Las fechas nuevas o modificadas por IA requieren una fecha completa en el último mensaje; las leídas de archivos adjuntos deben confirmarse en el chat o introducirse manualmente. Las fechas eliminadas conservan una marca persistente para que el PDF no las recupere de valores antiguos o encabezados. Se han preparado comprobaciones de regresión, sin ejecutarlas en la VM. No se requiere migración de documentos históricos.

Los cambios pendientes también conservan la eliminación explícita de fechas de servicio al aplicar revisiones de IA, incluidas las heredadas de encabezados. Se indica a la IA que pregunte por el año cuando falte y mantenga las fechas de incidentes en la nota general. Las nuevas versiones de plantilla PDF muestran la nota con espaciado compacto, una etiqueta discreta y texto de varias líneas legible. Se conservan las plantillas anteriores y los PDF históricos; una revisión de nota guardada explícitamente puede adoptar el nuevo estilo conservando la versión anterior en el historial. No se ha realizado verificación en ejecución.

El formulario y la revisión con IA comparten un editor de nota de varias líneas que indica claramente su visibilidad para el cliente. Se puede editar directamente, quitar con opción de deshacer y ver cuándo hay un cambio pendiente de guardar. Al editar la nota propuesta, el PDF se actualiza al volver a abrir Vista previa.

La IA de facturas puede proponer una nota general y mostrarla para revisión antes de guardar, incluso cuando la nota sea el único cambio solicitado. Los conceptos existentes permanecen en la revisión y al guardar la nota no se duplican líneas. Su respuesta escrita permanece visible junto al borrador, incluidas las aclaraciones que necesite sobre unidades de medida. Los nuevos PDF muestran la nota una sola vez debajo de la tabla de conceptos. Las revisiones auditadas de facturas emitidas también pueden usar esta sección y conservan la apariencia anterior en el historial de versiones.
