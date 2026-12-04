---
announcement_key: react-web-preview
status: published
verification: calendar layout build/typecheck, 7 calendar unit tests and 50 desktop/mobile calendar fixture checks passed; Telegram selected chat 226 unit tests and 38 desktop/mobile Telegram/Business Chat fixture checks passed on the production bundle; live authorized parity validation pending
release_status: released
category: feature
---

## Publication record — 2026-12-03

Published with explicit user approval through the authenticated announcement review
endpoint. Announcement ID: `6b11b4931b288f9f14bb37e5`; key: `react-web-preview`.
Audience: signed-in users; placements: Home and News. No push notification requested.
The customer-facing English and Spanish copy below is the published subset.
The earlier development notes following it remain historical verification records,
not published content. Device microphone and authenticated workflow validation
remain pending. An unrelated malformed backend release note prevented the review
page from loading; the existing upload script validated this release in isolation,
then the normal authenticated publish endpoint returned published status.

## English
### Title
A clearer, more spacious Hexora web workspace
### Summary
The latest web update brings compact navigation, more room for your work and improvements to document editing.
### Content
Hexora web has been updated with a unified navigation tree and workspace tabs, compact search and action toolbars, and layouts that adapt to smaller screens.

Document editing includes clearer review steps and PDF previews. This update also fixes the invoice AI conversation layout and keeps its send controls accessible on mobile.

The web migration continues. Availability depends on your permissions and enabled business features; some workflows remain in the previous interface. Real-device microphone validation is still pending.

## Español
### Título
Un espacio de trabajo web más claro y amplio
### Resumen
La última actualización web incorpora navegación compacta, más espacio para trabajar y mejoras en la edición de documentos.
### Contenido
Hexora web se ha actualizado con un árbol de navegación unificado y pestañas de trabajo, barras compactas de búsqueda y acciones, y diseños adaptados a pantallas pequeñas.

La edición de documentos incluye pasos de revisión más claros y vistas previas PDF. También se corrige el diseño de la conversación de IA de facturas y se mantienen accesibles sus controles de envío en el móvil.

La migración web continúa. La disponibilidad depende de tus permisos y de las funciones habilitadas para tu empresa; algunos flujos siguen en la interfaz anterior. La validación del micrófono en dispositivos reales sigue pendiente.

### Internal development history (not published)


Deployment update / Actualización del despliegue — 2026-12-03 18:24 UTC:
The current React working tree, including the integrations and local changes
recorded below, was deployed with the authorized deployment script. Earlier
“local, not deployed” notes describe their state before this deployment.
274 unit tests, TypeScript, build and deployment health checks passed; one test
was skipped. Real microphone/device and authenticated workflow validation remain
pending. This announcement remains an unpublished draft.

Se desplegó el árbol de trabajo actual de React, incluidas las integraciones y
los cambios locales descritos abajo, mediante el script autorizado. Las notas
anteriores «local, sin desplegar» corresponden al estado previo. Pasaron 274
pruebas unitarias, TypeScript, compilación y comprobaciones del despliegue; una
prueba se omitió. La validación con micrófono/dispositivo real y flujos autenticados
sigue pendiente. Este anuncio continúa como borrador sin publicar.


Invoice bank linking (local, not deployed): The invoice’s Link tab now reviews
suggested bank matches and offers searchable, paginated manual selection of unlinked
incoming transactions. Linking requires confirmation and banking access, refreshes
the invoice and bank data, and blocks repeats after an uncertain result. Live
reconciliation validation remains pending.

Vinculación bancaria de facturas (local, sin desplegar): La pestaña Vincular permite
revisar coincidencias sugeridas y seleccionar ingresos sin vincular mediante búsqueda
y paginación. Requiere confirmación y acceso bancario, actualiza los datos de factura
y banco y bloquea reintentos ante un resultado incierto. La validación real de la
conciliación está pendiente.

Business administration (local, not deployed): Home and Settings share the business
profile editor and now include member and private-document management. Administrators
can manage roles and invitations, and search, upload, update, replace, preview,
download and delete business documents with confirmations and scoped drafts.
Authenticated live validation remains pending.

Member management follow-up (local, not deployed): Invitation creation, role editing,
member removal, resend and revoke have explicit feedback and dismissible toasts.
Search handles accented names, missing profiles have readable fallbacks, and members
remain accessible if invitations fail to load. Failed email delivery does not undo a
saved invitation or encourage duplicate creation. Expired invitations can be resent
or revoked. TypeScript validation and the production build passed; no VM tests ran. Authenticated delivery,
role changes, removals and responsive browser checks remain pending.

Administración de empresa (local, sin desplegar): Inicio y Ajustes comparten el
editor del perfil e incorporan la gestión de miembros y documentos privados.
Los administradores pueden gestionar roles e invitaciones y buscar, subir, editar,
reemplazar, previsualizar, descargar y eliminar documentos con confirmaciones y
borradores aislados por empresa. La validación autenticada real está pendiente.

Mejoras de miembros (local, sin desplegar): Las invitaciones, edición de roles,
retirada de miembros, reenvíos y revocaciones muestran mensajes específicos y avisos
que se pueden cerrar. La búsqueda admite nombres con tildes y los perfiles incompletos
tienen textos alternativos. Un fallo al cargar invitaciones no bloquea los miembros.
Si falla el correo, se conserva la invitación para reenviarla sin crear duplicados.
Las invitaciones caducadas se pueden reenviar o revocar. TypeScript y compilación de producción validados; no se
ejecutaron pruebas en la VM. La validación autenticada y visual sigue pendiente.

Home sections (local, not deployed): Home now opens on a compact operational
summary with KPIs, shortcuts and brief agenda/activity previews. Internal tabs open
Business, Agenda, AI Assistant, Finance, Activity, Documents and What’s new on demand.
The selected section is retained across workspace tabs; company and fiscal details,
images, billing logo and subscription are grouped under Business. Permissions and
existing actions are preserved. This increment is pending release.

Secciones de Inicio (local, sin desplegar): Inicio abre un resumen operativo
compacto con indicadores, accesos rápidos y vistas breves de agenda y actividad.
Las pestañas internas muestran Empresa, Agenda, Asistente IA, Finanzas, Actividad,
Documentos y Novedades bajo demanda. La sección elegida se conserva al cambiar de
pestaña del espacio de trabajo; los datos fiscales, imágenes, logotipo de facturación
y suscripción se agrupan en Empresa. Se mantienen los permisos y las acciones
existentes. Esta mejora está pendiente de publicación.

Sidebar selection (local, not deployed): The current page has a stronger accent
background and left indicator, while expanded menus stay quieter. Compact icons
retain the active context, and selection follows workspace tabs and browser history.

Selección del menú lateral (local, sin desplegar): la página actual destaca con
un fondo de acento y un indicador lateral; los menús desplegados quedan más discretos.
Los iconos del menú compacto conservan el contexto activo y la selección sigue las
pestañas del espacio de trabajo y el historial del navegador.

Create Group (local, not deployed): A guided setup asks one question at a time,
with optional form mode, editable answers and a final review. Unfinished answers
stay in the current browser session for the same signed-in account. The setup
uses the existing business, billing, logo and invitation fields, adapts to phones,
and protects against duplicate groups after an uncertain response or failed image
upload. Desktop, tablet and phone fixture checks passed; live creation, image
upload and invitation delivery remain unverified.

Crear grupo (local, sin desplegar): la configuración guiada pregunta paso a paso,
con modo formulario opcional, respuestas editables y revisión final. Las respuestas
pendientes se conservan en la sesión actual del navegador para la misma cuenta.
Utiliza los campos existentes del negocio, facturación, logotipo e invitaciones,
se adapta al móvil y evita duplicar grupos tras una respuesta incierta o un fallo
al subir la imagen. Pruebas simuladas de escritorio, tableta y móvil superadas;
creación real, subida de imágenes y entrega de invitaciones pendientes de validar.

Telegram conversations (local, not deployed): An open Telegram chat now looks and
works like the current app. Forum groups show their topics as tabs, messages are
grouped by sender with your own on the right, and edited, forwarded and reply
details are visible. PDFs open in a preview inside Hexora. You can reply to a
message, send several files at once, and attach client invoices, receipts and
budgets, worker-hour PDFs or budgets directly from the composer. New messages appear
automatically. Fixture tests passed; validation with a real Telegram account is pending.

Conversaciones de Telegram (local, sin desplegar): un chat de Telegram abierto ahora
se ve y funciona como en la aplicación actual. Los grupos con temas muestran cada tema
como una pestaña, los mensajes se agrupan por remitente con los tuyos a la derecha y
se indica si un mensaje se ha editado, reenviado o responde a otro. Los PDF se abren
en una vista previa dentro de Hexora. Puedes responder a un mensaje, enviar varios
archivos a la vez y adjuntar desde el editor facturas, recibos y presupuestos de
clientes, PDF de horas de trabajadores o presupuestos. Los mensajes nuevos aparecen
automáticamente. Pruebas con datos simulados superadas; validación con una cuenta real
de Telegram pendiente.

Receipt register (local, not deployed): Recibos shows how many receipts each tab
holds, adds Sending and Taxable base columns with filters, explains failed sends on
hover, finds receipts by concept, notes or amount, and shows the record count and
filtered totals. Receipts without a currency appear in euros instead of a dash, and
issued receipts read "Issued"/"Emitido". Fixture tests passed; live validation is pending.

Registro de recibos (local, sin desplegar): Recibos indica cuántos recibos hay en cada
pestaña, añade las columnas Envío y Base imponible con filtros, explica los envíos
fallidos al pasar el cursor, encuentra recibos por concepto, notas o importe y muestra
el número de registros y los totales filtrados. Los recibos sin moneda aparecen en euros
en lugar de un guion y los emitidos indican «Emitido». Pruebas con datos simulados
superadas; validación real pendiente.

Interactive bank summary (local, not deployed): the Home bank summary lets you choose
all imported years, one year or a custom range of months, and shows income, expenses,
net movement and transactions with a chart you can view by year, quarter or month.
Months without imported statements are shown as gaps rather than zero, and each year
links to its transactions in Bank. Net movement is not accounting profit and total
volume is not your account balance. Fixture tests passed; live validation is pending.

Resumen bancario interactivo (local, sin desplegar): el resumen bancario de Inicio
permite elegir todos los años importados, un año o un rango de meses, y muestra
ingresos, gastos, movimiento neto y movimientos con un gráfico anual, trimestral o
mensual. Los meses sin extractos importados se muestran como huecos, no como cero, y
cada año enlaza a sus movimientos en Banco. El movimiento neto no es beneficio contable
y el volumen total no es el saldo de la cuenta. Pruebas con datos simulados superadas;
validación real pendiente.

Compact proposal editor (local, not deployed): templates now open from a
"Browse templates" dialog with descriptions and a preview. Title, subtitle and
introduction share one editor that grows with the text, with a single formatting bar
for the field you are editing, leaving more room for the PDF preview. Fixture tests
passed; live validation is pending.

Editor de propuestas más compacto (local, sin desplegar): las plantillas se abren desde
el diálogo "Explorar plantillas", con descripción y vista previa. Título, subtítulo e
introducción comparten un editor que crece con el texto y una única barra de formato
para el campo activo, dejando más espacio a la vista previa del PDF. Pruebas con datos
simulados superadas; validación real pendiente.

Proposal actions (local, not deployed): Propuestas can be duplicated as a new draft
that keeps the content and client but receives no number until issued. Several
proposals can be selected with Ctrl/Cmd or Shift, and the selected drafts deleted
after confirmation; issued proposals are kept. Before issuing, and in the details
panel, Hexora lists variables without a value, which would appear in brackets in
the PDF. Fixture tests passed; live validation is pending.

Acciones de propuestas (local, sin desplegar): las propuestas pueden duplicarse como
un nuevo borrador que conserva el contenido y el cliente, sin número hasta emitirse.
Se pueden seleccionar varias con Ctrl/Cmd o Mayús y eliminar los borradores
seleccionados tras confirmarlo; las propuestas emitidas se conservan. Antes de emitir,
y en el panel de detalles, Hexora indica las variables sin valor, que aparecerían
entre corchetes en el PDF. Pruebas con datos simulados superadas; validación real pendiente.

Business profile (local, not deployed): Home now offers inline business-name,
description, website and contact-email editing, separate profile-photo and invoice-logo
uploads, and setup guidance based on saved fiscal information. Fiscal settings open
in React with General, Contact, Documents and Region sections, explicit saving and
document-design preview. Drafts are retained across navigation and failures. Images
save independently; changing defaults does not rewrite historical documents.
Build/typecheck, 8 unit checks, 40 development browser fixtures and 24 production-build
browser fixtures passed. Live account writes and real-device validation are pending.

Perfil del negocio (local, sin desplegar): Inicio permite editar el nombre comercial,
la descripción, la web y el correo de contacto, subir por separado la foto del negocio
y el logo de facturación y revisar la configuración a partir de los datos guardados.
Los datos fiscales se editan en React mediante General, Contacto, Documentos y Región,
con guardado explícito y vista previa del diseño. Los borradores se conservan al navegar
y ante errores. Las imágenes se guardan por separado; los nuevos valores no reescriben
documentos históricos. Compilación, 8 pruebas unitarias, 40 pruebas de navegador en
desarrollo y 24 sobre la compilación de producción superadas. Pendientes las escrituras
con cuentas reales y la validación en dispositivos físicos.

Home workday (local, not deployed): Compact week/date navigation, task counts,
clear empty states and separated working conditions improve scanning. Upcoming
events exclude events already shown for the selected day. Existing actions remain.

Jornada de Inicio (local, sin desplegar): Navegación semanal y de fecha compacta,
recuento de tareas, estados vacíos claros y condiciones de trabajo separadas.
Los próximos eventos no repiten los ya mostrados para el día seleccionado.
Se conservan las acciones existentes.

Receipt dates (local, not deployed): Receipt creation now separates Client,
Dates, Lines and Review. Date and notes remain in the draft; an invalid date
prevents advancing to lines. No invoice-only due-date field is added.

Fechas del recibo (local, sin desplegar): La creación separa Cliente, Fechas,
Líneas y Revisión. La fecha y las notas se conservan en el borrador; una fecha
no válida impide avanzar a las líneas. No se añade vencimiento al recibo.

Banking summary refinement (pending deployment): clearer yearly comparisons,
consistent income/expense colours, annual net amounts and labelled movement counts
and volume. The responsive layout retains imported-data scope and financial rules.

Mejora del resumen bancario (pendiente de despliegue): comparación anual más clara,
colores coherentes para ingresos y gastos, importes netos por año y recuentos y
volúmenes etiquetados. El diseño adaptable conserva el alcance de los datos
importados y las reglas financieras.

Deployment update (internal draft): React now serves `/hexora/`; Flutter remains
at `/hexora-flutter/`. The cutover was explicitly approved with known migration
gaps. Public startup checks passed; authenticated workflow parity remains pending.
Earlier unreleased notes below retain their original scope/verification caveats.

Actualización de despliegue (borrador interno): React sirve ahora `/hexora/`;
Flutter permanece en `/hexora-flutter/`. El cambio se aprobó explícitamente con
limitaciones de migración conocidas. Se verificó el arranque público; queda
pendiente validar los flujos autenticados. Las notas anteriores conservan sus
advertencias originales de alcance y verificación.

Shared document creation (development draft): receipts and itemized quotations
reuse the invoice-style wizard, AI conversation/proposal layout and JSON editor.
AI changes require review and explicit application; saving and issuing remain
separate. Their AI endpoints require a saved draft, prepared only after confirmation.
Receipt pricing and quotation taxes retain their own rules. Quotation templates
remain separate. Not released; live AI/PDF parity remains pending.

Creación compartida de documentos (borrador de desarrollo): recibos y presupuestos
por partidas reutilizan el asistente de pasos, el diseño de conversación/propuesta
de IA y el editor JSON. Los cambios de IA requieren revisión y aplicación explícita;
guardar y emitir siguen siendo acciones separadas. Sus API de IA requieren un
borrador guardado, que se prepara solo tras confirmar. Se conservan las reglas
propias de precios de recibos e impuestos de presupuestos. Las plantillas siguen
separadas. Aún no publicado; pendiente de validar la paridad de IA/PDF real.

Recurrence editing (development draft): existing recurrences open on the scheduling
rule with a side-by-side change summary, invoice-date choices and add/remove date
exceptions. Template, generated invoices and activity stay accessible without
discarding the draft. Saving still requires a server preview and confirmation;
existing invoices are preserved. Pause/resume, cancellation and generation remain
in the existing details controls. Not released or live-scheduler verified.

Edición de recurrencias (borrador de desarrollo): las recurrencias existentes se
abren en la regla de programación con resumen de cambios, opciones de fecha de
factura y fechas excluidas que se pueden añadir o quitar. Plantilla, facturas
generadas y actividad se consultan sin perder el borrador. Guardar sigue requiriendo
vista previa del servidor y confirmación; se conservan las facturas existentes.
Pausa, reanudación, cancelación y generación permanecen en los controles de detalle.
Aún no publicado ni verificado con el programador real.

Composer layout (development draft): Manual mode uses the available width;
Selective mode adds a customer → invoices → review panel. Search customers, hide
inactive records, review PDF attachments and switch modes without losing the
message. Missing recipient addresses keep sending disabled. The responsive layout
stacks the selector above the editor on narrow screens. Existing plain-text/HTML
editing remains; the Flutter rich-text toolbar is not yet migrated. Not released.

Diseño del redactor (borrador de desarrollo): el modo Manual utiliza todo el ancho;
el modo Selectivo añade el panel cliente → facturas → revisión. Busca clientes,
oculta los inactivos, revisa los PDF y cambia de modo sin perder el mensaje.
Sin destinatario, el envío permanece desactivado. En pantallas estrechas el selector
aparece sobre el editor. Se conserva la edición de texto/HTML; la barra de formato
enriquecido de Flutter aún no está migrada. Aún no publicado.

Calendar editing (development draft): create, edit and confirm deletion of events
in React with existing business permissions. Saving blocks duplicate submissions
and further field changes; validation errors preserve the draft. Desktop/mobile
fixture checks cover these flows; live calendar validation remains pending.

Edición del calendario (borrador de desarrollo): crea, edita y confirma la eliminación
de eventos en React respetando los permisos del negocio. El guardado bloquea envíos
duplicados y cambios adicionales; los errores conservan el borrador. Flujos probados
con datos simulados en escritorio y móvil; pendiente de validar con datos reales.

Invoice email composition (development draft): select a customer's saved email,
search issued invoices and review their PDFs directly in the React composer.
Recipient replacement requires confirmation, attachment choices survive tab
switches, and changed or unavailable invoices block sending. The final confirmation
lists the recipient and invoice attachments. Accepted sending does not confirm
delivery. Not released; live email delivery remains unverified.

Redacción de correos con facturas (borrador de desarrollo): selecciona el correo
guardado del cliente, busca facturas emitidas y revisa sus PDF desde React.
Sustituir destinatarios requiere confirmación; los adjuntos se conservan al cambiar
de pestaña y las facturas modificadas o no disponibles bloquean el envío. La
confirmación final muestra destinatarios y facturas. Un envío aceptado no confirma
la entrega. Aún no publicado; pendiente de validación de entrega real.

Invoice editing (development draft): issued invoices use the shared manual line
editor and AI proposal workflow. The list includes a direct Edit control. Changes
remain local until a confirmed save with a change reason; existing numbering and
server revision checks are retained. Live validation pending; not released.

Edición de facturas (borrador de desarrollo): las facturas emitidas utilizan el
editor de líneas compartido y las propuestas de IA. La lista incluye acceso directo
a Editar. Los cambios permanecen locales hasta confirmar el guardado con un motivo;
se conservan la numeración y las comprobaciones de revisión. Pendiente de validar
con datos reales; aún no publicado.

Unsaved invoice AI (development draft): select a client and describe the work or
attach a document to generate proposed lines without creating an invoice. Review
and edit locally; after applying, **Edit lines** opens the populated fields directly
and preserves local changes when returning to the conversation. A draft is created
only on explicit Save. Validation errors
preserve the conversation and proposal. Not released; live API validation pending.

IA para facturas sin guardar (borrador de desarrollo): selecciona un cliente y
describe el trabajo o adjunta un documento para generar líneas sin crear una
factura. Tras aplicar, **Editar líneas** abre los campos rellenados y conserva
los cambios locales al volver a la conversación. El borrador se crea solo al
pulsar Guardar.
Los errores conservan la conversación y la propuesta. Aún no publicado ni
verificado con la API real.

Invoice AI response compatibility (development draft): valid proposals with a missing
source excerpt are accepted in React instead of displaying a generic proposal
error. Financial validation and explicit review before applying remain in place.
Local regression coverage only; live validation and release remain pending.

Compatibilidad de respuestas de IA (borrador de desarrollo): React acepta propuestas
válidas sin extracto de origen en lugar de mostrar un error genérico. Se mantienen
las validaciones económicas y la revisión antes de aplicar. Verificación local;
pendiente de validación real y publicación.

Invoice AI chat (development draft): the React invoice creation flow now has a
focused welcome screen with suggested prompts and a compact image/PDF composer.
Failed requests retain text and attachments; proposals still require review and
confirmation before being applied to the unsaved editor. PDF previews remain
available through the existing invoice endpoint. Not released; live AI validation
is pending.

Chat IA de facturas (borrador de desarrollo): el flujo de creación de facturas en
React incorpora una bienvenida con sugerencias y un editor de mensajes compacto
con imágenes y PDF. Los errores conservan el texto y los adjuntos; las propuestas
requieren revisión y confirmación antes de aplicarse al editor sin guardar.
La vista previa PDF conserva el servicio existente. Aún no publicado; pendiente
de validación con el servicio de IA real.

Notification layout (development draft): a grouped inbox and responsive detail pane
show document metadata and recurrence/document shortcuts when supplied and authorized.
Viewing does not mark notifications read; explicit read/unread actions update only
the recipient's activity notification. Counts and filters refer to loaded data.
Local fixture verification only; live notification actions and release remain pending.

Diseño de notificaciones (borrador de desarrollo): bandeja agrupada y panel adaptable
con datos del documento y accesos a recurrencias/documentos cuando están disponibles
y autorizados. Abrirlas no las marca como leídas; las acciones explícitas de lectura
solo actualizan la notificación del destinatario. Los filtros y recuentos se aplican
a los datos cargados. Pruebas locales; pendientes la validación real y la publicación.

