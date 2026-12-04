---
announcement_key: invoice-ai-generation-recovery
status: published
verification: passed
release_status: released
category: bug_fix
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title
More reliable invoice AI conversations

### Summary
More reliable invoice AI follow-ups and clearer error recovery in Hexora’s React web app.

### Content
In Hexora’s React web app, invoice AI follow-ups use the correct chat format, and requests for more information no longer appear as invalid proposals. A single clear error offers Retry while retaining your text and attachment. You can continue with manual lines, and the message input adapts to narrow screens and long text. Proposed invoice lines still require review and application.

## Español

### Título
Conversaciones de IA de facturas más fiables

### Resumen
Seguimientos de IA más fiables y recuperación de errores más clara en la aplicación web React de Hexora.

### Contenido
En la aplicación web React de Hexora, los mensajes de seguimiento usan el formato correcto y las preguntas de aclaración ya no aparecen como propuestas inválidas. Un único error claro permite reintentar sin perder el texto ni el archivo adjunto. Puedes continuar con líneas manuales y el campo de mensaje se adapta a pantallas estrechas y textos largos. Las líneas propuestas siguen requiriendo revisión y aplicación.

### Internal verification

See `hexora-web-react/docs/design/invoice-ai-recovery.md`. Automated request, recovery and responsive tests use mocked responses. Real model/attachment extraction and physical mobile keyboards were not exercised. Publication approved by the user on 2026-12-03. Automated checks passed; the live/device limitations above remain.

Published through the Hexora news administration endpoint on 2026-12-03; verified one published entry, authenticated visibility and news placement. No push notification was requested.
