---
announcement_key: custom-invoice-appearance
status: draft
verification: focused_widget_tests_passed
release_status: unreleased
category: feature
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title

Customize the appearance of your invoices

### Summary

Choose a business color and one of three invoice formats for your documents.

### Content

Business administrators can choose Classic, Modern or Compact as the document format and select a preset color or enter a custom hex color. In Documents settings, the invoice preview is rendered from the actual sample PDF while receipt and quotation samples update alongside it, and each preview can be opened full screen. Draft previews use the current business settings. When an invoice is issued, Hexora preserves its selected appearance so the document remains visually consistent in downloads and email attachments.

## Español

### Título

Personaliza la apariencia de tus facturas

### Resumen

Elige un color de empresa y uno de los tres formatos disponibles para tus facturas.

### Contenido

Los administradores del negocio pueden elegir el formato Clásico, Moderno o Compacto y seleccionar un color predefinido o introducir un color hexadecimal personalizado. En los ajustes de Documentos, la vista previa de la factura se genera a partir del PDF real de ejemplo, mientras que las muestras de recibos y presupuestos se actualizan junto a ella, y cada vista puede abrirse a pantalla completa. Las vistas previas de los borradores utilizan la configuración actual del negocio. Cuando se emite una factura, Hexora conserva la apariencia seleccionada para que el documento mantenga el mismo diseño en las descargas y los archivos adjuntos por correo.

## Internal validation

- Document design settings layout, style and color selection, sample preview tabs, full-screen preview and A4 proportions are covered by focused widget tests at 320, 360, 390, 768, 1100 and 1440 dp.
- The invoice settings preview uses the backend PDF renderer and its loading, permission and retry states are covered by focused widget tests. Receipt and quotation previews remain illustrative in-app samples.
- Preservation of the appearance on issued documents was not re-verified in this task.
- Not yet verified on a physical device.