Table filters (development draft): Excel-style column menus now support sorting,
text matching, multiple values and date/number ranges in operational React tables.
Filters stay with each open workspace and reset when changing business. Where the
API returns a page, filters explicitly apply only to loaded records; use the main
search for broader results. Not released or live-data verified.

Filtros de tablas (borrador de desarrollo): los menús de columna tipo Excel permiten
ordenar, buscar texto, seleccionar valores y acotar fechas o números en las tablas
operativas de React. Los filtros se conservan al cambiar de pestaña y se reinician
al cambiar de negocio. Cuando la API devuelve una página, se indica que el filtro
solo afecta a los registros cargados; la búsqueda principal permite buscar más
allá. Aún no publicado ni verificado con datos reales.

Identity photos (development draft): available user photos and business logos now
appear in welcome/workspace controls, and Business Chat uses member photos.
Missing or failed photos fall back to initials or business icons. Not released.

Fotos de identidad (borrador de desarrollo): las fotos de usuario y los logotipos
disponibles aparecen en los controles de bienvenida y del espacio de trabajo;
Chat de empresa utiliza las fotos de sus miembros. Si faltan o fallan, se muestran
iniciales o iconos de negocio. Aún no publicado.

Utility bar refinement (development draft): compact logo and business controls share consistent heights and spacing. Business names truncate with full-name tooltips; weather shows an icon until a forecast is available. The position control remains accessible with the utility actions. Not released.

Mejora de la barra de utilidades (borrador de desarrollo): controles compactos de Hexora y empresa con alturas y espacios coherentes. Los nombres largos muestran su versión completa en una ayuda; el tiempo muestra un icono hasta disponer de una previsión. El control de posición sigue disponible junto a las acciones. Aún no publicado.

Navigation refinement (development draft): the React workspace keeps its existing
colour palette with consistent navigation icons, compact tree labels, a thin
sidebar scrollbar, clearer utility controls and unsaved-tab indicators. Active
tabs are kept fully visible when switching or resizing; keyboard navigation,
compact menus and access checks are preserved. One compact menu header now toggles the sidebar while preserving open branches, with collapse/expand tooltips. Not released.

Mejora de navegación (borrador de desarrollo): el espacio React mantiene su paleta
actual con iconos coherentes, etiquetas compactas, una barra de desplazamiento
discreta, controles más claros e indicadores de cambios sin guardar. Las pestañas
activas permanecen visibles al cambiar o redimensionar; se conserva la navegación
por teclado, el menú compacto y los permisos. Una única cabecera compacta permite compactar o expandir el menú conservando las ramas abiertas, con ayudas descriptivas. Aún no publicado.

Internal manual-income verification: build/typecheck, 66 combined-tree unit tests
and 18 dedicated desktop/mobile browser fixture checks passed. Live authorized
accounting integration and deployment remain pending; no production documents were
created, edited, issued or sent during validation.

Invoice-wizard increment: 74 unit tests and 20 desktop/mobile document fixture checks passed. Initial build/typecheck passed; subsequent full checks encountered concurrent missing translations in other modules (Notes, Telegram, then Workers). Final Vite bundling passed. Live validation and release remain pending.

Internal document-drawer verification: final build/typecheck, 72 unit tests,
8 desktop/mobile drawer checks, 18 existing document-editor checks and 4
quotation/PDF regression checks passed with fixtures. Desktop/mobile screenshots
inspected. Live accounting and real PDF-rendering parity remain pending.

Internal worker-directory verification: final build/typecheck and 78 combined-tree
unit tests passed. Sixteen desktop/mobile worker fixture checks passed, including
create/edit, scoped read-only permissions, uncertain-save protection, month ranges,
partner classification, draft retention, business-switch guarding and list recovery.
Desktop light/mobile dark screenshots were inspected. Live account verification
and complete Flutter workflow parity remain pending.

Internal Bank layout verification: three banking unit checks and two desktop/mobile
browser fixture checks and final build/typecheck passed. Live validation remains
pending.

Internal document-module verification: build/typecheck, 221 unit tests (one existing
skip), and 48 desktop/mobile fixture cases passed across the final suite and targeted
rerun. Live authenticated validation and release remain pending.

## English

The local recurring-invoice preview avoids repeated client-directory requests and
shows more specific loading errors. The reported live series-loading failure is
still under investigation; this is not a verified live-account fix.

The local preview presents document history as a compact timeline with authors,
dates, edit reasons, version transitions and expandable recorded changes. Older
entries without before/after values are identified clearly. Live validation is pending.

The local React preview separates Proposals from Quotations. Proposals contain
flexible commercial documents and their templates, images and variables. Quotations
contain structured financial documents and the existing invoice-conversion flow.
Each module has its own list, filters, creation action and workspace tabs. Existing
editors, identifiers, historical PDFs and proposal-specific conversion actions are
preserved. The shared bulk PDF export explicitly includes both modules. This is a
local preview change; live authenticated validation and release remain pending.

React bank transactions now show linked/unlinked invoice or expense status even
without a document number. Direct linking controls reuse the review/confirmation
flow; already-linked expenses are flagged. Linked does not mean fully paid.
Local preview only; live reconciliation verification remains pending.

Invoice lines in the local React preview now include property/unit, work concept, service date and editable checklists. Descriptions have visible input boundaries, and the added details are retained when saving and reviewing drafts. Explicit groups, composite concepts, payment changes and unsaved totals remain in current Hexora. Internal validation: build/typecheck, 99 unit tests and 24 desktop/mobile document fixture checks passed. Not deployed; live accounting parity remains pending.

### Detalle de líneas — Español

Las líneas de factura de la vista previa local incorporan vivienda/unidad, concepto de trabajo, fecha de servicio y checklists editables. La descripción se muestra como un campo editable y los datos se conservan al guardar y revisar el borrador. Grupos explícitos, conceptos compuestos, cambios de pago y totales sin guardar siguen en Hexora actual. No publicado; pendiente de validación contable real.

The local React preview includes manual expense creation with four steps,
document upload and persistent PDF/image preview, entered financial totals and
review before saving. Drafts remain when switching workspace tabs. OCR, line-level
editing, withholding and settlement workflows remain in Flutter. Not deployed;
live accounting and document-rendering verification are pending.

The local React send review now offers a PDF preview for each invoice attachment,
above the message as in Flutter, with loading, retry and close controls. Build and
desktop/mobile fixture checks passed; live PDF verification and release are pending.

Internal Business Chat verification: build/typecheck, 90 unit tests and 32 combined desktop/mobile chat/document fixture checks passed. Live account validation remains pending; no production messages were sent.

Business Chat in the local React preview now supports sending text, searchable conversation navigation, date separators and protected drafts for each conversation. Failed messages retain their text, and uncertain sends cannot be blindly retried. Refresh is manual; live presence, attachments, incidents, members and conversation management still use current Hexora. This is not a full chat-parity or deployed-release claim.

### Chat de empresa — Español

La vista previa local de React permite enviar texto, buscar conversaciones y ver mensajes por fecha, con borradores protegidos por conversación. Los fallos conservan el texto y los envíos inciertos bloquean reintentos para evitar duplicados. La actualización es manual; presencia en directo, adjuntos, incidencias, miembros y gestión de conversaciones siguen en Hexora actual. No publicado ni verificado como paridad completa.

### Business Chat workspace — local draft, 2026-12-03

Business Chat (local, not deployed) now uses the whole workspace like a messaging
app. The conversation list shows each conversation's latest message, time and
unread count, keeps search and refresh on one row, and can be hidden to give the
conversation more room. Messages from the same person in quick succession are
grouped under one name and avatar, your own messages are tinted, deleted messages
appear muted, and dates are compact separators. The message box grows for longer
text; Enter sends and Shift + Enter adds a line. Reading older messages is not
interrupted by refreshes, and a “Go to latest message” button returns you to the
end. On phones the list and the conversation are separate screens. Refresh is
still manual, and attachments and conversation management remain in current
Hexora.

Chat de empresa (local, sin desplegar) ocupa ahora todo el espacio de trabajo,
como una aplicación de mensajería. La lista muestra el último mensaje, la hora y
los no leídos de cada conversación, mantiene la búsqueda y la actualización en una
sola fila y se puede ocultar para dar más espacio a la conversación. Los mensajes
seguidos de una misma persona se agrupan bajo un solo nombre y avatar, los tuyos se
distinguen por color, los eliminados aparecen atenuados y las fechas son
separadores compactos. El cuadro de mensaje crece con textos largos; Intro envía y
Mayús + Intro añade una línea. Las actualizaciones no interrumpen la lectura de
mensajes anteriores y el botón «Ir al último mensaje» te lleva al final. En el
móvil, la lista y la conversación son pantallas separadas. La actualización sigue
siendo manual, y los adjuntos y la gestión de conversaciones siguen en Hexora
actual.

Internal validation (2026-12-03): typecheck passed; unit suite 266 passed, 1
existing skipped (4 new message-grouping, date-label and preview-parsing tests).
20 Business Chat desktop/mobile fixture checks pass, covering full-height geometry
(composer in view, one message scroller, 220–260 px sidebar, 48 px header),
grouping, deleted styling, bubble width, previews, scroll retention while reading,
history loading position, jump-to-latest, send scrolling, multiline input, empty
sends, sidebar collapse persistence, the capability popover, phone views, dark
theme and 320/768 px overflow. AI assistant, contextual planning, calendar,
Telegram, mobile-sections and compact-toolbars specs pass with the shared inline
composer and CSS changes. Previews rely on the API's existing optional
`lastMessage`; no backend change. Most other `workspace.spec.ts` cases currently
fail before reaching chat because of the separate navigation-tree change. Live
account validation pending; no production messages sent.

Internal validation caveat: the final shared-tree typecheck encountered new,
unrelated missing localization keys in invoice-lines.tsx after the sending build
had passed. Resolve those before release.

The local React invoice sending preview now groups invoices by customer and offers
pending/history/attention views, search and date filtering, recipient validation,
and a confirmation review with recommended messages and default-footer preview.
Uncertain or processing sends are not presented as completed. Advanced mail setup,
editing and retry workflows still use Flutter. Build, three contract tests and six
browser fixture checks passed; live verification and release remain pending.

Invoice client selection in the local preview is clearer: a compact selection panel, selected-client identity, expandable contact details and a shortcut to previous invoices when the current month is empty. Pagination is shown only when useful. This visual and navigation refinement is not deployed.

### Selección de cliente — Español

La vista previa local mejora la selección de cliente con un panel compacto, identificación del cliente elegido, datos de contacto desplegables y acceso a facturas anteriores cuando el mes está vacío. La paginación solo aparece cuando es necesaria. Mejora no publicada.

The local React preview now includes a dedicated recurring-invoices workspace:
search clients and concepts, filter status/frequency and upcoming runs, sort the
list, and inspect rules, templates, generated invoices and activity. Authorized
users can create and edit recurrences after reviewing dates and amounts calculated
by the server, or pause, resume, cancel and explicitly generate the next invoice.
Drafts survive tab changes; uncertain saves require checking existing records
before retrying. Existing issued invoices are preserved. This migration is not
published; live-account and complete Flutter parity validation remain pending.

The local Bank preview adopts a compact toolbar and transaction table with contact, notes and supplied document references, clearer amount badges and page ranges. Banking connections, imports and automatic matching continue in current Hexora. Currency is not inferred when the statement API omits it.

The local React Workers preview now follows the Flutter directory: Workers/Partners tabs with counts, search, month navigation, filters, list/card views and hourly-rate badges. Selecting a worker opens an inline editor; authorized users can create external workers and update profiles. View hours shows the selected month’s saved entries and server totals. Drafts survive workspace tab changes, and uncertain saves block duplicate submissions. Partner-account linking, time-entry editing and imports/exports remain in current Hexora. This is an unreleased local preview.

The Dates & terms step now groups currency, invoice date and optional due date in a responsive layout. Currency is included in the invoice save payload. The due date is explicitly local-only and is not included in the saved invoice or PDF; dates earlier than the invoice date are blocked. Internal checks: build/typecheck, 85 unit tests and 22 desktop/mobile document fixture checks passed. Not deployed; live parity remains pending.

### Fechas y condiciones — Español

El segundo paso agrupa moneda, fecha de factura y vencimiento opcional en un diseño adaptable. La moneda se incluye al guardar. El vencimiento se indica expresamente como local: no se incorpora a la factura guardada ni al PDF; no puede ser anterior a la fecha de factura. Vista previa no publicada, pendiente de validación real.

The local React Telegram preview now provides a Flutter-style chat list with
categories and unread counts, responsive conversations, and text/document sending
with recoverable per-chat drafts. Connection, forum topics and advanced exports
still open Flutter. Build, three contract tests and six desktop/mobile fixture
checks passed; live verification and release remain pending.

The local invoice creator now provides a four-step flow: client selection with issued-invoice history, issue date and notes, manual invoice lines, and review before saving. Drafts remain protected when switching tabs or businesses, and issuing still requires separate confirmation. This is a local preview; advanced invoice tools remain in current Hexora.

### Flujo de creación de facturas — Español

La vista previa local incorpora cuatro pasos: selección de cliente con historial de facturas emitidas, fecha de emisión y notas, líneas manuales y revisión antes de guardar. Los borradores siguen protegidos al cambiar de pestaña o negocio, y la emisión requiere una confirmación aparte. Las herramientas avanzadas continúan en Hexora actual. No publicado.

Quick notes now use a three-column board in the local React preview, with compact cards, creator/update details, latest change reasons, search and status filtering. The board stacks on mobile. The local preview now supports native creation, title/detail editing, status changes, deletion with a reason, and advisory column limits. Completion and reopening retain audit reasons; failed saves retain drafts and uncertain results block duplicate submissions. Client/assignee/due-date data remain view-only. This is not a production release; live API validation is pending.

Notas rápidas incorpora un tablero de tres columnas en la vista previa local de React, con tarjetas compactas, autor y modificación, último motivo de cambio, búsqueda y filtros de estado. En móvil se apilan las columnas. La vista previa permite crear y editar título y detalles, cambiar el estado, eliminar con motivo y configurar límites orientativos. Completar y reabrir conserva el motivo; los fallos mantienen el borrador y los resultados inciertos bloquean envíos duplicados. Clientes, responsables y fechas siguen siendo de consulta. No está publicado; la validación con la API real está pendiente.

The local assistant preview supports Guided and Ask modes with separate session conversations, contextual options and a responsive results panel. Banking/invoice tables use existing read endpoints for pagination and date filters and retain server totals. Export and confirmation actions still require current Hexora. Not deployed; live parity validation remains pending.

### Asistente guiado — Español

La vista previa local incorpora Guiado y Preguntar, conversaciones separadas durante la sesión, opciones contextuales y un panel adaptable de resultados. Las tablas bancarias y de facturas reutilizan las consultas existentes para paginar y filtrar fechas, conservando los totales del servidor. La exportación y confirmación siguen en Hexora actual. No publicado; pendiente de validación real de paridad.

Split navigation in the local React preview now separates the global menu from
Income and client-directory destinations on wide screens. Smaller screens keep
compact module controls, and changing layouts preserves the current page.

The local React preview opens invoice, receipt and quotation details in a Flutter-style right panel, with document data, lines, PDF preview/download, history and previous/next navigation. On mobile the panel fills the screen. Saved payment, delivery and internal-note information is shown when supported; linking, sending and internal-note editing still use current Hexora. This increment is not released.

The remaining Income menu entries now have native baseline screens in the local
React preview: individual client classification, basic client/service registration,
12-month client invoice statistics, pause/resume/cancel for existing recurring
invoice and receipt series, single-invoice email and quotation conversion.
Writes require review; uncertain outcomes block repeat submissions. This is not
full Flutter parity: recurring-series creation/editing, bulk sending and
classification, richer client records and complete cash-collection analytics
remain in current Hexora. Live account verification is pending.

In the local React preview, quick preferences adapt to the available screen height
and remain accessible above mobile navigation. Opening the panel moves keyboard
focus into it; Escape returns focus to its button. Not yet released.

The local React login preview now mirrors Hexora's Flutter welcome screen, with
responsive branding and feature tiles, English/Spanish selection, password
visibility and public news. Registration, password recovery and app downloads
continue through the existing Flutter experience. Four browser fixture checks,
TypeScript and bundling passed; live verification and release remain pending.

The local preview now matches Flutter’s workspace tab styling, with an open-tabs
folder menu, reopening closed sections and overflow arrows in place of the visible
scrollbar. Keyboard navigation and protected editor drafts remain supported.

Business Home in the local React preview now includes a personalized greeting,
invoice/payment and active-client counts, creation shortcuts, saved fiscal profile,
plan details and the permitted AI assistant shortcut. The existing paid-invoice
rule includes partial payments and is explained on screen. Profile editing, client
creation, expense entry, calendar and document creation now open native React
workflows. The new business-profile work above remains local and undeployed. Missing plan terms are not invented.

The local React calendar preview now includes month/week/day timelines, agenda and
upcoming/completed lists, tasks with reminders and assignees, event creation and
editing, series-wide actions, business hours and completion photos. Calendar AI
can prepare event or ordered-route proposals for review and explicit confirmation.
These are local-preview capabilities, not a released full-parity replacement.
Drag/resize, advanced recurrence exceptions, voice, durable AI history and live
refresh/analytics remain in Flutter. Authenticated parity validation is pending.


The left menu now supports Flutter-style unified and split navigation. Income
tools and client directories appear in context, while the grouped module switcher
keeps other sections accessible. Collapsed sections and parent selection are
preserved; keyboard dismissal and mobile popup sizing improve navigation. Calendar,
map and notifications remain available to business members with API authorization.

The local React preview includes the migrated quick-settings panel in the workspace
bar, with navigation/display options, top or bottom placement, bar visibility,
appearance and language. Preferences use the existing account API; failed saves
remain visible and can be retried. Live account verification is still pending.

The local income preview now includes manual creation and editing of standard
invoices, receipts and itemized quotations, plus a native receipts list. Users can
add/remove lines, edit notes and dates, save drafts and explicitly issue documents.
Issued edits require a reason and confirmation. Totals and numbering remain on the
server. Unsaved drafts survive workspace tab changes; ambiguous saves are blocked
from automatic retry. Advanced grouping, AI, templates, recurring documents,
advances and settlements still require the current application. This is a tested
local increment, not a released or fully migrated income module.

Bank now opens a native React viewer for transactions and imported-statement
history. Search, dates, income/expense filters and transaction details use existing
business-scoped APIs. Banking Premium and administrator access are required;
restricted access stays inline without unexpected dialogs. Bank connections,
statement uploads and automatic matching remain in current Hexora. This local preview
has not been validated against live banking records or deployed to production.

The local React workspace now has a shared bottom bar with business switching,
quick preferences, notification access and profile/sign-out controls. Desktop shows
a forecast range for the saved profile location, using the existing weather API.
Downloads and member management are labelled handoffs to current Hexora; unread
totals and live member presence are not yet migrated. Production is unchanged.

Premium features now has a local preview screen showing recorded plan terms and
business access to email, banking, AI and route optimization. Unrecorded prices and
dates remain unspecified. Activation requests and billing changes stay in the
current app; this does not establish feature parity in the preview.

The local preview now starts with a welcome page and explicit business selection,
including search, device-local favorites and published Hexora updates. Users can
return to the chooser from the workspace. Profile and business creation links
open the current app; profile-completion data is not yet connected. Compact business rows now align logos, names and
entry actions, with a combined search/favorites toolbar, accent-insensitive search
and clear recovery from empty results. This remains a local development preview.

El selector de negocios de la vista previa local presenta filas compactas con
logotipos, nombres y acciones alineados. La búsqueda y los favoritos comparten una
barra; la búsqueda admite nombres sin tildes y los resultados vacíos permiten
volver a todos los negocios. Los favoritos siguen guardándose en el dispositivo.
Cambio en desarrollo, aún no publicado.


Notes is included in the local preview for business members, with search, status
filters, pagination and details for clients, assignees and due dates. Native note
editing and advisory board limits are included in this development draft as
described above. Live notes validation is pending.

Income navigation now includes the 14 submenu entries from the current application,
grouped into Clients, Invoices, Itemized quotations and Receipts. Client, invoice
and quotation lists open in React. Other entries clearly explain that the workflow
still requires the current application; they are not newly migrated functionality.
Compact mode shows every authorized item without resetting collapsed groups.

Expenses is included in the local preview with vendor/document search, date filters,
pagination and details showing server-reported amounts. Uploads, OCR, editing and
reconciliation remain in the current application. Live expense validation is pending.

AI Assistant is being added to the local preview for authorized administrators
with the AI Chat feature. It supports questions, follow-ups and draft recovery.
Conversations remain in session memory; proposals are not applied by this preview.

Notifications now has a local read-only preview for messages addressed to you in
the selected business, with details, unread/important filters and older-message
loading. Filters apply to loaded messages; opening one does not change read status.

The local preview includes Emails with Inbox, Sent, Archive, Trash and Spam folders,
server search, cursor pagination and plain-text message reading. Access follows
business administrator and Premium email rules. The local email-functions increment
adds composition, replies, forwarding, attachments, isolated HTML reading, account
setup/sync, signatures and templates. Live authorized mailbox validation remains
pending; this is not a production release.

The local preview now includes an Azure Maps view of saved client locations,
search, pin selection and zoom controls. The location list remains usable if map
authentication fails. Live tile rendering and authorized data validation are pending.
Nested client-location responses supported by Flutter are now accepted in React,
so these valid responses no longer block map initialization. Fixture checks pass;
live Azure tile rendering remains unverified.

The local preview now includes Business Chat: find conversations, read message
history and load older messages. Replying, attachments and conversation management
remain in the current application. New messages are retrieved with Refresh.

### A new web workspace in development

We are preparing a browser-native Hexora workspace with the familiar navigation,
business selector and document surfaces. The first local preview focuses on
finding and reviewing invoices, with filters, per-currency summaries and PDF downloads.
It also includes client browsing with name search, active-status filters, pagination
and contact/billing details, plus service and provider directories with searchable
read-only details, isolated by selected business.
The service catalog adds name-prefix search, status filters and details for default
duration, work environment and weather sensitivity, without modifying records.
The calendar expansion described above replaces the initial read-only monthly agenda.

The current Hexora application and mobile apps remain in place. This preview is
not publicly available, is not a full replacement and has not completed live
business-data or performance parity validation. Publishing requires review and approval.

The local preview also includes quotation browsing, search, status filters, paged
results, server totals and PDF downloads. Quotation editing, templates and
conversion workflows remain in the current application. Live quotation validation
is pending.

The local worker directory adds name/job/reference search, active and archived filters,
pagination and read-only details for authorized users. Account administration, hours
and payments remain in the current application.

