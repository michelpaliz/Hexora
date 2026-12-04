---
announcement_key: sending-preview-images
status: draft
verification: local_build_unit_and_browser_tests_passed
release_status: unreleased
category: bug_fix
---

## English

### See your email signature before sending invoices

Prepared fix: outgoing invoice reviews display HTTPS logos and icons in the
business footer and email templates instead of blocking them. Previewing does not
send an email. Confirmation, attachments and sending behaviour remain unchanged.
The preview remains sandboxed; scripts and forms are blocked, image requests omit
the referrer, and incoming-mail remote-image blocking stays unchanged.

## Español

### Revisa tu firma de correo antes de enviar facturas

Corrección preparada: la revisión de envíos muestra los logotipos e iconos HTTPS
del pie de empresa y de las plantillas, en lugar de bloquearlos. Abrir la vista
previa no envía ningún correo. Se conservan la confirmación, los adjuntos y el
comportamiento del envío. La vista previa sigue aislada, con scripts y formularios
bloqueados, sin enviar la página de referencia al cargar imágenes. Los correos
recibidos siguen bloqueando las imágenes remotas.

## Verification

TypeScript/production build, 14 mail/sending unit tests and eight desktop/mobile
sending browser cases passed using API fixtures. The regression checks decoded
image dimensions, absent Authorization/Referer headers, sandbox/script isolation,
and zero sends on review. No real emails were sent. HTTPS image URLs must still
be valid and reachable; this does not repair broken URLs or unsupported CID images.