The local Telegram preview adds personal account selection, chat search, paged
history and authenticated document downloads. Sending, uploads, topics, account
connection and exports remain in the current application; live validation is pending.

The local main menu now follows the Flutter section groups and ordering, with
clear selection indicators. Income tools and client directories remain accessible
inside their modules. Unmigrated sections clearly refer users to current Hexora.

## Español

La vista previa local de facturas recurrentes evita solicitudes repetidas del
directorio de clientes y muestra errores de carga más precisos. El fallo comunicado
al cargar series sigue en investigación; la corrección no está verificada en una cuenta real.

La vista previa local muestra el historial de documentos como una línea temporal
compacta con autores, fechas, motivos, versiones y cambios registrados desplegables.
Los registros antiguos sin valores anteriores y nuevos se indican claramente.
La validación en una cuenta real sigue pendiente.

La vista previa local de React separa Propuestas y Presupuestos. Propuestas reúne
los documentos comerciales flexibles con sus plantillas, imágenes y variables.
Presupuestos reúne los documentos financieros estructurados y la conversión
existente a factura. Cada módulo tiene su listado, filtros, acción de creación y
pestañas independientes. Se conservan los editores, identificadores, PDF históricos
y acciones específicas de conversión de propuestas. La exportación conjunta de
PDF indica que incluye ambos módulos. La validación autenticada y la publicación
siguen pendientes; este cambio pertenece a la vista previa local.

Los movimientos bancarios de React muestran si tienen una factura o gasto
vinculado aunque falte el número del documento. Los controles directos reutilizan
la revisión y confirmación; se avisa de gastos ya vinculados. Vinculado no significa
pagado por completo. Vista previa local; pendiente verificar la conciliación real.

La vista previa local de React incorpora la creación manual de gastos en cuatro
pasos, con carga y vista previa persistente del PDF/imagen, resumen de importes
introducidos y revisión antes de guardar. El borrador se conserva al cambiar de
pestaña. OCR, edición de líneas, retenciones y liquidaciones siguen en Flutter.
No publicado; pendientes la verificación contable real y la visualización real de documentos.

La revisión de envíos local de React permite ver el PDF de cada factura adjunta,
encima del mensaje como en Flutter, con carga, reintento y cierre. Pasaron la
compilación y las pruebas controladas de escritorio/móvil; quedan pendientes la
verificación con PDFs reales y la publicación.

Nota interna de validación: la comprobación final del árbol compartido detectó
nuevas claves de traducción ausentes en invoice-lines.tsx, ajenas a este cambio,
después de compilar los envíos correctamente. Deben resolverse antes de publicar.

La vista previa local de envíos de facturas en React agrupa las facturas por
cliente e incorpora pendientes, historial, avisos, búsqueda, filtros de fechas,
validación del destinatario y revisión con mensajes recomendados y vista previa del
pie predeterminado. Los envíos inciertos o en proceso no se muestran como
completados. La configuración, edición y reintentos avanzados siguen en Flutter.
Pasaron la compilación, tres pruebas de contratos y seis pruebas de navegador con
datos controlados; quedan pendientes la verificación real y la publicación.

La vista previa local de React incorpora una pantalla dedicada a facturas
recurrentes: búsqueda por cliente y concepto, filtros por estado, frecuencia y
próximas emisiones, ordenación y consulta de reglas, plantillas, facturas generadas
y actividad. Los usuarios autorizados pueden crear y editar recurrencias tras
revisar fechas e importes calculados por el servidor, o pausar, reanudar, cancelar
y generar explícitamente la próxima factura. Los borradores se conservan al
cambiar de pestaña; un resultado incierto requiere comprobar los registros antes
de repetir. Las facturas ya emitidas se conservan. No está publicado; la validación
con cuentas reales y la paridad completa con Flutter siguen pendientes.

La vista local de Banco incorpora una barra compacta y una tabla de movimientos con contacto, notas y referencias de documentos facilitadas por el servidor, importes destacados e intervalos de paginación. Las conexiones bancarias, importaciones y coincidencias automáticas continúan en Hexora actual. No se presupone la moneda cuando la API del extracto no la indica.

La vista previa local de Trabajadores en React sigue el directorio de Flutter: pestañas Trabajadores/Socios con contadores, búsqueda, navegación mensual, filtros, vistas de lista/tarjetas y tarifas por hora. Seleccionar un trabajador abre el editor lateral; los usuarios autorizados pueden crear trabajadores externos y editar sus perfiles. Ver horas muestra los registros guardados y totales del servidor del mes seleccionado. Los borradores se conservan al cambiar de pestaña y los guardados inciertos bloquean envíos duplicados. Vincular cuentas de socios, editar horas e importar/exportar siguen en Hexora actual. Esta vista previa local aún no está publicada.

La vista previa local de Telegram en React incorpora la lista de chats de Flutter,
categorías y contadores de mensajes sin leer, conversaciones adaptables y envío de
texto/documentos con borradores recuperables por chat. La conexión, los temas de
foros y las exportaciones avanzadas siguen abriéndose en Flutter. Pasaron la
compilación, tres pruebas de contratos y seis pruebas de navegador con datos
controlados; quedan pendientes la verificación real y la publicación.

La navegación Separada de la vista previa local de React distingue el menú global
de las opciones de Ingresos y directorios de clientes en pantallas amplias. Las
pantallas pequeñas mantienen controles compactos; cambiar de diseño conserva la
página actual.

La vista previa local de React abre el detalle de facturas, recibos y presupuestos en un panel derecho inspirado en Flutter, con datos, líneas, vista previa y descarga del PDF, historial y navegación anterior/siguiente. En móvil ocupa toda la pantalla. Muestra los datos guardados de pago, envío y nota interna cuando corresponda; vincular, enviar y editar notas internas siguen en Hexora actual. Esta mejora aún no está publicada.

Las entradas restantes de Ingresos ya tienen pantallas nativas básicas en la
vista previa local de React: clasificación individual, alta básica de clientes
y servicios, estadísticas de facturas por cliente de 12 meses, pausa/reanudación/
cancelación de series recurrentes existentes, envío individual de facturas y
conversión de presupuestos. Los cambios requieren revisión y los resultados
inciertos bloquean los reintentos. No supone paridad completa con Flutter:
crear/editar recurrencias, operaciones masivas, fichas avanzadas y análisis
completo de cobros siguen en Hexora actual. La verificación real está pendiente.

En la vista previa local de React, las preferencias rápidas se ajustan a la altura
disponible y siguen accesibles sobre la navegación móvil. Al abrir el panel, el
foco del teclado entra en él; Escape lo devuelve a su botón. Aún no publicado.

El acceso de la vista previa local de React sigue ahora la bienvenida de Flutter,
con diseño adaptable, selección español/inglés, visibilidad de contraseña y
novedades públicas. El registro, la recuperación y las descargas siguen abriéndose
en Flutter. Pasaron cuatro pruebas de navegador con datos controlados, TypeScript
y el empaquetado; quedan pendientes la verificación real y la publicación.

La vista previa local adopta las pestañas de Flutter: menú de carpeta con pestañas
abiertas, reapertura de secciones cerradas y flechas de desplazamiento en lugar de
la barra visible. Se mantienen la navegación por teclado y la protección de borradores.

Inicio del negocio en la vista previa local de React incluye un saludo personal,
contadores de facturas/pagos y clientes activos, accesos rápidos, perfil fiscal,
plan y acceso al asistente IA cuando está permitido. La regla existente de facturas
pagadas incluye pagos parciales y se explica en pantalla. Editar el perfil, crear
clientes, registrar gastos, calendario y creación de documentos abren flujos nativos
de React. Los cambios del perfil descritos arriba siguen siendo locales, sin desplegar. No se inventan datos del plan.

La vista previa local del calendario React incorpora mes/semana/día, agenda,
próximos/completados, tareas con recordatorios y asignación, creación y edición de
eventos, acciones sobre series, horario laboral y fotos de finalización. La IA
prepara propuestas de eventos o rutas ordenadas para revisión y confirmación
explícita. No es un reemplazo publicado con paridad completa: arrastrar/redimensionar,
excepciones de recurrencia avanzadas, voz, historial persistente de IA y actualización
en vivo/analítica siguen en Flutter. Falta validación autenticada de paridad.


El menú izquierdo incorpora navegación unificada y separada como Flutter. Las
herramientas de ingresos y los directorios de clientes aparecen en su contexto,
y el selector agrupado permite acceder a las demás secciones. Se conservan los
grupos contraídos y la selección del módulo; el cierre con teclado y el tamaño del
menú móvil facilitan la navegación. Calendario, mapa y notificaciones permanecen
disponibles para miembros de la empresa con autorización de la API.

La vista previa local de React incluye el panel migrado de ajustes rápidos en la
barra principal: navegación, visualización, posición, visibilidad, apariencia e
idioma. Las preferencias utilizan la API de la cuenta; los errores al guardar se
muestran y permiten reintentar. La verificación con cuentas reales sigue pendiente.

La vista previa local de ingresos incorpora creación y edición manual de facturas,
recibos y presupuestos desglosados estándar, además del listado nativo de recibos.
Permite añadir/eliminar líneas, editar notas y fechas, guardar borradores y emitir
documentos mediante confirmación. Las modificaciones de documentos emitidos exigen
un motivo. El servidor conserva los cálculos y la numeración. Los borradores se
mantienen al cambiar de pestaña; los resultados inciertos no se reintentan
automáticamente. Agrupaciones avanzadas, IA, plantillas, recurrencias, anticipos y
liquidaciones siguen en la aplicación actual. Es una mejora local, no una versión
publicada ni una migración completa de ingresos.

Banco abre un visor nativo de React para movimientos e historial de extractos
importados. La búsqueda, las fechas, los filtros de ingresos/gastos y los detalles
usan las API existentes por empresa. Se requiere Premium de banca y rol de
administración; el acceso restringido se muestra dentro de la sección, sin diálogos
inesperados. Las conexiones bancarias, la importación y las coincidencias automáticas permanecen
en Hexora actual. La vista previa local no se ha validado con registros bancarios
reales ni se ha desplegado en producción.

El espacio de trabajo local de React incorpora una barra inferior compartida con
selector de negocio, preferencias rápidas, notificaciones y controles de perfil
y cierre de sesión. En escritorio muestra el intervalo de temperaturas previsto
para la ubicación del perfil mediante la API existente. Descargas y miembros
enlazan explícitamente con Hexora actual; los totales sin leer y la presencia en
línea todavía no están migrados. Producción no cambia.

Funciones Premium cuenta con una pantalla en la vista previa local para consultar
las condiciones registradas del plan y el acceso de la empresa a correo, banca, IA
y optimización de rutas. Los precios y fechas sin registrar quedan sin especificar.
Las solicitudes de activación y los cambios de facturación siguen en la aplicación
actual; esto no implica que todas las funciones estén migradas a la vista previa.

La vista previa local comienza con una página de bienvenida y selección explícita
del negocio, con búsqueda, favoritos locales y novedades publicadas de Hexora.
Se puede volver al selector desde el espacio de trabajo. El perfil y la creación
de negocios se abren en la aplicación actual; el progreso del perfil todavía no
está conectado.

Notas se incluye en la vista previa local para los miembros de la empresa, con
búsqueda, filtros de estado, paginación y detalles de clientes, responsables y fechas
límite. La edición nativa y los límites orientativos se incluyen en este borrador
de desarrollo, como se describe arriba. La validación con datos reales está pendiente.

Ingresos incluye las 14 entradas del menú actual, agrupadas en Clientes, Facturas,
Presupuestos por partidas y Recibos. Las listas de clientes, facturas y presupuestos
se abren en React. Las demás entradas indican que el flujo sigue en la aplicación
actual; no representan funcionalidad ya migrada. El modo compacto muestra todos
los destinos autorizados sin perder el estado de los grupos.

Gastos se incluye en la vista previa local con búsqueda por proveedor o documento,
filtros de fechas, paginación y detalles con importes del servidor. La carga, el OCR,
la edición y la conciliación siguen en la aplicación actual. La validación con datos
reales de gastos está pendiente.

Se incorpora Asistente IA a la vista previa local para administradores autorizados
con la función Chat IA. Permite preguntas, seguimiento y recuperación del borrador.
Las conversaciones permanecen en la sesión; esta vista previa no aplica propuestas.

Notificaciones incorpora una vista previa local de solo lectura para los mensajes
dirigidos a ti en la empresa seleccionada, con detalle, filtros de no leídas e
importantes y carga de mensajes anteriores. Los filtros se aplican a mensajes
cargados; abrirlos no cambia su estado de lectura.

La vista previa local incluye Correos con Recibidos, Enviados, Archivo, Papelera
y Spam, búsqueda en el servidor, paginación y lectura de mensajes de texto.
Respeta el acceso de administrador y la función de correo Premium del negocio.
La ampliación local incorpora redacción, respuestas, reenvíos, adjuntos, lectura
HTML aislada, configuración y sincronización de cuenta, firmas y plantillas. La
validación con un buzón real autorizado está pendiente; no es una publicación en producción.

La vista previa local incorpora Azure Maps con ubicaciones guardadas de clientes,
búsqueda, selección de marcadores y controles de zoom. La lista sigue disponible
si falla la autenticación del mapa. La validación de mapas y datos reales está pendiente.
React acepta ahora las respuestas de ubicaciones anidadas compatibles con Flutter,
evitando que estos datos válidos bloqueen la carga del mapa. Las pruebas con datos
simulados pasan; la visualización real de Azure sigue pendiente de verificación.

La vista previa local incorpora Chat de empresa: busca conversaciones, consulta
el historial y carga mensajes anteriores. Las respuestas, los archivos y la
gestión de conversaciones siguen en la aplicación actual. Actualizar permite
consultar mensajes nuevos.

### Un nuevo espacio web en desarrollo

Estamos preparando un espacio de trabajo web de Hexora con la navegación habitual,
el selector de empresa y las superficies de documentos. La primera vista previa
local se centra en buscar y consultar facturas, con filtros, resúmenes por moneda
y descarga de PDF.
También permite consultar clientes con búsqueda por nombre, filtros de estado,
paginación y datos de contacto y facturación, además de directorios de servicios y
proveedores con detalles de solo lectura separados por empresa.
El catálogo de servicios añade búsqueda por inicio del nombre, filtros de estado y
detalles de duración, entorno de trabajo y sensibilidad al clima, sin modificar datos.
La ampliación del calendario descrita arriba sustituye la agenda mensual inicial de solo lectura.

La aplicación actual de Hexora y las aplicaciones móviles se mantienen. Esta vista
previa no está publicada ni sustituye la aplicación completa; aún requiere validar
datos reales autorizados y comparar el rendimiento. Su publicación necesita revisión
y aprobación.

La vista previa local también incluye consulta de presupuestos, búsqueda, filtros
de estado, paginación, importes del servidor y descarga de PDF. La edición, las
plantillas y las conversiones siguen en la aplicación actual. La validación de
presupuestos con datos reales está pendiente.

Internal quotation verification: production build/typecheck passed; three quotation
contract tests passed as part of the 24-test unit run; six desktop/mobile browser
fixture checks passed. Live authorized quotation validation remains pending.

El directorio local de trabajadores añade búsqueda por nombre, puesto y referencia,
filtros de activos y archivados, paginación y detalles de solo lectura para usuarios
autorizados. La gestión de cuentas, horas y pagos sigue en la aplicación actual.

Internal expense verification: build/typecheck and 40 unit tests passed, including
three expense contract tests. Six dedicated desktop/mobile fixture browser checks
passed against a saved production build. Not released; live validation pending.
<!-- Settings addition: internal draft, not deployed; live validation pending. -->

EN: The local React preview adds Settings for workspace language, theme and compact
navigation, with account and selected-business information. Settings now groups
navigation and appearance/language into compact sections, with account details
beside them on desktop and stacked on phones. Selected themes and pending-sync
retry feedback are clearer. This remains an unreleased development preview. Advanced business
administration remains in the current application. Preferences are not newly
synchronized across devices.

ES: La vista previa local de React añade Ajustes para idioma, tema y navegación
compacta, con información de la cuenta y empresa seleccionada. Ajustes agrupa
navegación y apariencia/idioma en secciones compactas, con los datos de cuenta
al lado en escritorio y apilados en móviles. Se distinguen mejor el tema elegido
y el aviso de sincronización pendiente con reintento. Sigue siendo una vista previa
de desarrollo sin publicar. La administración
avanzada sigue en la aplicación actual. No se añade sincronización de preferencias
entre dispositivos.

La vista previa local de Telegram añade selección de cuentas personales, búsqueda de
chats, historial paginado y descarga autenticada de documentos. El envío, los archivos,
los temas, la conexión de cuentas y las exportaciones siguen en la aplicación actual;
la validación con datos reales está pendiente.

Internal notes verification: production build/typecheck and 47 unit tests passed,
including three notes contract tests. Six dedicated desktop/mobile fixture browser
checks passed against a saved build. Not released; live validation pending.

El menú principal local sigue los grupos y el orden de Flutter, con indicadores
claros de selección. Las herramientas de ingresos y los directorios de clientes
siguen dentro de sus módulos. Las secciones pendientes remiten a Hexora actual.

Internal Premium verification: build/typecheck and 50 unit tests passed, including
three Premium contract tests. Four dedicated desktop/mobile fixture browser checks
passed against a saved production build. Live authorized validation pending.

Internal left-menu verification: build/typecheck and 66 unit tests passed; all 14
dedicated desktop/mobile menu/sidebar/Income fixture checks passed. Mobile light/dark
screenshots inspected. Live side-by-side acceptance remains pending; draft only.

Internal quick-preferences fix verification: build/typecheck and 72 unit tests
passed. Four desktop/mobile browser fixture checks passed against the production
build, including 568×320 viewport containment with both bar positions, scrolling,
collapse/recovery, keyboard focus, appearance, language, persistence and save retry.
Live account validation remains pending; status stays draft.

Internal split-navigation verification: full build/typecheck and 72 unit tests
passed; 12 desktop/mobile navigation, Income and quick-settings browser fixture
checks passed against an isolated production bundle. Desktop screenshot inspected.
Live acceptance remains pending; not published.


Calendar layout refinement (draft; local preview only):

EN: The calendar preview opens in a full-width week view closer to Flutter, with
compact view/date controls, equal day columns, a dedicated time gutter, week number
and current-time marker. Member filters and hourly-slot event drafts work alongside
search and date navigation. Calendar tools are collapsible and details appear only
when an event is selected. Event editing loads clients beyond the first page and
validates edited task dates; business hours remain read-only for viewers.

ES: La vista previa del calendario se abre en una semana a todo el ancho, más
cercana a Flutter, con controles compactos de fecha y vista, columnas iguales,
una escala horaria independiente, número de semana e indicador de hora actual.
Los filtros por usuario y los borradores desde una franja horaria complementan
la búsqueda y la navegación. Las herramientas se pueden plegar y los detalles
aparecen al seleccionar un evento. La edición carga clientes de todas las páginas,
valida las fechas de tareas editadas y respeta la consulta del horario laboral
sin permiso de edición.

Internal calendar-layout verification: final results are recorded in
`hexora-web-react/docs/migration-audit.md`. Browser checks use fixtures, not a live
account. Drag/resize, single-occurrence recurrence edits/removal, voice, live socket
refresh and full Insights remain outside this increment. Full live Flutter parity
and publication are pending. This announcement remains a draft.

Internal recurrence verification: full build/typecheck and 86 combined-tree unit
tests passed, including seven recurrence contract checks. Twenty-four desktop/mobile
browser fixture checks passed (14 recurrence checks and 10 navigation/Income checks)
against an isolated production bundle. Desktop/mobile light layouts and the Spanish
dark editor were inspected. No production series or invoices were created or changed.


Invoice step 3 layout refinement (draft; local preview only):

EN: Manual invoice creation now uses compact expandable line cards, an Item /
Discount / Note toolbar, line reordering and a Save draft action above the bottom
navigation. The payment card shows saved status; payment editing and JSON import
remain in current Hexora. Group and AI migration is described below. Totals are shown only from
the saved server document, not calculated locally. Live parity remains pending.

ES: La creación manual de facturas incorpora líneas compactas desplegables,
una barra de Ítem / Descuento / Nota, reordenación de líneas y Guardar borrador
sobre la navegación inferior. La tarjeta de pago muestra el estado guardado;
la edición de pagos y la importación JSON siguen en Hexora actual. La migración
de grupos e IA se describe abajo. Los totales proceden del documento guardado en el servidor, sin cálculo
local. La validación con datos reales sigue pendiente.

Internal invoice-lines verification: initial full build/typecheck, 9 document
contract tests and 24 desktop/mobile saved-bundle fixture checks passed. Final
footer CSS refinements could not be rebuilt because concurrent shell.tsx edits
contained syntax errors; those refinements remain outside browser verification.
No production documents were changed. Draft status and live acceptance remain pending.


Follow-up footer verification: two additional desktop/mobile fixture checks passed
with the final invoice-lines.css injected into the saved production bundle.
This verifies the final CSS separately; it does not establish a successful fresh
whole-workspace build while concurrent shell syntax errors remain.


Invoice date default (draft):
EN: New invoices in the local React preview start with today's local date in step 2.
Dates already selected or loaded from saved invoices are preserved.
ES: Las nuevas facturas de la vista previa local de React muestran por defecto la
fecha local de hoy en el paso 2. Se conservan las fechas ya elegidas o guardadas.

Invoice date default verification: full build/typecheck, 10 document contract tests
and four desktop/mobile fixture checks passed. Local preview only; not published.


### Bank transaction actions — local draft

EN: Choosing Link now opens a transaction side panel with Details and Link tabs,
ranked single-document and combination suggestions, match explanations, date groups
and sorting. Review existing-link/confidence warnings before confirming. Manual
linking remains available when suggestions are empty or unavailable. Uses the
existing scoped match and reconciliation APIs; no automatic linking. Local
fixture validation only; live banking verification and deployment remain pending.

ES: Al elegir Vincular se abre un panel lateral con Detalles y Vincular,
coincidencias individuales y combinaciones, explicaciones, grupos por fecha y
ordenación. Revisa las advertencias de vínculos existentes y confianza antes de
confirmar. La vinculación manual sigue disponible si no hay sugerencias o falla
la búsqueda. Utiliza las API existentes del negocio, sin vincular automáticamente.
Validación local con datos simulados; pendientes las pruebas bancarias reales y el despliegue.

EN: The local React preview adds transaction actions to link issued invoices or expense documents, view linked records, save notes, share a transaction with an authorized finance conversation, and inspect details. Link changes require review; failed requests retain entered text. “Not applicable” is a session-local reason, matching Flutter, and does not change bank records. Bank connections and statement imports continue in Flutter. Live banking validation and release remain pending.

ES: La vista previa local de React incorpora acciones para vincular facturas emitidas o gastos, consultar documentos vinculados, guardar notas, compartir un movimiento en una conversación financiera autorizada y ver detalles. Los cambios de vínculos requieren revisión y los errores conservan el texto introducido. «No procede» guarda un motivo local de la sesión, como en Flutter, sin modificar los datos bancarios. Las conexiones y la importación de extractos siguen en Flutter. La validación bancaria real y la publicación siguen pendientes.


## Unified React navigation tree (internal draft)

EN: The React preview replaces its module switcher and secondary navigation with
one expandable tree. Existing destinations, workspace tabs and history remain
available; compact mode opens contextual flyouts and remembers expanded branches.
The wider workspace uses the space previously occupied by the second sidebar.

ES: La vista previa de React sustituye el selector de módulos y la navegación
secundaria por un único árbol desplegable. Mantiene los destinos, las pestañas y
el historial; el modo compacto abre menús contextuales y recuerda las ramas
expandidas. El espacio de trabajo aprovecha el ancho de la antigua segunda barra.

Verification: local build/typecheck and scoped unit/browser fixtures; no live
validation or deployment. This remains a draft, not an availability announcement.
This React increment supersedes earlier split-sidebar notes in this draft;
Flutter navigation remains unchanged.

Internal bank-action verification: final build/typecheck, 94 combined-tree unit
tests and four dedicated desktop/mobile action scenarios passed with intercepted
API fixtures. Linked invoice and expense summaries, note-save recovery, local
markers, authorized chat choices and sending, keyboard dismissal and mobile modal
bounds were checked. Light/dark screenshots inspected. No live banking records
or chat messages were changed. Live integration and release remain pending.

Final tree-navigation verification: build/typecheck, 8 targeted unit checks and
10 desktop/mobile browser fixture checks passed. Live validation remains pending.

Tree color correction — EN: In Claro azul, the React menu and compact flyouts match the dark-blue workspace bars. ES: En Claro azul, el menú de React y los menús compactos comparten el azul oscuro de las barras del espacio de trabajo.


## Telegram reference layout (internal draft)

EN: The React Telegram preview uses a compact header, searchable chat directory
with category tabs and colored avatars, and a full-height conversation panel.
Account controls remain available from the header. Existing messaging,
attachments and drafts are preserved; export continues in current Hexora.

ES: La vista previa de Telegram en React utiliza una cabecera compacta, una lista
de chats con búsqueda, categorías y avatares de colores, y un panel de conversación
que aprovecha la altura disponible. Las cuentas se gestionan desde la cabecera.
Se conservan los mensajes, adjuntos y borradores; la exportación continúa en
Hexora actual.

Verification: build/typecheck, 3 unit checks and 6 desktop/mobile browser fixture
checks passed; screenshots inspected. Live Telegram validation and deployment
remain pending. Status remains draft.


### Email functions — local draft

EN: The React development preview now lets business administrators read conversations,
compose, reply and forward with attachments, mark mail read/unread, and move the
latest message to Archive, Trash or Spam. Account settings verify IMAP/SMTP details
and can synchronize the mailbox. Signatures and categorized English/Spanish
message templates can be created, edited, previewed, made default and deleted.
Drafts survive tab changes; sending requires review, and an uncertain result blocks
another send until the mailbox is checked. Accepted sending does not confirm delivery.
HTML mail uses an isolated preview with remote tracking resources blocked. “Important”
is a filter only: the current server has no action to set it. Not deployed; live
mailbox validation remains pending.

ES: La vista previa de desarrollo en React permite a los administradores leer
conversaciones, redactar, responder y reenviar con adjuntos, marcar correos como
leídos o no leídos y mover el último mensaje a Archivo, Papelera o Spam. La cuenta
permite verificar los datos IMAP/SMTP y sincronizar el buzón. Las firmas y plantillas
clasificadas en español e inglés se pueden crear, editar, previsualizar, establecer
como predeterminadas y eliminar. Los borradores sobreviven al cambio de pestaña;
el envío requiere revisión y un resultado incierto bloquea otro envío hasta revisar
el buzón. La aceptación del envío no confirma la entrega. Los correos HTML se
muestran en una vista aislada que bloquea recursos remotos de seguimiento.
«Importantes» es solo un filtro: el servidor actual no permite establecer esa marca.
No publicado; sigue pendiente la validación con un buzón real.

Internal email-function verification: final production build/typecheck, 14 focused
mail/API unit checks and 20 desktop/mobile browser fixture checks passed. Mobile
Spanish/dark screenshots inspected. The broader suite had one unrelated existing
invoice-editor assertion failure (102 tests passed in that run). No real email,
mailbox configuration or cloud attachment was sent, saved or uploaded. Live mailbox
validation and deployment remain pending; this announcement remains a draft.


Invoice groups and contextual AI increment (draft; local preview only):

EN: The React invoice draft editor now supports date, property/unit and custom
groups. New items inherit group metadata; editing a group preserves individual
overrides. Items can move between groups, groups can be reordered, collapsed or
ungrouped. Removing a group preserves all its contents, and moving an item
changes only its membership. Manual and
AI Chat modes retain the invoice and conversation during switching. The contextual
assistant supports image/PDF attachments, proposal review, PDF preview and explicit
application to the editor before saving. An empty invoice can start the chat after
confirmed draft creation. Failed requests keep the prompt and attachment, and stale
proposals cannot replace newer manual changes. JSON import and payment editing
remain in current Hexora. Not released; live accounting and AI validation pending.

ES: El editor de borradores de facturas en React incorpora grupos por fecha,
vivienda/unidad y nombre personalizado. Los conceptos nuevos heredan los datos del
grupo; al editarlo se conservan los cambios individuales. Los conceptos pueden
moverse entre grupos y los grupos pueden reordenarse, plegarse o desagruparse.
Eliminar un grupo conserva todo su contenido; mover un concepto solo cambia
su pertenencia. Los modos Manual y
Chat IA conservan la factura y la conversación al alternar. El asistente contextual
admite imágenes/PDF, revisión de propuestas, vista previa PDF y aplicación explícita
al editor antes de guardar. Una factura vacía puede iniciar el chat tras confirmar
la creación del borrador. Los errores conservan el mensaje y el adjunto, y las
propuestas desactualizadas no sustituyen cambios manuales posteriores. La importación
JSON y la edición de pagos siguen en Hexora actual. Sin publicar; pendiente de
validación contable y de IA con datos reales.

Validation for invoice groups/AI: production build/typecheck passed; 17 targeted
unit checks and all 28 desktop/mobile document browser fixture checks passed.
Coverage includes inheritance overrides, group round trips, confirmed empty AI
draft creation, multipart attachments, failed-request recovery, reviewed proposal
application, PDF request payloads, stale-proposal blocking, billing denial and
existing save/issue/audited-edit regressions. Desktop light and mobile dark chat
screenshots were inspected. Live AI/OCR, actual PDF rendering and deployment remain
pending. No production documents or announcements were written.


### Mailbox readability — local draft

English: The local React preview has a more compact mailbox list with readable sender
names, independent list/reader scrolling, expandable address details and a clearer
mobile toolbar. Embedded image payloads in plain-text email appear as short labels;
formatted view replaces the plain-text view while keeping its isolated preview.
Not released; live mailbox validation remains pending.

Español: La vista previa local de React incorpora una lista de correos más compacta,
nombres de remitentes legibles, desplazamiento independiente de la lista y el lector,
detalles de direcciones desplegables y una barra móvil más clara. Los datos de imágenes
incrustadas se muestran como etiquetas breves en el texto; la vista con formato
sustituye al texto y conserva su aislamiento. Sin publicar; pendiente de validación
con un buzón real.

Internal mailbox readability verification: build/typecheck, 9 mail unit tests and
22 desktop/mobile browser fixture checks passed. Reader screenshots reviewed;
no live mailbox changes or deployment performed.
Final combined-tree build rerun: blocked by an unrelated invoice help translation
key error (`invoice-action-help.tsx:47`, `invoiceHelpCollapseLabel`); initial build
passed. Final mail browser checks passed. Release readiness remains pending.


Invoice action information increment (draft; local preview only):

EN: Invoice line and group actions now include descriptions, usage guidance and
examples through hover/focus help. A touch-friendly Action guide offers the same
information without executing an action. Existing editor capability descriptions
are reused where available, with localized fallbacks. Discount guidance describes
the current per-line editing behavior.

ES: Las acciones de líneas y grupos de factura incorporan descripciones,
indicaciones de uso y ejemplos al pasar el cursor o usar el teclado. Información
de las acciones permite consultar la misma ayuda en pantallas táctiles sin ejecutar
ninguna acción. Se reutilizan las descripciones del editor actual cuando están
disponibles, con textos alternativos localizados. La ayuda de descuento describe
la edición actual por línea.

Validation: build/typecheck, 2 capability-parser unit tests and all 32 desktop/mobile
document browser fixture checks passed. Hover, keyboard focus, Escape, touch guide,
EN/ES, dark mode and fallback help were checked. Spanish mobile screenshot inspected.
Live capability-service validation and deployment remain pending.


Invoice client search fix (draft; local preview only):

EN: Searching for an invoice client now shows selectable matching names below the
search field. The selected client's name remains visible outside the results,
instead of becoming a database identifier. Search trims surrounding spaces, and
Enter moves to the results without advancing the invoice unexpectedly.

ES: La búsqueda del cliente de una factura muestra coincidencias seleccionables
debajo del campo. El cliente seleccionado conserva su nombre aunque no aparezca
en los resultados, en lugar de mostrar un identificador de base de datos. Se
ignoran los espacios iniciales y finales; Intro lleva a los resultados sin avanzar
la factura de forma inesperada.

Client-search validation: build/typecheck and all 34 desktop/mobile document fixture
checks passed, including the Spanish name-search regression, keyboard selection
and empty results. Live account validation and deployment remain pending.


### Telegram loading recovery — local draft

English: In the local preview, Telegram opens cached conversations without waiting
for a full provider synchronization. Refresh explicitly requests synchronization,
keeps cached chats available if it fails, and stops waiting after 20 seconds.
When there is no valid saved account selection, an authorized account is preferred.
Non-PDF document downloads preserve their file type. Not released; the reported
live failure has not been reproduced against the user's account.

Español: En la vista previa local, Telegram abre las conversaciones guardadas sin
esperar a una sincronización completa. Actualizar solicita la sincronización,
conserva los chats si falla y deja de esperar tras 20 segundos. Si no queda una
cuenta seleccionada válida, se prioriza una cuenta autorizada. Las descargas de
documentos no PDF conservan su tipo de archivo. Sin publicar; el fallo comunicado
no se ha reproducido con la cuenta real del usuario.

Internal Telegram recovery verification: build/typecheck, 4 unit checks and 8
desktop/mobile fixture checks passed against the rebuilt local preview, including
menu navigation and failed-sync retention. Live account verification remains pending.

Main-bar placement fix (development draft): the React main bar stays accessible
at the selected top or bottom edge, including with the mobile menu expanded.
The preferences panel follows the bar and the saved placement survives reloads.
Placement now applies locally before account synchronization. If settings fail to
load or save, the bar remains usable and an unsynced choice is retained for the
same user after reload, with a clear synchronization notice and retry action.
Successful saves with an empty response no longer produce a false error.

Corrección de posición de la barra principal (borrador de desarrollo): la barra
principal de React permanece accesible en el borde superior o inferior elegido,
incluso con el menú móvil desplegado. El panel de preferencias sigue a la barra
y la posición guardada se conserva al recargar. La posición se aplica localmente
antes de sincronizar con la cuenta. Si falla la carga o el guardado de ajustes,
la barra sigue funcionando y la elección pendiente se conserva para el mismo
usuario al recargar, con un aviso claro y una opción para reintentar. Los guardados
correctos con respuesta vacía ya no muestran un error falso.

Internal verification: four desktop/mobile browser fixture checks cover placement,
reload persistence, expanded menus, collapsed bars and existing bar actions.
Live validation and release remain pending.

Main-bar recovery verification: build/typecheck, 8 API unit checks and 8 desktop/mobile
browser fixture checks passed. Checks cover movement before acknowledgement, failed
GET/PATCH, reload retention, successful empty responses, retry, both viewport edges,
collapsed/expanded bars and existing workspace controls. Missing English invoice
labels in the current workspace were completed to restore the full typecheck.
Live account synchronization and release remain pending.


### Main-bar arrow correction — local draft

English: The arrow beside the logo in the local preview moves the main bar between
the top and bottom and saves that preference. Its direction and accessible label
indicate where the bar will move. The logo still opens the business selector.

Español: La flecha junto al logotipo de la vista previa local mueve la barra principal
entre arriba y abajo y guarda la preferencia. Su dirección y etiqueta accesible
indican adónde se moverá. El logotipo sigue abriendo el selector de empresas.
Not released / Sin publicar.

Internal arrow verification: Vite build and 8 desktop/mobile browser checks passed,
including keyboard movement and reload persistence. Full typecheck blocked by an
unrelated unused `ColumnFilterStatus` import in `invoice-list.tsx:29`.


## Invoice line editor refinement (internal draft)

EN: The React invoice editor presents concept titles and totals in compact line
headers. Expanded lines separate content, amounts and organization, while a
contextual menu provides duplication, movement, grouping and inclusion controls.
The toolbar keeps its action help in a compact information button. The bottom
summary shows concept count, save status, taxable base, VAT and total, identifying
draft estimates separately from server-confirmed amounts. Payment editing remains
available through current Hexora.

ES: El editor de facturas de React muestra el título del concepto y el total en
cabeceras compactas. Las líneas desplegadas separan contenido, importes y
organización; un menú contextual permite duplicar, mover, agrupar e incluir o
excluir conceptos. La ayuda de las acciones se reúne en un botón de información.
El resumen inferior muestra el número de conceptos, estado de guardado, base
imponible, IVA y total, distinguiendo las estimaciones del borrador de los importes
confirmados por el servidor. La edición de pagos continúa en Hexora actual.

Verification: build/typecheck, 26 targeted unit checks, 6 dedicated desktop/mobile
browser checks and 12 existing document regression checks passed with fixtures.
Live validation and deployment remain pending. Status remains draft.


### Home content migration — local draft

English: The local React Home brings together the agenda and unfinished events,
monthly income and expenses, banking trends, recent invoices and document
summaries, product news, weather and working hours. Business tools and creation
shortcuts open the existing workspaces. Authorized users can carry a banking
snapshot into an editable AI question before sending. Members see their agenda
and business information; private documents remain restricted to administrators.

Español: Inicio en la vista previa local de React reúne la agenda y los eventos
pendientes, los ingresos y gastos mensuales, las tendencias bancarias, las últimas
facturas y resúmenes de documentos, las novedades, el tiempo y el horario laboral.
Las herramientas y los accesos de creación abren los espacios existentes. Los
usuarios autorizados pueden incorporar un resumen bancario a una pregunta de IA
editable antes de enviarla. Los miembros ven su agenda y la información de empresa;
los documentos privados siguen restringidos a administradores.

Internal verification: production build/typecheck and 132 unit tests passed.
Ten Home/dashboard and six focused calendar desktop/mobile fixture checks passed,
including member and supervisor permissions, Spanish/dark narrow layout, business
isolation, independent failures and AI draft handoff without sending. Screenshots
were reviewed. These are fixture checks, not live-account parity verification.
Profile/fiscal editing and private-document management remain existing destination
workflows; Home migrates their summaries, not those editors. Live validation and
release remain pending. Status remains draft; not released / sin publicar.


Integrated PDF previews (development draft): the local React preview now uses one compact viewer for existing invoice, receipt, quotation/document-template, sending, AI and expense PDF surfaces. Pages fit the panel, scroll continuously and support zoom, optional thumbnails and an expanded view. Downloads use the original file. Existing authorization and PDF generation are unchanged. Live historical-template fidelity and browser print dialogs still require manual validation. Not released.

Vista previa PDF integrada (borrador de desarrollo): la vista previa local de React utiliza un visor compacto común para las superficies PDF existentes de facturas, recibos, presupuestos/plantillas de documento, envíos, IA y gastos. Las páginas se ajustan al panel, se desplazan de forma continua y permiten zoom, miniaturas opcionales y una vista ampliada. Las descargas conservan el archivo original. No cambia la autorización ni la generación de PDF. Queda pendiente validar manualmente los diseños históricos reales y los diálogos de impresión. Aún no publicado.

Internal PDF verification: production build, 14 relevant unit checks and 10 desktop/mobile PDF fixture checks passed. Original downloaded bytes match the source fixture. Live access/CORS, physical print dialogs and actual historical template samples remain unverified.

### Recurrence wizard and dialog — English

The local React preview now organizes recurrence creation and editing into Client,
Name, Template, Schedule and Preview steps, following the Flutter workflow.
Searchable client rows show the selected client and allow inactive clients to be
shown for reference. Selecting a recurrence opens its details in a dialog with
editing, schedule, generated-invoice and activity actions. Draft values and the
current step survive workspace tab changes. Server preview, confirmation,
permissions and conflict protections are preserved. Draft indicators distinguish
unsaved changes from saved recurrences; new drafts are not autosaved to the server.
Not released; live parity validation remains pending.

### Asistente y diálogo de recurrencias — Español

La vista previa local de React organiza la creación y edición de recurrencias en
Cliente, Nombre, Plantilla, Programación y Vista previa, siguiendo el flujo de
Flutter. La lista de clientes permite buscar, ver la selección y mostrar clientes
inactivos como referencia. Al seleccionar una recurrencia, sus detalles se abren
en un diálogo con edición, programación, facturas generadas y actividad. Los datos
y el paso actual se conservan al cambiar de pestaña. Se mantienen la vista previa
del servidor, la confirmación, los permisos y la protección frente a conflictos.
Los indicadores distinguen cambios sin guardar de recurrencias guardadas; los
borradores nuevos no se guardan automáticamente en el servidor. No publicado;
validación de paridad con datos reales pendiente.

Internal recurrence-wizard verification: TypeScript/build, seven recurrence unit
tests and 18 desktop/mobile fixture checks passed. These checks do not establish
live production parity or release readiness.


### Invoice register parity — local draft

English: The React invoice register now groups invoices by month and shows sending
and payment badges, taxable base, VAT and total. A filterable bank-link column
shows linked/unlinked status and the number of linked transactions independently
of payment. Missing link information is identified explicitly. Each row provides
access to the existing details and actions panel.

Español: El listado de facturas de React agrupa las facturas por mes y muestra
el envío, el pago, la base imponible, el IVA y el total. La columna de vínculo
bancario permite filtrar las facturas vinculadas o sin vincular y muestra el número
de movimientos vinculados, independientemente del pago. La falta de información
se indica expresamente. Cada fila permite abrir el panel existente de detalles
y acciones.

Internal verification: production build/typecheck and 136 unit tests passed. Eight
invoice-specific desktop/mobile browser checks passed, covering English/light,
Spanish/dark, independent bank/payment status, refresh, absent status, month groups
and existing filters/business isolation. A broader cross-module filter test failed
on missing table rows in both viewports; that wider suite is not claimed passing.
No live-account validation or deployment. Status remains draft, not released.

### Client creation — English

The local React preview creates clients from one compact form instead of four
tabs. General information stays visible: name, email and phone, a round photo
with initials, an Active switch and an Invoices / Receipts / Both choice. When
both are selected you choose the default document. Billing details and
classification are optional expandable sections; billing separates essential
fiscal and address fields from more options (additional address, billing
email/phone and PDF naming). “Use general details” fills only empty billing
fields, so a different fiscal name or contact is kept. Receipt-only clients keep
the same billing fields because receipts print them. Before creating, a review
summarises every section with Edit links; fields with errors are opened and
focused. After creation you can set up the service location and geofence, or
skip it. Drafts survive workspace tab changes, and photo retries reuse the
saved client. Not released; live API validation remains pending.

### Creación de clientes — Español

La vista previa local de React crea clientes desde un único formulario compacto
en lugar de cuatro pestañas. La información general siempre está visible:
nombre, correo y teléfono, una foto circular con iniciales, el interruptor Activo
y la elección Facturas / Recibos / Ambos. Si eliges ambos, indicas el documento
predeterminado. Los datos de facturación y la clasificación son secciones
opcionales desplegables; la facturación separa los datos fiscales y de dirección
esenciales de las demás opciones (dirección adicional, correo y teléfono de
facturación y nombres en el PDF). «Usar datos generales» solo rellena los campos
de facturación vacíos, así que se mantiene un nombre fiscal o contacto distinto.
Los clientes solo de recibos conservan los mismos datos, porque los recibos los
imprimen. Antes de crear, una revisión resume cada sección con enlaces para
editarla; los campos con errores se abren y reciben el foco. Tras crear el
cliente puedes configurar su ubicación de servicio y geocerca, u omitirlo. Los
borradores se conservan al cambiar de pestaña y el reintento de foto reutiliza el
cliente guardado. No publicado; validación con la API real pendiente.

Internal client-create verification (2026-12-03, compact form): typecheck passed;
unit suite 248 passed, 1 existing skipped (4 new helper tests for document modes,
field errors and empty-only copying). 12 client-form browser fixture cases pass
on desktop and mobile: section/mode value retention, review summary and Edit
focus, error expansion/focus inside collapsed sections, uncertain-write and
duplicate prevention, photo retry, location configure/skip, read-only, keyboard,
Spanish dark mode and 320/768px overflow. mobile-sections and compact-toolbars
audits pass. `income-workflows.spec.ts` was updated for the review dialog; its
recurring-series heading assertion currently fails because of separate concurrent
recurring-list changes. The API still requires at least one document type, so no
“neither” option is offered. Live API validation and deployment remain pending.


## Worker monthly hours flow (internal draft)

EN (local follow-up, not deployed): The full twelve-month hours/pay list is also
available on phones through an expandable year overview. Options includes a direct
payroll PDF download using the existing report, without requiring a preview first.

ES (mejora local, sin desplegar): La lista completa de horas e importes de los doce
meses también está disponible en móvil mediante un resumen anual desplegable.
Opciones permite descargar directamente el PDF de pago existente, sin abrir antes
la vista previa.

EN: Populated months now show compact dated rows with completed/running states,
durations and time ranges, including the end date for overnight shifts. Monthly
summary chips, contextual entry actions and a record-count footer make it easier
to review shifts and record more hours. Pay totals remain server-provided.

ES: Los meses con registros muestran filas compactas con fecha, estado completado
o en curso, duración y horario, incluida la fecha final en turnos nocturnos.
El resumen mensual, las acciones por registro y el pie con el número de registros
facilitan revisar turnos y registrar más horas. Los importes siguen procediendo
del servidor.

EN: View hours now opens a year overview with monthly hours and pay beside the
worker’s records. Navigate years and months, use a compact month selector on mobile,
and start recording directly from an empty month. Unavailable totals are identified
without replacing them with zero. Existing actions remain under Options and the
worker summary; drafts are retained when changing periods.

ES: Ver horas abre ahora un resumen anual con las horas e importes mensuales junto
a los registros del trabajador. Permite cambiar de año y mes, elegir el mes con un
selector compacto en móvil y registrar horas directamente desde un mes vacío.
Los totales no disponibles se indican sin sustituirlos por cero. Las acciones
existentes siguen en Opciones y el resumen del trabajador; los borradores se
conservan al cambiar de período.

EN: Workers → View hours supports the time-record formats used by current Hexora
and keeps entries available if the payment summary fails. The React preview adds
daily records, days without hours, confirmed entry creation/editing/deletion,
monthly advances, Excel exports, payroll and monthly-calendar PDF previews and
downloads, plus template-based Excel import with server validation and review.
Drafts survive workspace tab changes. Read-only users retain their access limits;
reports and imports follow existing administrator permissions.

ES: Trabajadores → Ver horas admite los formatos de registros de Hexora actual y
mantiene las horas disponibles si falla el resumen de pago. La vista previa de
React incorpora registros diarios, días sin horas, creación/edición/eliminación
con confirmación, anticipos mensuales, exportación Excel, vistas previas y descargas
PDF de pagos y calendario mensual, e importación Excel mediante plantilla con
validación del servidor y revisión. Los borradores se conservan al cambiar de
pestaña. Se respetan los permisos de lectura, administración e informes.

Status: draft; local preview only. Live authorized acceptance and deployment are
pending. No production time records were changed during validation.

Internal verification: build/typecheck, 10 unit checks and 20 desktop/mobile fixture checks passed. Live validation and release remain pending.


### Invoices by client — local draft

English: Invoices by client now opens directly in the React preview. Search active
or inactive clients, filter those without an invoice this month, and review each
client's invoices, receipts, quotations and monthly statistics. New invoices and
receipts start with that client selected. Contracts can be uploaded, edited, viewed
in the shared PDF viewer and deleted with confirmation. Drafts remain recoverable
if a save cannot be confirmed. Existing document editors retain their safeguards.

Español: Facturas por cliente se abre directamente en la vista previa de React.
Permite buscar clientes activos o inactivos, filtrar los que no tienen factura
este mes y consultar sus facturas, recibos, presupuestos y estadísticas mensuales.
Las nuevas facturas y recibos llevan el cliente seleccionado. Los contratos se
pueden subir, editar, consultar en el visor PDF compartido y eliminar con
confirmación. Si no se puede confirmar el guardado, el borrador se conserva.
Los editores existentes mantienen sus protecciones.

Internal verification: final production build/typecheck passed; 145 unit tests
and 18 desktop/mobile browser fixture checks passed. Coverage includes client-ID
isolation, business switches, native route, tab retention, server-backed missing
invoice filtering, preselected document creation, contract confirmations, uncertain
save recovery, PDF credential separation, read-only/member permissions and Spanish
dark layout. No live-account writes, live parity validation or deployment occurred.
Status remains draft; not released / sin publicar. Bulk invoice ZIP export and
full client/fiscal editing are outside this increment; document PDF downloads and
classification use their existing native workflows.


### Recurrence edit and removal actions — local draft

English: Recurring invoices in the React preview now provide Edit and Remove
actions directly in each list row. Editing loads the latest saved recurrence
before opening the existing step-by-step editor. Removal names the selected
recurrence for confirmation and cancels future scheduling while preserving issued
invoices and history. Canceled series remain available through the status filter.

Español: Las facturas recurrentes de la vista previa de React incluyen las acciones
Editar y Eliminar directamente en cada fila. Al editar se cargan los últimos datos
guardados antes de abrir el asistente. La eliminación identifica la recurrencia
en la confirmación y cancela las futuras emisiones, conservando las facturas
emitidas y el historial. Las series canceladas se pueden consultar con el filtro
de estado.

Verification: production build/typecheck and 147 unit tests passed. Twenty-six
desktop/mobile recurrence fixture checks passed, including edits and server preview,
confirmation dismissal, cancellation, stale changes, uncertain results, duplicate
write protection, read-only access and mobile action visibility. Uses the existing
POST cancel endpoint; no permanent deletion endpoint exists in the inspected API.
No live-account writes or deployment occurred. Status remains draft; live parity
validation and release pending.

## Presupuestos workspace migration — development draft

English update: Quotation variables can now be reviewed and edited in React,
filtered by unresolved, custom or automatic values. Clear a custom value to restore
its automatic source; issued documents require a reason and confirmation. Drafts
survive workspace tab changes, and uncertain saves retain input and block retries.
The quotation list has contextual actions for the appropriate editor and details.

Actualización en español: las variables de presupuestos ya se pueden revisar y editar
en la vista de desarrollo de React, filtrando pendientes, personalizadas o automáticas.
Vaciar una personalización restaura su valor automático; los documentos emitidos
requieren motivo y confirmación. Los borradores se conservan al cambiar de pestaña;
los guardados inciertos conservan los datos y bloquean reintentos. La lista incluye
acciones contextuales para abrir el editor adecuado y los detalles. Aún no publicado.

English: The React development preview adds document proposals, reusable templates,
reviewed AI template suggestions and a business image library. Proposals can be
saved and issued, previewed with the shared PDF viewer, and converted using the
existing invoice/receipt endpoints, including advance and final invoices. Unsaved
work remains scoped to the current user/business and uncertain writes block retries.
These changes are not released. Live PDF fidelity, conversion results and complete
advanced-template parity still require validation.

Español: La vista de desarrollo de React incorpora propuestas documentales,
plantillas reutilizables, sugerencias de IA con revisión y una biblioteca de imágenes
del negocio. Permite guardar, emitir, previsualizar PDF y convertir presupuestos
mediante los servicios existentes de facturas y recibos, incluidos anticipos y
facturas finales. Los borradores mantienen el ámbito de usuario/negocio y se bloquea
la repetición de operaciones cuyo resultado es incierto. Cambios aún no publicados;
pendiente validar PDF reales, conversiones y paridad completa de plantillas avanzadas.


### Compact operational tables — development draft

EN: The local React preview uses 44px desktop record rows, an optional 40px
compact density and 30px month headers. Financial totals stay aligned and easy
to scan. Invoice editing is the first permitted action in a single three-dot
menu; bank linking remains in its action menu, and Workers/Partners share
keyboard-accessible contextual controls. Existing permissions, financial values,
mobile layouts and confirmation workflows are preserved. Not released; live
validation remains pending.

ES: La vista previa local de React utiliza filas de 44px en escritorio, densidad
compacta opcional de 40px y cabeceras mensuales de 30px. Los importes mantienen su
alineación y los totales destacan. Editar factura aparece primero en el menú de
tres puntos cuando está permitido; vincular movimientos sigue disponible en el
menú bancario y Trabajadores/Socios comparten controles contextuales accesibles.
Se conservan permisos, importes, diseños móviles y confirmaciones. Aún no
publicado; pendiente de validación real.


Compact record tables (development draft): React lists use a shared compact density,
with readable financial alignment and accessible More actions menus. Recurring
invoice editing and confirmed removal remain available; worker/partner and recurring
receipt actions are grouped in the same menu. Multiline records expand and mobile
touch controls remain accessible. Local preview only; not released.

Tablas compactas (borrador de desarrollo): las listas de React comparten una densidad
compacta, importes alineados y menús accesibles de «Más acciones». Las facturas
recurrentes conservan Editar y Eliminar con confirmación; trabajadores, socios y
recibos recurrentes agrupan sus acciones en el mismo menú. Las filas con varias
líneas crecen y los controles móviles mantienen su tamaño táctil. Vista previa local;
aún no publicado.

Compact table verification: local build/typecheck, 152 unit tests and 90 targeted
desktop/mobile fixture cases passed, including recovered bank navigation fixtures.
Live business-data parity and deployment remain pending.

## Invoice edit workspace — development draft

English: Invoice editing in the React development preview uses the same compact
four-step workspace for drafts and issued invoices. Manual lines, contextual AI and
validated JSON edits stay together; payment changes have a separate confirmation and
save action. Issued changes still require a reason and server revision check. The
preview opens saved invoice PDFs without replacing historical files. Not released;
live payment records and PDF fidelity still require validation.

Español: La edición de facturas en la vista de desarrollo de React utiliza el mismo
espacio compacto de cuatro pasos para borradores y facturas emitidas. Reúne líneas
manuales, IA contextual y edición JSON validada; los pagos tienen confirmación y
guardado independientes. Los cambios de facturas emitidas siguen exigiendo motivo
y comprobación de revisión. La vista previa abre el PDF guardado sin sustituir el
histórico. Aún no publicado; pendiente validar pagos y PDF reales.

### Receipt register alignment — development draft

English: Recibos in the React preview shares the invoice register’s compact toolbar, status tabs, monthly grouping, status chips and aligned totals. Select a receipt or use More actions to open its detail panel; permitted editing is the first menu option. Existing receipt permissions, issued-document safeguards and financial values remain unchanged. Local preview only; not released.

Español: Recibos en la vista previa de React comparte la barra compacta, pestañas de estado, agrupación mensual, etiquetas de estado e importes alineados de Facturas. Selecciona un recibo o utiliza Más acciones para abrir su panel de detalle; Editar recibo aparece primero cuando está permitido. Se conservan permisos, protecciones de documentos emitidos e importes. Vista previa local; aún no publicado.

Verification: build/typecheck and 24 targeted desktop/mobile fixture tests passed for document details, receipt contextual actions and invoice table regressions. Live validation and deployment remain pending.


Invoice final review (development draft): Summary and PDF tabs separate invoice
details from the integrated PDF viewer. Selecting PDF loads the saved document;
new or modified drafts require an explicit save first. Tab changes never save
or issue an invoice. Live validation and release remain pending.

Revisión final de facturas (borrador de desarrollo): las pestañas Resumen y PDF
separan los datos del visor integrado. PDF carga el documento guardado; los
borradores nuevos o modificados requieren guardar primero de forma explícita.
Cambiar de pestaña nunca guarda ni emite la factura. Pendiente de validación
con datos reales y publicación.


## Services creation and editing — development draft

English: Servicios gains a clear Add service action and native creation/editing.
Set an optional duration, work environment, weather sensitivity, preset or custom
color and active status. Row menus open editing; duplicate names and failed saves
keep the form recoverable. Unsaved-close checks protect input, and uncertain saves
block repeated submissions. The compact list retains its filters and pagination.
Local preview only; not deployed or live-validated.

Español: Servicios incorpora «Añadir servicio» y formularios nativos para crear y
editar. Configura duración opcional, entorno de trabajo, sensibilidad al clima,
color predeterminado o personalizado y estado activo. El menú de cada fila permite
editar; los nombres duplicados y errores conservan los datos. El cierre protege los
cambios pendientes y los resultados inciertos bloquean envíos repetidos. La lista
compacta conserva filtros y paginación. Vista previa local; aún no desplegada ni
validada con datos reales.

Validation: production build/typecheck, 164 unit tests and 14 targeted desktop/mobile
service fixtures passed. Spanish dark mobile dialog inspected. No production writes.


Itemized quotation creation (development draft): presupuestos now follow the same
Client → Dates → Lines → Summary/PDF steps as invoices. Review quantities, prices,
VAT, discounts and notes in the shared line editor, retain work across workspace
tabs, and view the saved quotation PDF. Saves and issuing remain explicit and use
quotation endpoints and numbering. This increment covers the manual creation/edit
flow; quotation AI and advanced grouping are not included. Live validation and
release remain pending.

Creación de presupuestos por partidas (borrador de desarrollo): los presupuestos
siguen los pasos Cliente → Fechas → Líneas → Resumen/PDF de las facturas. Revisa
cantidades, precios, IVA, descuentos y notas en el editor compartido, conserva el
trabajo al cambiar de pestaña y consulta el PDF guardado. Guardar y emitir requieren
confirmación y conservan la API y numeración de presupuestos. Este cambio cubre la
creación y edición manual; no incluye IA ni agrupaciones avanzadas de presupuestos.
Pendiente de validación con datos reales y publicación.


Provider creation (development draft): Add providers directly in React with name,
tax ID, email, phone, complete address and notes. Unsaved input is protected and
failed saves retain the form; uncertain results block duplicate submissions.

Alta de proveedores (borrador de desarrollo): Añade proveedores desde React con
nombre, NIF/CIF, correo, teléfono, dirección completa y notas. Se protegen los
cambios pendientes y se conservan los datos ante errores; los resultados inciertos
bloquean envíos repetidos.

Validation: build/typecheck, 165 unit tests and 24 provider/service desktop/mobile
fixture checks passed. Spanish dark mobile form visually inspected. Creation only;
provider edit/delete remain in Flutter. No live writes or deployment.

Shared document review (development draft): Review invoice, receipt and itemized
quotation information, concepts and totals beside the PDF when space permits, or
switch between Summary/PDF on narrow screens. Jump directly to editing sections
without losing the draft. Saving and issuing remain separate. Full PDFs currently
require an explicitly saved document; the review explains this and offers Save
draft and preview. No automatic save occurs when opening review.

Revisión compartida de documentos (borrador de desarrollo): Revisa los datos,
conceptos y totales de facturas, recibos y presupuestos por partidas junto al PDF
cuando hay espacio, o alterna Resumen/PDF en pantallas estrechas. Vuelve directamente
a las secciones editables sin perder el borrador. Guardar y emitir siguen separados.
El PDF completo requiere un documento guardado explícitamente; la revisión explica
esta limitación y ofrece Guardar borrador y previsualizar. Abrir la revisión no guarda.

Validation: build/typecheck, 21 focused unit checks and nine browser review checks
passed, including desktop/mobile flows and container-width/zoom retention. No live
business writes, deployment or customer PDF verification.


Template workspace (development draft): Plantillas now separates Base template,
Data, Sections and Images, with a live approximate reading preview alongside the
editor. Format text, insert variables, navigate preview pages and request or download
the exact PDF of the current draft without saving it. Mobile switches between
editing and preview while retaining work. Saving remains explicit; template AI
suggestions still require review and application. This is not released; live PDF
fidelity and advanced-template parity remain pending.

Espacio de plantillas (borrador de desarrollo): Plantillas separa Plantilla base,
Datos, Secciones e Imágenes y muestra una vista rápida aproximada junto al editor.
Permite dar formato al texto, insertar variables, recorrer las páginas y solicitar
o descargar el PDF exacto del borrador sin guardarlo. En móvil se alterna entre
edición y vista previa conservando los cambios. Guardar sigue siendo explícito y
las sugerencias de IA requieren revisión y aplicación. Aún no publicado; pendiente
validar PDF reales y paridad de plantillas avanzadas.


General AI Assistant redesign (development draft): Start with business-aware
suggestions and a centered composer, then continue in a readable conversation
with bottom input. Ask and Guided modes share a compact selector while preserving
separate conversations. Temporary-session information and confirmed reset make
session behavior explicit. Financial tables retain filtering and pagination, with
contextual navigation to invoices or banking. Voice and saved history are not
included in this React increment.

Rediseño del Asistente IA general (borrador de desarrollo): Comienza con sugerencias
sobre tu negocio y un editor centrado; continúa en una conversación legible con el
editor inferior. Preguntar y Guiado comparten un selector compacto y conservan sus
conversaciones separadas. La información de sesión temporal y la confirmación al
reiniciar aclaran qué se conserva. Las tablas financieras mantienen filtros y
paginación, con acceso contextual a Facturas o Banco. Este cambio de React no
incluye voz ni historial guardado.

Validation: build/typecheck, 167 unit tests and 12 targeted desktop/mobile fixtures
passed. Desktop conversation and Spanish dark mobile reviewed visually. No live
Insights calls, production writes or deployment; release remains pending.

Quotation toolbar (development draft): Presupuestos groups proposal and itemized
quotation creation under one New menu while keeping their workflows separate.
Refresh, export, inline filters and pagination use compact grouped controls. Export
still downloads all quotation PDFs for the selected business, regardless of filters.

Barra de presupuestos (borrador de desarrollo): Presupuestos agrupa Nueva propuesta
y Nuevo presupuesto por partidas en Nuevo, manteniendo sus flujos independientes.
Actualizar, Exportar, filtros y paginación usan controles compactos y agrupados.
La exportación conserva todos los PDF del negocio seleccionado, sin limitarse a filtros.

Quotation toolbar validation: build/typecheck and six desktop/mobile fixture checks
passed; screenshots inspected. No production writes or deployment. Live export
validation remains pending.

Plans and Premium (development draft): View recorded plan details separately from
Premium feature cards, open enabled features through Manage, or explicitly request
access for the selected business. Requests ask Hexora to review terms; they do not
activate a feature or confirm a purchase. Pending indicators apply to this session.

Planes y Premium (borrador de desarrollo): Consulta las condiciones registradas en
Mi plan y las tarjetas en Funciones Premium. Gestiona las funciones activadas o
solicita acceso explícitamente para el negocio seleccionado. La solicitud pide una
revisión de condiciones; no activa la función ni confirma una compra. El estado de
solicitud pendiente corresponde a esta sesión.

Premium validation: build/typecheck, three unit checks and eight desktop/mobile
fixture checks passed; screenshots inspected. No real support requests or billing
changes were sent. Live verification and release remain pending.


PDF proposal workflow (development draft): Proposal creation now uses Base template,
Data, Sections and Images with the shared live preview and exact PDF/download.
Choose a registered client or enter a manual name, set seasonal months and visit
frequencies, and add, reorder or remove individual scope items. Saving and issuing
remain explicit and preserve server calculations and issued-change reasons.

Flujo de presupuestos PDF (borrador de desarrollo): La creación de propuestas usa
Plantilla base, Datos, Secciones e Imágenes con vista rápida, PDF exacto y descarga.
Selecciona un cliente registrado o introduce un nombre manual, configura meses y
frecuencias de temporada y añade, ordena o elimina elementos del alcance. Guardar
 y emitir siguen siendo acciones explícitas y conservan los cálculos del servidor
y los motivos de modificación de documentos emitidos.

Validation: build/typecheck and 171 unit tests passed; the 32-check proposal browser
suite passed, followed by six targeted checks covering final changes and two new
manual-client/exact-PDF checks (34 distinct desktop/mobile checks overall). Desktop
and mobile data screens visually inspected. Fixture-only; not deployed/live validated.

Invoice AI review (development draft): Review proposed concepts with clearer quantity,
price, VAT and estimated totals. Repeated descriptions and excess conversation space
are reduced. Apply still requires confirmation and saving remains explicit; unsaved
PDF availability is explained in a compact expandable note.

Revisión de IA en facturas (borrador de desarrollo): Revisa los conceptos propuestos
con cantidades, precios, IVA e importes estimados más claros. Se reducen las
descripciones repetidas y el espacio vacío de la conversación. Aplicar sigue
requiriendo confirmación y guardar es explícito; la disponibilidad del PDF se explica
en una nota desplegable compacta.

Invoice AI review validation: build/typecheck and six desktop/mobile fixture checks
passed. No live business writes or deployment; live validation remains pending.

Save draft correction (development draft): Save draft remains available for a valid
existing draft. Explicit saving updates the same document and shows server-verified
confirmation; it does not create another invoice or issue it.

Corrección de Guardar borrador (borrador de desarrollo): Guardar borrador permanece
disponible para un borrador existente válido. Al guardar explícitamente se actualiza
el mismo documento y se muestra la confirmación del servidor; no se crea otra
factura ni se emite.

Save draft validation: build/typecheck and four desktop/mobile regression checks
passed, including verification that saving updates the existing ID without create
or issue requests. Live validation remains pending.


Receipt and quotation editing (development draft): Existing receipts now use a
native client → lines → review/PDF flow with their saved date, notes and line
values populated. Itemized quotations retain their native client → dates → lines
→ review editor. Both open through row Edit actions, retain changes across steps,
and protect issued corrections with reasons and confirmation. Stale records block
saving, and invoice-only controls are excluded from receipts.

Edición de recibos y presupuestos (borrador de desarrollo): Los recibos existentes
usan el flujo nativo cliente → conceptos → revisión/PDF con fecha, notas e importes
cargados. Los presupuestos por partidas conservan su editor cliente → fechas →
conceptos → revisión. Ambos se abren desde Editar, conservan cambios entre pasos
y protegen las modificaciones de documentos emitidos con motivo y confirmación.
Los documentos modificados por otra persona bloquean el guardado; los recibos no
incluyen controles exclusivos de facturas.

Validation: build/typecheck and 171 unit tests passed; targeted edit/review coverage
passed on desktop/mobile, including original PDF endpoints and no frontend totals
writes. No live document mutations or deployment. Advanced unsupported document
structures retain their existing Flutter handoff.

Final edit validation: the full document browser run passed 47/48 checks; one mobile
client-load timeout passed on the targeted rerun. Six final targeted checks passed
after the last presentation change; 48 distinct document cases have passing
coverage across the suite and reruns. Receipt desktop edit screenshot inspected.

Invoice row selection (development draft): select individual invoices with
Ctrl/Cmd-click or a range with Shift-click. See the selected count and clear the
selection at any time. Normal clicks continue to open document details. Selection
alone does not issue, send or modify invoices. Not released; live validation pending.

Selección de facturas (borrador de desarrollo): selecciona facturas individuales
con Ctrl/Cmd + clic o un intervalo con Mayús + clic. Consulta el número seleccionado
y limpia la selección en cualquier momento. Un clic normal sigue abriendo el
detalle. Seleccionar no emite, envía ni modifica facturas. Aún no publicado;
validación en producción pendiente.

Navigation (development draft): changing screens and using browser Back/Forward keeps the displayed section aligned with the address without reloading. Open document drafts are preserved. Desktop/mobile fixture validation; not deployed.

Navegación (borrador de desarrollo): cambiar de pantalla y usar Atrás/Adelante del navegador mantiene la sección visible sincronizada con la dirección, sin recargar. Se conservan los borradores abiertos. Validación con datos simulados en escritorio y móvil; aún no desplegado.


Bank summary graphs (development draft): the React Bank screen now includes
calendar-year/month trends, income/expense split, movement volume, period averages
and top merchants. Statement and period filters remain selected when switching
tabs. Failed statement requests show an error instead of incomplete totals.
Not released; live authorized banking verification remains pending. Daily activity, ticket sizes and linked/contact proportions are included.
Freshness and settlement comparisons remain in Flutter.

Gráficos de resumen bancario (borrador de desarrollo): Banco en React incluye
evolución anual/mensual, distribución de ingresos y gastos, volumen de movimientos,
medias por período y principales comercios. Los filtros de extracto y período se
conservan al cambiar de pestaña. Los fallos de consulta muestran un error en lugar
de totales incompletos. No publicado; pendiente de verificación bancaria real.
También incluye actividad diaria, importes por movimiento y proporciones de
vínculos con contactos/documentos. La vigencia de datos y las comparaciones de
liquidación permanecen en Flutter.


### Telegram topics and exports — local draft

English: Open forum topics directly in React, browse their history and keep text
and attachment drafts separate for each topic. Export a chat with date/message
filters and optional files, follow progress, cancel with confirmation and download
the ZIP archive. Export references survive reloads in the same browser session.
Supported formats are JSON and JSONL; exports cover the chat, including all topics.
This supersedes earlier topic/export handoff limitations in this draft. Account
connection and other unsupported attachment workflows still use current Hexora.
Not deployed; live Telegram validation remains pending.

Español: Abre los temas del foro directamente en React, consulta su historial y
conserva borradores de texto y adjuntos separados por tema. Exporta un chat con
filtros de fechas/mensajes y archivos opcionales, consulta el progreso, cancela con
confirmación y descarga el ZIP. La referencia de exportación se conserva al
recargar en la misma sesión del navegador. Los formatos admitidos son JSON y JSONL;
se exporta el chat con todos sus temas. Se sustituyen las limitaciones anteriores
de temas/exportación indicadas en este borrador. La conexión de cuentas y otros
flujos de adjuntos aún no migrados siguen en Hexora actual. No desplegado;
validación con Telegram real pendiente.

Internal verification for Telegram topics/exports: production build/typecheck,
188 unit tests and 28 mocked desktop/mobile Telegram browser checks passed;
Spanish dark-mode and mobile dialog visuals reviewed, with two focused reruns
passing after checkbox layout adjustment. Live account validation and deployment
remain pending; announcement status remains draft.

### Contextual calendar event editor — local draft

**English:** Create and edit calendar events in a compact side panel while keeping
the calendar visible. The same form expands or fills narrow screens, retains
entered details, and keeps review/save actions in reach. An unsaved calendar block
follows title and schedule changes without creating an event. Search participants,
review selected people as chips, and configure reminders and photo requirements in
compact sections. Review the event before the existing final save/notification
confirmation. Eligible individual AI proposals can open this editor while keeping
the existing AI confirmation workflow.

**Español:** Crea y edita eventos en un panel compacto junto al calendario. El mismo
formulario se amplía o ocupa las pantallas estrechas, conserva los datos y mantiene
las acciones de revisión y guardado visibles. Un bloque sin guardar refleja el
título y horario sin crear el evento. Busca participantes, revisa las personas
seleccionadas y configura recordatorios y fotos de finalización en secciones
compactas. Revisa el evento antes de la confirmación final existente. Las propuestas
individuales de IA compatibles pueden abrir este editor conservando su flujo de
confirmación.

Internal state: draft; local implementation only for this change. Backend contracts,
recurrence rules, assignments and notification behavior remain unchanged. AI route
batches retain their existing route review. Live notification delivery and
production parity require authorized validation; this entry is not a deployment
or publication claim.

Local verification for the contextual editor: build/typecheck, 188 unit tests and
54 desktop/mobile calendar browser fixtures passed against the production bundle.
Four focused desktop/mobile checks also passed after placing all-day draft previews
in the day heading. Desktop, mobile and Spanish/dark screenshots inspected.

### Email inbox and template library refinements — draft

**English:** Browse emails with compact navigation and message actions beside the
conversation. Read messages with less excessive blank spacing. Find reusable
messages by name or document purpose using readable template categories, clearer
empty/search states, and a mobile return action that protects unsaved edits.

**Español:** Consulta el correo con navegación compacta y acciones junto a la
conversación. Lee los mensajes con menos espacios vacíos. Encuentra contenido
reutilizable por nombre o uso del documento, con categorías legibles, estados de
búsqueda más claros y una acción para volver a la biblioteca que protege los cambios
sin guardar en móvil.

Existing send, preview, attachment, account and delete workflows remain unchanged.
Draft for internal review; publication is not authorized by web deployment.

Local verification: build/typecheck and 32 desktop/mobile mail scenarios passed;
reader and template-library screenshots inspected. Live email sends were not tested.

Deployment evidence: user-authorized React update activated release
`hexora-react-20261202T223554Z-7fMj2rRa`; 189 unit tests, production build and exact-byte
public entry/assets checks passed. This announcement remains an internal draft.


### Home workflow reliability — internal draft, 2026-12-02

**English:** Home accepts questions up to the full 4,000-character limit for review
in the assistant. The bank overview uses the same validated loading flow as Bank,
with a longer timeout and a complete retry after failure. Failed monthly refreshes
show unavailable values rather than stale totals.

**Español:** Inicio admite preguntas de hasta 4.000 caracteres para revisarlas en
el asistente. El resumen bancario utiliza la misma carga validada que Banco, con
más tiempo de espera y un reintento completo tras un fallo. Las actualizaciones
mensuales fallidas muestran valores no disponibles en lugar de totales anteriores.

Verification: build/typecheck and 18 desktop/mobile Home/dashboard fixture scenarios
passed, including financial date boundaries, recovery, scoped data, review-only AI
handoff and navigation without reloading. The existing Premium navigation assertion
was updated to its current tab-panel semantics. Live authenticated bank/provider data
has not been verified; these checks do not establish the cause of the screenshot’s
server error. This announcement remains a draft.

Deployment evidence: the user-authorized update script activated
`hexora-react-20261202T224046Z-awypkrnP` at `/hexora/`; 189 unit tests and the
production build passed. Exact-byte entry/deep-link/assets checks and public browser
startup passed (HTTP 200, login rendered, no page errors). Authenticated Home data
remains fixture-verified only. Flutter remains available at `/hexora-flutter/`.


### Mobile section compatibility — internal draft, 2026-12-02

**English:** React sections adapt to narrow phones and touch tablets with wrapping
headers and actions, contained search fields, responsive pagination and larger touch
controls. Form text avoids automatic iPhone focus zoom while preserving manual zoom.
Expenses and Providers keep their actions on-screen. Mobile table layouts retain
data filters and right-aligned monetary values.

**Español:** Las secciones React se adaptan a móviles estrechos y tabletas táctiles
con títulos y acciones que se ajustan al ancho, búsquedas contenidas, paginación
adaptable y controles táctiles más grandes. El texto de los formularios evita el
zoom automático del iPhone al enfocar, manteniendo el zoom manual. Gastos y
Proveedores mantienen sus acciones visibles. Las tablas móviles conservan los
filtros y los importes alineados a la derecha.

Verification uses Chromium desktop/mobile emulation and API fixtures. All 35
registered destinations are covered at 320px and 768px; populated interactions
remain covered by the module suites. Native iOS/Android keyboards and real hardware
have not been tested. Full-suite baseline failures are recorded in the migration
audit; this is not a claim of complete live workflow parity. Announcement stays draft.

Final targeted verification: five mobile checks passed after the composer font fix,
including every registered destination's overflow/editable-text checks at both widths
and assistant draft, mode, multiline and pending-send behavior. No live business
writes were used. The existing 22 full-suite baseline failures remain unresolved.

Deployment: user-authorized update script activated
`hexora-react-20261202T225134Z-dNyJT7gw`. Its 189 unit tests, production build and
entry/asset health checks passed. Live public startup at 320px returned HTTP 200,
rendered login without horizontal overflow and reported no page errors. This does
not substitute for authenticated live workflow or physical-device verification.

### Follow-up mobile audit

EN: Global navigation controls now meet the 44px mobile touch-target standard;
contextual actions also use comfortable targets on narrow screens. Provider and
service forms are checked at 320px and short landscape heights, including draft
retention after resizing and cancelled dismissal.

ES: Los controles de navegación global ahora tienen áreas táctiles de al menos
44px; las acciones contextuales también mantienen ese tamaño en pantallas estrechas.
Se comprueban los formularios de proveedores y servicios a 320px y en horizontal,
conservando los cambios al redimensionar o cancelar el cierre.

Physical iOS/Android keyboard and device verification remains pending.

Follow-up verification: 122 selected mobile browser tests and 19 desktop checks
passed against the production bundle, including all 35 registered destinations
at 320/768px and populated workflow fixtures. Build/typecheck passed. Previous
full-suite baseline failures were not resolved by this targeted audit.

Follow-up deployment: the authorized update script activated
`hexora-react-20261202T225719Z-bdMZV6BT` at https://hexora.dev/hexora/.
All 189 unit tests, production build and deployment health checks passed.
Log: /tmp/mobile-recheck-deploy.log. Announcement remains draft.


## Recurring receipts list — development draft

EN: Mobile recurring receipts now includes compact touch-friendly rows, collapsible
filters and a full-screen series summary with back navigation. Reviewing a series
preserves the current search and filters; supported status actions keep confirmation.
This adapts Flutter’s selected-series interaction. Receipt-series creation, editing
and generated-document workflows are not newly migrated by this layout change.

ES: Recibos recurrentes incorpora filas compactas para uso táctil, filtros plegables
y un resumen de serie a pantalla completa con navegación de vuelta. Revisar una
serie conserva la búsqueda y los filtros; las acciones de estado mantienen la
confirmación. Se adapta la interacción de selección de Flutter. Este cambio de
presentación no migra la creación, edición ni documentos generados de las series.

EN: Recurring receipts has a clearer list with readable upcoming dates, localized
statuses and frequencies, series/client search, column filters and result counts.
Empty searches offer a reset, and long lists use the page scroll. Pause, resume and
cancellation keep their existing confirmations. Creating series and editing rules
or lines remain in current Hexora. Local preview only; not released.

ES: Recibos recurrentes presenta fechas legibles, estados y frecuencias traducidos,
búsqueda por serie o cliente, filtros por columna y recuento de resultados.
Las búsquedas sin coincidencias permiten restablecer filtros y las listas largas
usan el desplazamiento de la página. Pausar, reanudar y cancelar conservan sus
confirmaciones. Crear series y editar reglas o conceptos sigue en Hexora actual.
Vista previa local; aún no publicada.

Bank navigation and analytics (development draft): Open import, movements and bank
reports directly from the unified tree. Upload Excel statements with confirmation,
compare calendar and settlement periods, and inspect statement freshness. Existing
access checks and business scope remain in place. Automatic provider connections
still open current Hexora; this change does not migrate that authorization flow.

Navegación y analíticas bancarias (borrador de desarrollo): Abre importación,
movimientos e informes desde el árbol unificado. Importa extractos Excel con
confirmación, compara períodos naturales y de liquidación y consulta el estado de
actualización. Se mantienen los permisos y el aislamiento por negocio. Las conexiones
automáticas con proveedores siguen en Hexora actual; no se migra su autorización.


Bank migration verification (local only): 14 unit checks and 12 desktop/mobile
browser fixture checks passed, with production bundling and comparison screenshot
review. Final workspace typecheck is blocked by concurrent TelegramDraft.file
errors. Real bank imports/provider authorization remain unverified; not released.

Guided menu refinement (draft; local preview):
EN: Guided assistant choices appear once as clickable options instead of repeating
the same numbered list. Explanations and conversation context are preserved.
ES: Las opciones del asistente guiado aparecen una sola vez como acciones pulsables,
sin repetir la misma lista numerada. Se conservan las explicaciones y el contexto.
Internal verification: three unit tests and eight desktop/mobile browser fixtures
passed; Vite bundling passed. Full typecheck was blocked by unrelated unused
parameters in proposal browser tests. Not published.


### Expanded responsive audit — internal draft, 2026-12-03

EN: Document filters now fit the available panel width beside an expanded sidebar. PDF controls are easier to use on phones and tablets with 44px touch targets, including expanded previews. The responsive checks now cover all registered React sections at five widths, with separate populated workflow checks for desktop, tablet and phone layouts. This is local fixture validation, not a claim of full live or physical-device parity.

ES: Los filtros de documentos se ajustan al ancho disponible junto al menú lateral ampliado. Los controles PDF son más fáciles de usar en móviles y tabletas gracias a objetivos táctiles de 44px, también en las vistas ampliadas. Las comprobaciones adaptables abarcan todas las secciones React registradas en cinco anchos, con pruebas separadas de flujos con datos para escritorio, tableta y móvil. Es una validación local con datos de prueba, no una confirmación de paridad completa en producción ni en dispositivos físicos.


Responsive audit verification (2026-12-03): isolated production build and 57 targeted desktop/tablet/phone fixture checks passed, including every one of the 48 registered destinations at 320/390/768/1024/1440px. The broader exploratory workflow suite is not clean: 871 passed, 90 failed, five skipped; 12 failures subsequently passed in the targeted rerun. Remaining workflow and physical-device verification gaps are recorded in docs/migration-audit.md and docs/responsive-audit-results.json. No release/deployment claim.


Continued responsive verification (internal, 2026-12-03): 75 distinct navigation,
bar/preferences, filtering, recurrence and tab checks have passing latest results
across desktop/tablet/phone Chromium after targeted reruns (73/75 initially, then
9/9 column-filter and 3/3 branch-state checks). This test-only maintenance clears
17 more historical failures; 61 broader workflow failures remain unrecertified.
Production build/typecheck passed. No new product change, deployment or release
claim; existing EN/ES draft copy and draft status are unchanged. See the migration
audit and machine-readable responsive audit for detailed evidence and limits.


Settings/Premium/sending verification (internal, 2026-12-03): 21 selected
Chromium desktop/tablet/phone checks now have passing latest results (20/21, then
6/6 Premium rerun). Includes persisted preferences, business isolation and access
guards, original PDF download bytes, explicit sending and uncertain-send protection.
All API writes were fixtures. Build/typecheck passed. Test maintenance only; no
new product announcement or deployment. Clears 9 additional historical failures;
52 broader workflow failures remain unrecertified. Draft status unchanged.


Responsive deployment verification (internal, 2026-12-03): user-authorized release
`hexora-react-20261203T094459Z-p3cCBBtz` is live at `https://hexora.dev/hexora/`.
227 unit tests and 64 production-path browser checks passed (one unit and two
browser skips). All 48 sections passed at five widths across desktop/tablet/phone
profiles. Five additional width sweeps against public assets passed with mocked
business data. Public entry/assets match the uploaded build; Flutter fallback is
healthy. Existing tabs can reload to receive the new layout. No announcements were
published; this file stays draft. The 52 pending historical workflow checks and
physical-device/live-data limitations remain recorded in the migration audit.


PDF production preview fix (draft; pending deployment):
EN: A prepared fix bundles the PDF rendering worker as JavaScript to address PDF
previews failing on hosting that serves .mjs files as binary downloads. Deployment
checks also verify its content type. This fix is not yet deployed.
ES: Se ha preparado una corrección que empaqueta el motor de PDF como JavaScript
para evitar fallos de vista previa en servidores que entregan archivos .mjs como
descargas binarias. Las comprobaciones de despliegue verifican también su tipo de
contenido. Esta corrección todavía no está desplegada.
Verification: production-base build/typecheck and 16 desktop/mobile PDF/detail
fixture browser checks passed. Live public asset headers confirmed the MIME
mismatch; no customer documents were fetched and production was not modified.


Recurring-invoice details refinement (draft; pending deployment):

EN: Recurrence details have a clearer header and compact summary of the amount,
next issue and end date. Rule information uses natural frequency labels and
localized dates, with timezone shown separately. Editing and manual generation
remain visible; pause, resume and deletion are grouped in a three-dot menu with
existing confirmations. The dialog becomes a full-screen sheet on phones.

ES: Los detalles de recurrencia incorporan una cabecera más clara y un resumen
compacto del importe, próxima emisión y fecha de fin. La regla muestra frecuencias
naturales y fechas localizadas, con la zona horaria separada. Editar y generar
manualmente siguen visibles; pausar, reanudar y eliminar se agrupan en un menú de
tres puntos que conserva las confirmaciones. En móvil se abre a pantalla completa.

This draft describes local work; it does not mark the change deployed or approved.

Verification for the recurrence-detail refinement: production build/typecheck,
8 recurrence unit checks and 36 desktop/mobile fixture browser checks passed.
Responsive layouts at 320/768/1440px, keyboard navigation, confirmation guards and
light/dark screenshots were checked locally. Live verification remains pending
deployment.

Invoice toolbar (local, not deployed): A compact toolbar places status, search,
payment and date filters beside invoice creation. Date presets and custom ranges
open in a popover or phone sheet; active filters are highlighted and preserved on
refresh. Narrow phones wrap controls to keep them accessible. Live validation pending.

Barra de facturas (local, sin desplegar): una barra compacta reúne estado, búsqueda,
pago y fecha junto a la creación de facturas. Los períodos predefinidos y rangos
personalizados se abren en un desplegable o panel inferior móvil; los filtros activos
se destacan y se conservan al actualizar. En teléfonos estrechos, los controles se
reparten en varias filas para mantener su accesibilidad. Validación real pendiente.


Compact search toolbars (development draft, not released): React lists place search,
filters and related actions together to leave more room for records. Filters collapse
into a shared dialog on narrow screens; date ranges use one control. Existing
permissions and creation, export, refresh and filtering workflows are retained.

Barras de búsqueda compactas (borrador de desarrollo, sin publicar): Los listados
de React reúnen búsqueda, filtros y acciones para dejar más espacio a los registros.
En pantallas estrechas los filtros se agrupan en un diálogo y las fechas usan un
único control de intervalo. Se conservan permisos y flujos de creación, exportación,
actualización y filtrado.

Compact navigation (local, not deployed): The desktop global bar and workspace tabs
use 84px combined. The company name is emphasized, business photos stay square with
rounded corners, and personal avatars remain circular. Mobile controls keep larger
touch targets. Live/device verification remains pending.

Navegación compacta (local, sin desplegar): la barra global y las pestañas de escritorio
ocupan 84px en total. Se destaca el nombre de la empresa; sus fotos mantienen una forma
cuadrada con esquinas redondeadas, mientras que los avatares personales siguen siendo
circulares. Los controles móviles conservan áreas táctiles amplias. Validación real y
en dispositivos pendiente.

Full-height listings (local, not deployed): Primary desktop data lists use the
remaining workspace height, with compact rows and accessible headers, totals and
pagination. Mobile retains natural page scrolling. Embedded tables and analytics
keep their contextual layouts. Live validation pending.

Listados a altura completa (local, sin desplegar): los listados principales de
escritorio aprovechan la altura disponible, con filas compactas y cabeceras, totales
y paginación accesibles. En móvil se mantiene el desplazamiento natural de la página.
Las tablas integradas y analíticas conservan su distribución contextual. Validación
real pendiente.

Compact toolbar verification: local fixture checks cover five viewport widths, both
sidebar states, theme tokens, date-range cancellation/application, keyboard focus,
permissions and retained filters. Unit suite: 234 passed, one existing skipped.
The last broad regression batch passed 72 desktop checks; 10 focused mobile checks
also passed. No live business writes, publication or deployment were performed.

Final toolbar verification: 119 distinct local browser fixture cases passed across
the task runs, including 8 final Telegram desktop/mobile cases and production
bundling. Whole-workspace typecheck is currently blocked by unrelated concurrent
dashboard component prop mismatches in `home.tsx`; no toolbar-change type errors
were reported. Release remains a draft, not deployed.

Recurring receipts follow-up (local, not deployed): The full-height list keeps
search and refresh visible, with accessible pagination and existing action
confirmations preserved.

Seguimiento de recibos recurrentes (local, sin desplegar): el listado a altura
completa mantiene visibles la búsqueda y la actualización, con paginación accesible
y las confirmaciones de acciones existentes.

### What’s new feed — local draft, 2026-12-03

What’s new feed (local, not deployed): Home → What’s new lists product updates as
compact rows with a category icon, category and date, title and a two-line summary.
On wider screens the list and a reading pane share the full workspace: select an
update to read its full content, image and video link right beside the list. On
phones the update opens as its own view, and Back returns you to the same place.
Your selection, category and page are kept while you move between Home sections.
Filter by New features, Improvements, Fixes or Notices from the same toolbar as the
title. Categories appear only when the update has one.

Feed de novedades (local, sin desplegar): Inicio → Novedades muestra las
actualizaciones como filas compactas con icono y categoría, fecha, título y un
resumen de dos líneas. En pantallas amplias, la lista y un panel de lectura
comparten todo el espacio de trabajo: selecciona una novedad para leer su contenido
completo, su imagen y su enlace de vídeo junto a la lista. En el móvil, la novedad
se abre en su propia vista y Volver te devuelve a la misma posición. La selección,
la categoría y la página se conservan al cambiar de sección en Inicio. Filtra por
Nuevas funciones, Mejoras, Correcciones o Avisos desde la misma barra del título. La
categoría solo aparece cuando la novedad la tiene.

Internal validation (master-detail revision, 2026-12-03): typecheck passed; 4 news
unit tests pass. `tests/browser/home-news.spec.ts` (4 desktop/mobile fixture checks)
covers the 35–41% list share and bounded panes at 1440px, first-item display without
a read write, explicit selection writing read state only for unread items, keyboard
selection, selection retention across Home tabs, the narrow detail view with heading
focus, Back/Escape focus restoration, unsafe-media suppression, server-side category
filtering with selection fallback, the empty state and recovery, dark theme and
320/768/1100px overflow. home-migration, compact-toolbars and mobile-sections specs
were rerun: 4 cases (compact-toolbars filter dialogs on desktop/mobile; mobile Home
workspace-tab and shortcut cases) fail at workspace-tab steps and fail identically
with this change removed, so they are pre-existing in the working tree. Backend
category values are mapped exactly: `maintenance` is shown as Notice/Aviso;
`security` is displayed only if the API returns it. There is no search because the
announcements API has no search parameter. Not verified against live announcements.


Sidebar categories and density (local, not deployed): The React menu uses compact
rows and saved category disclosures, while Premium and Settings remain in a small
footer outside the scrolling operational menu. Switching tabs reveals the active
page; compact mode retains all permitted icons and disclosure preferences.

Categorías y densidad del menú (local, sin desplegar): El menú de React incorpora
filas compactas y categorías plegables que recuerdan tus preferencias. Premium y
Ajustes permanecen en una zona inferior fuera del listado desplazable. Al cambiar
de pestaña se muestra la página activa; el modo compacto mantiene los iconos
permitidos y las preferencias de expansión.

Sidebar increment verification (2026-12-03): TypeScript, production build and 248
unit checks passed (one existing skip); 18 desktop/mobile navigation fixture checks
passed, including all three theme variants. Production deployment and live-user
validation of this increment remain pending.


Configurable sidebar accordion (local, not deployed): Expanding a category or
submenu closes its siblings by default without changing the open page. Settings →
Navigation → Menu behaviour lets users disable automatic collapse. The preference
is saved per user in this browser across sessions, not synchronized across devices. Denser rows, readable wrapping
labels and quieter parent highlights leave more room for navigation. Switching
workspace tabs reveals the active page; sidebar modes retain manual scroll.

Acordeón configurable del menú (local, sin desplegar): Al desplegar una categoría
o submenú se cierran sus hermanos por defecto sin cambiar la página abierta.
Ajustes → Navegación → Comportamiento del menú permite desactivar “Contraer
automáticamente”. La preferencia se guarda por usuario en este navegador entre
sesiones; no se sincroniza entre dispositivos. Las filas más compactas,
los textos legibles y el resaltado discreto de los grupos dejan más espacio. Al
cambiar de pestaña se muestra la página activa; los modos del menú conservan su
posición de desplazamiento manual.

Nested sidebar verification: 254 unit checks and 21 desktop/mobile browser checks
passed; one unit check and the desktop-only scroll scenario on mobile were skipped.
Bundle generation passed. Repository-wide TypeScript verification remains blocked
by an unrelated concurrent document-detail call-signature change. This sidebar
increment remains local and is not deployed.

Global accordion follow-up (2026-12-03): production build and 9 navigation model checks passed. Desktop/mobile fixtures verify category and nested collapse, Calendar access, active workspace preservation and preference reload. Live authenticated validation remains pending; draft remains local and unpublished.

Final accordion verification: 21 desktop/mobile browser checks passed; the desktop-only scroll-restoration check is intentionally skipped on mobile. The mobile preference test closes the navigation drawer before interacting with Settings.


Calendar and Map planning chat (local, not deployed): Plan events and client visits
from either section, refine requests through follow-up messages, and review event
or route proposals before confirming. The selected date and optional map client
provide context. Map proposals open the existing calendar editor for changes.
Temporary conversations and unsent text remain available when switching views;
permissions and explicit saving remain unchanged. Reloading does not retain chat
history. This increment is pending deployment and live workflow validation.

Chat de planificación en Calendario y Mapa (local, sin desplegar): Planifica
eventos y visitas desde ambas secciones, ajusta las solicitudes mediante mensajes
y revisa las propuestas de eventos o rutas antes de confirmar. La fecha elegida y
el cliente seleccionado en el mapa aportan contexto. Las propuestas del mapa se
pueden modificar en el editor del calendario. La conversación temporal y el texto
pendiente se conservan al cambiar de vista; se mantienen los permisos y el guardado
explícito. El historial no se conserva al recargar. Pendiente de despliegue y de
validación del flujo real.

Contextual planning verification: TypeScript/build, 262 unit tests (one existing
skip), and 24 desktop/mobile browser fixture checks passed. Map/calendar context,
follow-ups, permissions, route review, shared-editor confirmation and ambiguous-save
protection were covered. Live provider and production workflow validation remain
pending; this increment has not been deployed.


### Home operational dashboard redesign — local, not deployed

EN: Home now has compact internal tabs that no longer stretch into unused
workspace height. Four clear KPI cards highlight invoices, invoices with payments
(including partial payments), pending invoices and active customers. A compact
payment distribution uses the same recorded counts. Quick actions, today's agenda
and recent invoice activity are easier to scan; a small curated tool selection
replaces the duplicate module menu. All detailed sections remain internal Home tabs.

ES: Inicio ahora tiene pestañas internas compactas que no se estiran para ocupar
el espacio libre. Cuatro indicadores destacan facturas, facturas con pagos
(incluidos los parciales), pendientes y clientes activos. Una distribución compacta
de pagos utiliza los mismos recuentos registrados. Los accesos rápidos, la agenda
de hoy y las facturas recientes se leen con mayor claridad; una selección breve
de herramientas sustituye al menú de módulos duplicado. Las secciones detalladas
siguen siendo pestañas internas de Inicio.

Verification: production build and 6 dashboard/data unit checks passed. Browser
fixture validation covers desktop/mobile layout, internal tabs, business isolation,
permissions, partial-payment counts and existing navigation. Live authenticated
validation remains pending; this draft is unpublished.

Final Home redesign verification: 24 desktop/mobile browser fixture checks passed, including 38px desktop tabs, four-column KPIs, exact payment counts, internal-tab retention, permissions, business switching and narrow-screen overflow. Production build and 6 focused unit tests passed. Live authenticated validation remains pending.


### Home Agenda daily operations — local, not deployed

EN: Agenda now brings compact date navigation, today's events, upcoming events and
pending-task counts together. Clearer rows show recorded times, locations and
statuses; pending tasks appear before upcoming events. The upcoming list explains
its loaded date range. Working hours and weather sit alongside the agenda on wide
screens and below it on mobile. New event opens the existing calendar editor on
the selected day, or resumes an existing draft. No event is saved by this action.

ES: Agenda reúne navegación de fechas compacta y recuentos de eventos de hoy,
próximos eventos y tareas pendientes. Las filas muestran horarios, ubicaciones y
estados disponibles; las tareas aparecen antes de los próximos eventos. La lista
indica el período cargado. El horario laboral y el tiempo se muestran al lado en
pantallas amplias y debajo en móviles. Nuevo evento abre el editor existente en
el día seleccionado o continúa un borrador abierto, sin guardar automáticamente.

Validation: production build, 11 calendar/data unit tests and 24 desktop/mobile
browser fixture checks passed. The checks cover event-editor handoff without
writes, selected dates, nonduplicated events, permissions, internal tabs, business
switching and narrow/dark layout. Live authenticated validation remains pending.


### Shared React motion — draft, pending deployment

EN: Workspace and internal tab changes, menus, dialogs, expandable forms and new
chat messages use consistent, subtle motion. Reduced-motion preferences are
respected; existing form drafts and navigation remain under their original owners.

ES: Los cambios de pantalla y pestaña, menús, diálogos, formularios desplegables y
mensajes nuevos usan animaciones sutiles y coherentes. Se respeta la preferencia de
movimiento reducido y se conservan los borradores y la navegación existentes.

Verification: TypeScript, production build, 266 unit tests and 102 Chromium browser
checks passed; one unit and four browser cases skipped. The older column-menu
fixture expecting drafts in the issued invoice list was excluded (both viewports);
other column-filter checks passed. No deployment or physical-device performance
claim. Transactional and nested dialogs retain immediate close where required.

### Change confirmations — local draft, 2026-12-03

Change confirmations (local, not deployed): when you change your business image or
invoice logo, Hexora now shows that it is saving, then confirms “Business image
updated” or “Invoice logo updated” once the change is really saved. If it fails,
your previous image stays in place and you can try again. Saving your business
profile and creating a client, with its photo and location, are confirmed the
same way. Confirmations appear briefly in a corner of the screen and do not
interrupt your work.

Confirmaciones de cambios (local, sin desplegar): al cambiar la imagen de la
empresa o el logo de facturación, Hexora muestra que se está guardando y después
confirma «Imagen de empresa actualizada» o «Logo de facturación actualizado»
cuando el cambio se ha guardado de verdad. Si falla, se mantiene la imagen
anterior y puedes volver a intentarlo. Guardar el perfil de la empresa y crear un
cliente, con su foto y ubicación, se confirman de la misma forma. Las
confirmaciones aparecen brevemente en una esquina de la pantalla y no interrumpen
tu trabajo.

Internal validation (2026-12-03): typecheck passed; unit suite 271 passed, 1
existing skipped (5 new toast store tests). Desktop/mobile fixture checks pass for
logo loading → confirmed success with in-place update and synced preview, business
image failure keeping the saved image with safe retry and business-selector sync,
uncertain logo failure offering only Reload, live-region announcements, the
three-toast cap, deduplication, keyboard dismissal, bottom-bar and chat-composer
avoidance, and existing business-profile, client-creation, chat and assistant
flows (54 + 62 cases; recurring-receipt panel and income-overview failures are
pre-existing and reproduce without these changes). Only the business profile and
client creation are migrated; other modules keep their inline feedback (audit in
`hexora-web-react/docs/design/feedback.md`). Flutter is unchanged. Live
validation pending.


### Document design workspace in Settings — draft, 2026-12-03

EN: Settings → Documents → Design is now a dedicated workspace for how your
business's invoices, receipts and quotations look. Pick a template from visual
cards, choose a brand colour from presets, a colour picker or a HEX value, set the
typography, text size and billing logo, and watch a sample invoice update beside
your settings before you save. Nothing is saved or numbered until you select Save
changes, and you can discard your edits at any time. On phones, switch between
Settings and Preview without losing changes. Fiscal and payment details stay in the
business profile. Changes apply to new documents; issued documents keep their
original design. Only the invoice sample can be previewed for now.

ES: Ajustes → Documentos → Diseño es ahora un espacio dedicado a la apariencia de
las facturas, recibos y presupuestos de tu empresa. Elige una plantilla con tarjetas
visuales, un color principal entre los predefinidos, con el selector o en HEX, la
tipografía, el tamaño del texto y el logo de facturación, y observa cómo se
actualiza una factura de ejemplo junto a la configuración antes de guardar. No se
guarda ni se numera nada hasta que pulses Guardar cambios, y puedes descartar tus
cambios en cualquier momento. En el móvil, cambia entre Configuración y Vista previa
sin perder los cambios. Los datos fiscales y de pago siguen en el perfil de empresa.
Los cambios se aplican a los nuevos documentos; los emitidos conservan su diseño
original. Por ahora solo se puede previsualizar la factura de ejemplo.

Internal status: implemented in the React app. The code is part of commit
`3df2f1ca`, which `hexora-web-react/docs/web-deployment.md` records as deployed on
2026-12-03 21:46 UTC; this feature was not separately verified in production.
Preview uses the existing `invoice-design/preview` endpoint with unsaved overrides
(no backend change); receipts/quotations have no server sample yet. Verification:
TypeScript passed; `tests/browser/document-design.spec.ts` 12/12 desktop/mobile
(unsaved preview, design-only save preserving fiscal fields, persistence after
reload, invalid HEX, stale-response ordering, failed save, discard, leave
confirmation, browser history, billing permission, centred fiscal dialog, Spanish
dark 320–1440px). Business-profile, business-management and preference suites pass
on desktop; mobile cases stalling on the bottom-bar/workspace-tab shell, and the
documents.spec editor failures (45, identical on a baseline without these changes)
are pre-existing. Live authenticated validation pending.

### Downloads panel — local draft, 2026-12-03

Downloads (local, not deployed): the Downloads button in the top bar now shows
your recent generated files for the selected business, such as invoice ZIPs and
PDFs, VAT audits and bank or analysis reports, without leaving the new web
workspace. You can see each file's type, status and time, download ready files
directly, and files still being prepared update on their own. A badge tells you
when new files are ready. The full generated-files page with filters and starting
new exports remain in current Hexora for now.

Descargas (local, sin desplegar): el botón Descargas de la barra superior muestra
ahora tus archivos generados recientes de la empresa seleccionada, como ZIP y PDF
de facturas, auditorías de IVA e informes bancarios o de análisis, sin salir del
nuevo espacio web. Puedes ver el tipo, el estado y la hora de cada archivo,
descargar directamente los que están listos, y los que se están preparando se
actualizan solos. Un indicador te avisa cuando hay archivos nuevos listos. La
página completa de archivos generados con filtros y la creación de nuevas
exportaciones siguen en Hexora actual por ahora.

Internal validation (2026-12-03): typecheck passed; unit suite 274 passed, 1
existing skipped (3 new download tests). 8 desktop/mobile fixture cases pass:
listing with Flutter labels, other-business jobs hidden, authenticated download
with correct filename, external HTTPS link fetched without the API token,
polling that starts and stops with active jobs (controlled clock), ready badge,
failure toast with working Retry, list expansion and no popover overflow. Bottom
bar, bar position, theme, business profile and mobile-sections specs pass; the
quick-settings failure is a separate concurrent navigation change. Live account
validation pending.



### Compact mobile React workspace — draft, pending deployment

EN: On phones, the workspace uses the full screen width with a compact company
bar, an overlay navigation menu and an open-workspace switcher. Document, expense
and recurrence steps collapse to a compact progress summary. Invoice, receipt and
quotation actions stay below scrolling fields, while drafts and desktop navigation
retain their existing behavior.

ES: En el móvil, el espacio de trabajo aprovecha todo el ancho con una barra de
empresa compacta, un menú superpuesto y un selector de espacios abiertos. Los
pasos de documentos, gastos y recurrencias se reducen a un indicador desplegable.
Las acciones de facturas, recibos y presupuestos permanecen bajo los campos con
desplazamiento, conservando los borradores y la navegación de escritorio.

Verification: TypeScript, production build and 274 unit tests passed (one skip).
Desktop navigation/document regressions: 20 passed. All six requested phone widths
passed the shell tests; the touch-device registry audit passed all 11 cases across
phone/tablet/desktop sizes. Populated document and expense checks verify draft
retention, guarded saving and footer visibility with reduced viewport height.
Physical mobile keyboard testing and live authenticated validation pending. Not deployed.


### Template and conversion integration — draft, pending deployment

Template follow-up (local, not deployed): Template catalogue previews recover after
loading, and cancelling a selection preserves the catalogue. AI proposals warn
before replacing subsequent edits and cancel pending generation on leaving.
Template AI uses the shared microphone composer in compatible secure browsers.
Save timeouts retain uncertain-result protection. TypeScript and production build
passed; no VM tests ran. Authenticated save/use/PDF and device validation remain pending.

Seguimiento de plantillas (local, sin desplegar): Las vistas previas se recuperan
tras cargar el catálogo y cancelar una selección mantiene el catálogo abierto.
La IA avisa antes de sustituir cambios posteriores y cancela la generación al salir.
El chat de plantillas utiliza el micrófono compartido en navegadores compatibles y
seguros. Los tiempos de espera al guardar bloquean reintentos de resultado incierto.
TypeScript y compilación correctos; sin pruebas en la VM. Pendiente la validación
real de guardado, uso, PDF y dispositivos.

Quotation conversion (local, not deployed): React identifies newly created versus
recovered invoice drafts, validates the returned document, and allows another
selection after confirmed success. Selection stays visible during filtering;
failed loading and uncertain timeouts block submission. TypeScript and production
build passed; no VM tests or live conversions ran. Concurrent conversions from
separate sessions still require backend validation: the current server checks for
an existing invoice before creating one without an atomic conversion constraint.

Conversión de presupuestos (local, sin desplegar): React distingue las facturas en
borrador nuevas de las recuperadas, valida la respuesta y permite otra selección
tras confirmar el éxito. Conserva la selección durante la búsqueda y bloquea el
envío si falla la carga o el resultado es incierto. TypeScript y compilación
correctos; sin pruebas en VM ni conversiones reales. Queda pendiente validar la
concurrencia entre sesiones: la comprobación y creación del servidor no son atómicas.

Integration verification on `codex/react-web-migration`: the four feature files
match `8c51a10b`; required shared dictation/composer files were taken from `034bab20`
while preserving the local toast-avoid marker. The remainder of that earlier
commit was not integrated. TypeScript, production build and 274 unit tests passed
(one skip). Template/conversion browser checks: 28 passed across desktop/mobile,
including cancelled selection, new/recovered conversion, timeout/foreign-response
locks, manual-edit conflict warnings and mocked dictation without auto-send.
Broader shared-chat checks: 20 passed, two conditional skips; two previously seen
toast-injection cases still fail because the injected notification does not appear.
No physical microphone capture, live writes, publishing or deployment performed.
The earlier “no VM tests” statements above describe the source commit's validation.


## Remaining 034bab20 integration — draft, pending deployment

The following source-commit notes describe the imported changes and upstream
verification. Local integration checks are recorded separately below. No deployment
or backend restart has been performed by this integration.

Member management follow-up (local, not deployed): Invitation creation, role editing,
member removal, resend and revoke have explicit feedback and dismissible toasts.
Search handles accented names, missing profiles have readable fallbacks, and members
remain accessible if invitations fail to load. Failed email delivery does not undo a
saved invitation or encourage duplicate creation. Expired invitations can be resent
or revoked. TypeScript validation and the production build passed; no VM tests ran. Authenticated delivery,
role changes, removals and responsive browser checks remain pending.


Mejoras de miembros (local, sin desplegar): Las invitaciones, edición de roles,
retirada de miembros, reenvíos y revocaciones muestran mensajes específicos y avisos
que se pueden cerrar. La búsqueda admite nombres con tildes y los perfiles incompletos
tienen textos alternativos. Un fallo al cargar invitaciones no bloquea los miembros.
Si falla el correo, se conserva la invitación para reenviarla sin crear duplicados.
Las invitaciones caducadas se pueden reenviar o revocar. TypeScript y compilación de producción validados; no se
ejecutaron pruebas en la VM. La validación autenticada y visual sigue pendiente.

## Finance overview follow-up — local, not deployed

EN: Home Finance now offers month navigation and refresh, invoice and expense counts, taxable bases, taxes, averages and shortcuts. Independent loading/error states and discrepancy notices make missing or inconsistent data visible. The difference between invoicing and expenses is explicitly not cash collected or accounting profit. Only EUR documents are included.

ES: Finanzas en Inicio incorpora navegación por meses, actualización, número de documentos, bases imponibles, impuestos, medias y accesos rápidos. Los estados de carga y error independientes y los avisos de discrepancias permiten identificar datos ausentes o inconsistentes. La diferencia entre facturación y gastos no representa cobros ni beneficio contable. Solo se incluyen documentos en EUR.

Validation: TypeScript and production build passed (existing bundle-size warnings). No VM tests or live financial mutations. Browser and authenticated API validation remain pending.

## Invoice team notes — local frontend, backend restart requested

EN: The Dates step now prioritises an optional private team note, saved with the invoice draft. Customer-visible notes remain separate in an expandable PDF-labelled section. Existing customer notes are preserved. Internal notes are limited to 1,000 characters and are not mapped to invoice PDFs.

ES: El paso Fechas incorpora una nota interna opcional para el equipo, guardada con el borrador. Las notas para el cliente siguen disponibles en una sección desplegable identificada como visible en el PDF. Las notas existentes se conservan. Las notas internas admiten 1.000 caracteres y no se incluyen en el PDF de la factura.

Validation: TypeScript, production build and backend syntax check passed. No VM tests run; authenticated save/reload and browser validation remain pending. Frontend not deployed.

## Document content and AI guidance — local, not deployed

EN: Customer-visible invoice notes move from Dates to the content step, alongside line editing. Dates retains private team notes. Document AI chat opens with guidance about work descriptions, attachments and review before saving; invoice chat also explains PDF versus internal notes. Proposal notes are labelled as customer-visible and help stays available during the conversation.

ES: Las notas de factura visibles para el cliente pasan de Fechas al paso de contenido, junto a la edición de partidas. Fechas conserva la nota interna del equipo. El chat abre con indicaciones sobre descripción del trabajo, adjuntos y revisión antes de guardar; el chat de facturas también distingue las notas del PDF de las internas. Las notas propuestas se identifican como visibles para el cliente y la ayuda sigue disponible durante la conversación.

Validation: TypeScript and production build passed. No VM tests run; browser validation remains pending. No backend changes in this follow-up.

## Document chat examples and invoice default — local, not deployed

EN: New invoice creation opens in AI mode, including from client records. Invoice, receipt and quotation chats have document-specific editable examples and image/PDF reference guidance. Clicking an example fills the composer without sending it. Existing editor mode selections are preserved. Receipts and quotations still require explicit draft preparation before chat; invoices can generate proposals before saving.

ES: La creación de facturas nuevas abre en modo IA, también desde la ficha del cliente. Los chats de facturas, recibos y presupuestos incluyen ejemplos editables específicos y orientación sobre imágenes y PDF de referencia. Los ejemplos rellenan el mensaje sin enviarlo. Se conservan las selecciones existentes del editor. Recibos y presupuestos aún requieren preparar explícitamente un borrador antes del chat; las facturas permiten generar propuestas antes de guardar.

Validation: TypeScript and production build passed. No VM tests performed; browser and authenticated end-to-end validation pending.

## AI acceptance and document review fixes — local, not deployed

EN: Invoice, receipt and quotation editors now offer Apply and edit, require a decision on pending AI proposals before continuing, and keep applied proposals eligible for PDF preview. Editing content clears an outdated preview. Issued-document edits can reach Review before entering the mandatory change reason; saving still enforces that requirement. Applying a proposal does not save or issue a document.

ES: Los editores de facturas, recibos y presupuestos ofrecen Aplicar y editar y exigen aplicar o descartar las propuestas pendientes antes de continuar. Las propuestas aplicadas permiten previsualizar el PDF; editar el contenido elimina una previsualización desactualizada. Los documentos emitidos pueden avanzar a Revisión para indicar el motivo obligatorio del cambio; guardar sigue exigiéndolo. Aplicar una propuesta no guarda ni emite el documento.

Validation: TypeScript and production build passed. No VM tests or live document writes; authenticated end-to-end and browser verification remain pending.

## Additional editor flow safeguards — local, not deployed

EN: New-document AI requests omit the untouched initial blank row. Locked editors block form submission, pending AI proposals disable manual saving, and late PDF responses are ignored if the editor content changed. An empty change reason does not prevent reaching Review, but remains required to save issued-document changes.

ES: Las solicitudes de IA omiten la fila inicial vacía sin modificar. El editor bloqueado impide enviar el formulario, las propuestas pendientes deshabilitan el guardado manual y se descartan respuestas de PDF si el contenido ha cambiado. Un motivo vacío no bloquea el acceso a Revisión, pero sigue siendo obligatorio para guardar cambios en documentos emitidos.

Validation: source review and TypeScript check completed; no VM tests or live document writes. Browser and authenticated workflow validation remain pending.

## Company documents reliability — local, not deployed

EN: Company documents now cancel stale previews when switching document or business, retain the correct download name, and show file loading and download fallback guidance. Uploads validate titles/dates/files before submission; replacing a file clears the old preview and explains that detail changes save separately. Notifications cover upload, edit, replacement and deletion. Search handles accents; permission loading and empty/filter states are clearer.

ES: Documentos de empresa cancela vistas previas desactualizadas al cambiar de documento o empresa y conserva el nombre correcto al descargar. Incluye indicadores de carga y alternativa de descarga. Valida títulos, fechas y archivos antes de enviar; al reemplazar un archivo elimina la vista previa anterior e indica que los detalles se guardan por separado. Muestra notificaciones al subir, editar, reemplazar y eliminar. La búsqueda admite acentos y los estados de permisos, lista vacía y filtros son más claros.

Validation: source/API audit and TypeScript check completed. No VM tests or live file mutations. Browser and authenticated Azure download/upload validation remain pending. Frontend only.

## Calendar reliability follow-up — local, not deployed

EN: Calendar event/task loading now waits for confirmed access, with permission-loading and retry states. Agenda pagination stays within available results after deletions or refreshes. An uncertain event save blocks resubmission and directs users to review the calendar. Save callbacks respect business switches; unavailable planning shows access feedback instead of a blank panel.

ES: El calendario carga eventos y tareas tras confirmar los permisos, con estados de carga y reintento. La paginación se mantiene dentro de los resultados disponibles tras eliminar o actualizar. Un guardado de evento incierto bloquea el reenvío e indica revisar el calendario. Los callbacks respetan los cambios de empresa y la planificación no disponible muestra información de acceso.

Validation: source/API audit and TypeScript/production build checks. No VM tests, live event writes or notifications. Authenticated browser coverage for creation, editing, assignment, recurrence, completion/reopening, deletion and AI planning remains pending. These checks do not establish full runtime parity.

## Calendar edit validation — local, not deployed

EN: Event saves revalidate titles, required customer/service selections, recurrence end dates, reminders and photo counts before confirmation. Nonexistent local times during clock changes are rejected with guidance. Saved customer/service references unavailable in current lists remain visibly identified and preserved.

ES: El guardado vuelve a validar el título, cliente y servicio obligatorios, fin de repetición, recordatorios y cantidad de fotos antes de confirmar. Los horarios locales inexistentes durante cambios de hora se rechazan con una explicación. Las referencias guardadas a clientes o servicios no disponibles siguen identificadas y se conservan.

Validation: source review, TypeScript and production build checks. No VM tests or live calendar mutations. Authenticated browser validation, including DST and recurring-event scenarios, remains pending.

## Map reliability and usability — local, not deployed

EN: Map selections and instances are isolated by business, with permission-loading recovery and date validation for planning. Failed location refreshes no longer supply selected-client context to planning. Accent-insensitive search, clear-filter actions and explanatory empty states help users find enabled service locations. Selected markers have visible and accessible states, larger touch targets and system-theme updates. Empty result sets do not initialize the map.

ES: El mapa aísla la selección y la instancia por empresa, muestra recuperación de permisos y valida las fechas de planificación. Una actualización fallida de ubicaciones no aporta el cliente seleccionado al chat. La búsqueda sin distinción de acentos, limpiar filtros y los estados vacíos facilitan encontrar ubicaciones habilitadas. Los marcadores seleccionados tienen estado visible y accesible, objetivos táctiles mayores y actualización del tema del sistema. Sin resultados no se inicializa el mapa.

Validation: source/API audit and TypeScript/production build checks. No VM tests or live planning confirmations. Browser/WebGL, Azure authentication/tiles and authenticated planning validation remain pending. No backend changes.

## AI chat microphone dictation — local, not deployed

EN: React AI Assistant, calendar/map planning and invoice/receipt/quotation chats now share microphone dictation. Compatible secure browsers show live recognised text in the editable message. Stop and review before explicitly sending; dictation never sends or saves documents/events automatically. Typing, switching context or leaving stops recognition. Permission, connection, message-limit and unsupported-browser states provide guidance; typing remains available. Receipt/quotation draft prerequisites still apply.

ES: El Asistente IA de React, la planificación de calendario/mapa y los chats de facturas/recibos/presupuestos comparten dictado por micrófono. En navegadores seguros compatibles, el texto reconocido aparece en el mensaje editable. Detén el dictado y revisa antes de enviar explícitamente; nunca envía ni guarda documentos/eventos automáticamente. Escribir, cambiar de contexto o salir detiene el reconocimiento. Hay indicaciones de permisos, conexión, límite y compatibilidad; siempre se puede escribir. Se mantienen los requisitos de borrador de recibos/presupuestos.

Validation: TypeScript and production build checks. No VM tests, microphone capture or live AI requests. Browser/device speech recognition and microphone permission testing remain pending. No new backend transcription service; availability depends on the browser recognition service. Flutter unchanged.

Microphone pre-commit review: Added a stop timeout, safe browser start/abort handling, hidden-tab cancellation, immediate context/disabled checks and preservation of existing text at the message limit. TypeScript and production build passed. No microphone/device capture or VM tests; real speech recognition remains unverified.


## Local integration verification for 034bab20 / f7ee001 — 2026-12-03

This verification updates the upstream-only checks recorded above. The existing
announcement remains a draft under `react-web-preview`; nothing was published.

EN: Integrated the member/document, finance, calendar/map and document-AI improvements
with the current React work and later template/conversion fixes. Member feedback
uses Hexora's shared notifications. Invoice AI conversations remain visible after
proposal generation, and mobile attachment sending stays reachable above the footer.

ES: Integradas las mejoras de miembros/documentos, finanzas, calendario/mapa e IA
de documentos con el trabajo actual de React y las correcciones posteriores de
plantillas/conversión. Los avisos de miembros usan las notificaciones compartidas.
El chat de facturas sigue visible tras generar la propuesta y el envío de adjuntos
permanece accesible sobre el pie de página en móvil.

Local verification: TypeScript, production build and 274 unit tests passed (one
skipped). Targeted mocked desktop/mobile browser checks cover the migrated flows,
including explicit role changes/invitations, scoped finance, calendar errors,
invoice attachment → proposal → apply/edit → save, and dictation denial/late-result
safeguards. Backend origin/main is already f7ee001; changed JavaScript files passed
syntax checks. No new backend modifications, live mutations or deployment.
Real microphone/device/service, authenticated end-to-end and Azure integration
checks remain pending. Frontend integration remains local and uncommitted.

Browser verification detail: the 60-case screen audit and 88-case desktop/mobile
workflow audit initially exposed stale fixtures/selectors and the invoice AI layout
conflicts described above. All failed cases subsequently passed targeted reruns:
50 screen checks (48 initially, then the two member cases), 16 workflow checks
(14 initially, then both seven-workflow cases), and four invoice AI cases across
desktop/mobile. The ten screen cases outside the 50-case rerun had already passed.
No claim is made that the entire repository browser suite is green; the earlier
unrelated dynamic toast-injection failures remain outside this integration audit.


### AI proposal actions follow-up — 2026-12-03 (not part of published announcement)

EN: Long AI document proposals keep the apply and edit controls accessible while
the proposal content scrolls. Apply and edit opens the existing manual editor;
confirmation and stale-proposal protections remain in place.

ES: Las propuestas largas de IA mantienen accesibles los controles para aplicar y
editar mientras se desplaza el contenido. Aplicar y editar abre el editor manual;
se conservan la confirmación y la protección frente a propuestas desactualizadas.

Verification: four desktop/mobile fixture checks passed for long proposals,
confirmation cancellation, apply-and-edit, editable descriptions and stale proposals.
Deployed through the authorized script at 2026-12-03 18:43 UTC; 274 unit tests, TypeScript, build and deployment health checks passed. No new announcement published.


## Welcome workspace refinement — 2026-12-04

EN: Business selection now leads the welcome screen, with compact navigation, search and favourites. The oversized promotional card and duplicate Home/business shortcuts are removed. A single My profile action and group creation remain readily available. News and help remain accessible. Shared surfaces, icon sizing, 200 ms colour transitions, reduced-motion support and mobile safe-area spacing keep the experience consistent across devices without changing authentication, permissions, selection or API behavior.

ES: La selección de negocio pasa a ser la tarea principal de la bienvenida, con navegación, búsqueda y favoritos compactos. Se eliminan la tarjeta promocional grande y los accesos duplicados a Inicio y negocios. Mi perfil y Crear grupo siguen accesibles. Se mantienen las novedades y la ayuda. Las superficies compartidas, los iconos coherentes, las transiciones de color de 200 ms, el movimiento reducido y los márgenes seguros móviles mantienen la coherencia sin cambiar autenticación, permisos, selección ni API.

Verification: production build and 24 desktop/mobile browser fixture checks passed. Coverage includes search, favourites, explicit selection and return, photos/fallbacks, group creation safeguards, English/Spanish, dark mode, reduced motion and widths 320/360/375/390/414/430/768/1024/1440 px. No live business writes. Deployed on 2026-12-04 from commit `a12108af`; 296 unit tests passed (one existing skip), and the same 24 browser checks passed against the public release using fixture APIs. The public businesses route matches the isolated production artifact. Announcement remains draft. Physical-device/keyboard verification remains outside this browser-emulation scope. Release: `/var/www/hexora-react-20261204T162816Z-AX8DZxWs`; rollback configuration: `/etc/nginx/hexora.before-hexora-react-20261204T162816Z-AX8DZxWs.conf`.

### Compact business selection dashboard — draft, 2026-12-04

Status: draft. Local implementation, not deployed and not verified on the public release.

EN: Choosing a business takes less scrolling. A slim header keeps the Hexora logo and your avatar, and its profile menu holds My profile, language, help and sign out. A one-line greeting and date are followed straight away by “Your businesses”, with a Create button, search and favourites. Each business is now one compact row showing the logo, name, a one-line description and the favourite star, and you can tap anywhere on the row to open it. Demonstration businesses carry a “Demo” label. The latest Hexora announcement appears below, with “View all” for earlier ones, and quick actions sit in a two-column grid. On phones, a bottom bar links to Home, Businesses, News and Profile.

ES: Elegir un negocio requiere menos desplazamiento. Una cabecera más fina mantiene el logotipo de Hexora y tu avatar, y su menú de perfil reúne Mi perfil, idioma, ayuda y cerrar sesión. Tras un saludo breve con la fecha aparece directamente «Tus negocios», con el botón Crear, la búsqueda y los favoritos. Cada negocio ocupa ahora una fila compacta con su logotipo, nombre, una descripción de una línea y la estrella de favorito, y basta con tocar cualquier parte de la fila para abrirlo. Los negocios de demostración llevan la etiqueta «Demo». Debajo aparece la última novedad de Hexora, con «Ver todas» para consultar las anteriores, y los accesos rápidos se muestran en dos columnas. En el móvil, una barra inferior enlaza con Inicio, Negocios, Novedades y Perfil. El filtro ahora dice «Todos».

Internal notes: demonstration businesses are recognised only by the existing “(Demo)” name suffix, because the API has no demo flag. The welcome header has no notification bell, because notifications are scoped to a business and no business is selected on this screen. The desktop section links (Businesses, Hexora news) are preserved. No backend, permission or selection-flow changes.

Verification: TypeScript and the production build passed. All 12 welcome browser checks (desktop and mobile projects) and the create-group checks passed against the Vite dev server with fixture APIs. They cover demo labelling, whole-row selection, single-line descriptions, latest-news default with history and pagination, the two-column quick actions, the profile menu (Escape and outside-click close), the mobile bottom bar, English/Spanish, dark mode, reduced motion and widths of 320–1440 px. Verification against a production build and the live site is pending.

### Compact workers and partners — draft, 2026-12-04

Status: draft. Local implementation, not deployed and not verified on the public release. Flutter counterpart: `responsive-workers-mobile`.

EN: The Workers and Partners lists take up less space. Add worker sits next to the title. Tabs, search and filters share one compact toolbar, and on small screens Filters becomes an icon that shows how many filters are on. Each worker is one row with initials, name, account type and job title. A green “Active” label appears only for active workers, and the hourly rate is formatted for your language and currency, for example “6,00 €/h”. Tap anywhere on a row to open the worker; the three-dot menu still opens actions such as editing and hours. Pagination appears only when there is more than one page. On phones and tablets, workers open in a full-width view with a Back button that returns you to the same search, filters, tab and position in the list, and row actions open as a bottom sheet. On desktop the editor stays beside the list.

ES: Las listas de Trabajadores y Socios ocupan menos espacio. «Añadir trabajador» está junto al título. Las pestañas, la búsqueda y los filtros comparten una barra compacta, y en pantallas pequeñas Filtros pasa a ser un icono que indica cuántos filtros hay activos. Cada trabajador ocupa una fila con sus iniciales, nombre, tipo de cuenta y puesto. La etiqueta verde «Activo» solo aparece en los trabajadores activos, y la tarifa por hora se muestra según tu idioma y moneda, por ejemplo «6,00 €/h». Basta con tocar cualquier parte de la fila para abrir el trabajador; el menú de tres puntos sigue ofreciendo acciones como editar y ver horas. La paginación solo aparece cuando hay más de una página. En móviles y tabletas, los trabajadores se abren en una vista a pantalla completa con un botón Volver que te devuelve a la misma búsqueda, filtros, pestaña y posición de la lista, y las acciones de la fila se abren en una hoja inferior. En el ordenador, el editor sigue junto a la lista.

Internal notes:
- No worker API changes.
- Employment type uses the existing linked/external or partner-role classification, and profession uses the job title. No new fields were invented.
- Advances stay inside the existing hours view, reached from “View hours”.
- The opt-in bottom sheet was added to the shared `RowActions` component. Other screens keep the floating menu.
- Permissions, confirmations, draft retention and uncertain-save locks are unchanged.

Verification:
- TypeScript and the production build passed.
- 40 of 42 browser checks passed across the workers, worker-migration and worker-hours suites on desktop and mobile. They cover locale rate formatting, neutral rate colour, single-page pagination hiding, footer refresh, whole-row selection without menu interference, the mobile detail view and Back, the bottom sheet, the icon-only filter trigger and absence of horizontal overflow.
- The 2 mobile failures click the desktop “Home” workspace tab, which the mobile shell does not show. They also fail without this change.
- Seven worker tests were already out of date before this change and have been updated.
- Production-build browser runs and live verification are pending.

### Invoices on phones and tablets — draft, 2026-12-04

Status: draft. Local implementation, not deployed and not verified on the public release.

EN: Invoices are easier to read on a phone or tablet. Instead of a wide table that you have to scroll sideways, each invoice now appears as a compact row with its number, client, date, payment and sending status, and the total in your local currency format. Rows are grouped by month, and the filtered totals appear at the end. Tap an invoice to open its details and PDF preview full screen; a checkbox on drafts lets you select one and issue it. On a computer, the full table is unchanged, and zoomed PDF previews can now be dragged with the mouse.

ES: Las facturas se leen mejor en el móvil y la tableta. En lugar de una tabla ancha que obligaba a desplazarse de lado, cada factura aparece ahora como una fila compacta con su número, cliente, fecha, estado de pago y de envío, y el total en el formato de tu moneda. Las filas se agrupan por mes y los totales filtrados aparecen al final. Toca una factura para abrir sus detalles y la vista previa del PDF a pantalla completa; una casilla en los borradores permite seleccionar uno y emitirlo. En el ordenador la tabla completa no cambia, y la vista previa ampliada del PDF ahora se puede arrastrar con el ratón.

Internal notes:
- New reusable presentation component `components/document-list.tsx`, intended for receipts, quotations and expenses next. Data, selection rules, permissions and actions stay with the owning module.
- The shared `DocumentDetail` (8 consumers) was refined in place rather than duplicated.
- Column header filters and sorting remain table-only; toolbar search and filters apply in both layouts.
- Mouse drag-to-pan takes precedence over text selection only while a page is zoomed wider than the viewer.
- No backend, API, numbering, fiscal-calculation, PDF-generation or permission changes.

Verification:
- TypeScript and the production build passed.
- The new responsive suite passed. It covers 320/360/390/430 px, tablet at 768 px and desktop at 1440 px, the PDF preview, drag-to-pan and reduced motion.
- `invoice-issue` passed 16/16 in both layouts. `document-detail` passed fully.
- In `invoice-register`, the 10 remaining failures are identical to a baseline without this change.
- Live verification is pending.

### Calendar built for the screen you are using — draft, 2026-12-04

Status: draft. Local implementation, not deployed and not verified on the public release.

EN: The calendar now gets most of the screen. One compact bar holds the Day, Week, Month and Agenda views, search, filters and the button to create an event. New task, refresh and advanced tools sit in the “more” menu. A single row below lets you move back and forward, tap the period label (for example “December 2026”) to jump to a date, and return to Today. Today is filled in blue and the date you selected is outlined. On a phone the week fits all seven days, with short day names and headers that stay in view while you scroll. The calendar remembers the view you prefer. Moving between weeks or months no longer shows a loading flash.

ES: El calendario ocupa ahora la mayor parte de la pantalla. Una barra compacta reúne las vistas Día, Semana, Mes y Agenda, la búsqueda, los filtros y el botón para crear un evento. Nueva tarea, actualizar y las herramientas avanzadas están en el menú «más». Una sola fila debajo permite avanzar y retroceder, tocar el periodo (por ejemplo «diciembre de 2026») para ir a una fecha y volver a Hoy. Hoy aparece en azul y la fecha seleccionada, rodeada. En el móvil la semana muestra los siete días, con nombres abreviados y cabeceras que permanecen visibles al desplazarse. El calendario recuerda la vista que prefieres. Al pasar de una semana o un mes a otro ya no aparece un parpadeo de carga.

Internal notes:
- **Empty selector cause:** a toolbar rule hid labels in containers ≤1200 px, and a calendar rule hid icons at ≤600 px.
- **View preference:** stored in browser storage per user (`hexora.react.calendarView.<userId>`). It is not synced to the account preferences API.
- **Period label:** opens the native date picker, which also lets users change month and year. There is no custom month/year popover.
- **Missing sections:** sections 5–9 of the brief were not provided, so the Day/Month/Agenda layouts, event details and the creation flow keep their existing designs.
- **No changes to:** backend, permissions, recurrence or task logic.

Verification:
- TypeScript and the production build passed.
- The new `calendar-responsive` suite passed 16/16. It covers 320/360/390/430/768/1440 px:
  - Visible view labels and no duplicated heading.
  - The one-row date bar and the locale label.
  - Seven fitting weekdays and sticky headers.
  - A single scroller with the grid filling the workspace.
  - Today/selected distinction, the menu contents, view persistence across reload and reduced motion.
- `calendar-features` passed 51/54. The 3 mobile failures wait for the mobile shell's “Quick preferences” button and are unrelated to this change.
- The related `compact-toolbars`, `workspace` calendar and `contextual-planning` failures are identical on a baseline without this change.
- Live verification is pending.

### Email made for every screen — draft, 2026-12-04

Status: draft. Local implementation, not deployed and not verified on the public release.

EN: Email is cleaner and faster to use, especially on phones. Your inbox shows one compact row per conversation, with the sender, subject, time and message count. Unread conversations stand out in bold with a blue marker. Writing a new email opens a full screen with Send always in reach at the top. Recipients appear as chips you can remove, and mistyped addresses are flagged straight away. Cc and Bcc are one tap away. Templates, signatures and attachments use compact controls, and the same file can't be attached twice by accident. Sending invoices to a customer follows a clear three-step progress bar: Customer, Documents, Review. Your selections are kept when you move back and forth. On a phone, account, signatures and templates are in the menu, and a floating button lets you start a new email from anywhere in the inbox.

ES: El correo es más claro y rápido de usar, sobre todo en el móvil. La bandeja muestra una fila compacta por conversación, con el remitente, el asunto, la hora y el número de mensajes. Las conversaciones sin leer destacan en negrita con una marca azul. Al redactar se abre una pantalla completa con Enviar siempre a mano arriba. Los destinatarios aparecen como etiquetas que puedes quitar, y las direcciones mal escritas se señalan al momento. Cc y Cco están a un toque. Las plantillas, firmas y adjuntos usan controles compactos, y no se puede adjuntar el mismo archivo dos veces por error. Enviar facturas a un cliente sigue una barra de progreso clara de tres pasos: Cliente, Documentos y Revisar. Tus selecciones se conservan al avanzar y retroceder. En el móvil, la cuenta, las firmas y las plantillas están en el menú, y un botón flotante permite redactar desde cualquier punto de la bandeja.

Internal notes:
- **New reusable components:** `components/recipient-input.tsx`, `components/attachment-list.tsx` and `components/compact-stepper.tsx`. The shared `DocumentList` gained per-row `disabled`.
- **Recipients:** still stored as the existing comma-separated string, so validation and sending are unchanged. A typed address only becomes a chip after the tap that blurred the field completes, so the layout does not move under the finger.
- **Important marker:** shown as an indicator only; no toggle endpoint was found.
- **Drafts:** stay in the existing workspace draft. There is no server draft API to reuse.
- **Switching modes:** Manual/Selectivo switching discards nothing. Selected invoices stay listed as attachments in both modes, so no confirmation is required.
- **Not done:**
  - Rich-text formatting controls (the composer has plain text plus the existing HTML field).
  - Restoring the inbox scroll position after composing.
- **No changes to:** email API, provider/SMTP, permissions or company isolation.

Verification:
- TypeScript and the production build passed.
- `emails` and `mail-functions` passed 27/32 plus the new responsive test at 320/360/390/430/768/1440 px on both projects. The test covers:
  - No duplicated heading and the Refresh/settings menu.
  - Compact rows and non-wrapping tabs.
  - The floating compose button, the composer header with send and attach, and the collapsed Cc/Cco.
  - Invalid-chip errors and duplicate-attachment refusal.
  - The selective stepper, full-width steps with no nested scroll, the selected count and kept selections when going back.
  - No horizontal overflow.
- The 5 remaining mobile failures wait for a desktop “Home” workspace tab that the mobile shell does not show. They fail identically on the baseline.
- Live verification is pending.


### Desktop business chooser layout restored — draft, 2026-12-04

EN: The local React business chooser matches the supplied Flutter desktop layout:
a centered content column with quick actions below businesses and news. Search,
favourites, profile controls, business creation and mobile navigation retain their
existing behavior. Not deployed.

ES: El selector de negocios local de React recupera el diseño de escritorio de
Flutter mostrado: una columna centrada con accesos rápidos debajo de negocios y
novedades. Se mantienen la búsqueda, favoritos, perfil, creación de negocios y
navegación móvil. Sin desplegar.

Validation: production build/typecheck and all 12 desktop/mobile welcome browser
fixtures passed. Responsive checks cover 320–1440px, English/Spanish, dark mode,
keyboard selection and reduced motion. Fixture APIs only; live verification pending.
