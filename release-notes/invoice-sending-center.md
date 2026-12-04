---
announcement_key: invoice-sending-center
status: draft
verification: latest_send_feedback_changes_not_runtime_verified
release_status: unreleased
category: feature
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

Internal verification scope: the new server recommendation flow and live delivery have not been verified. Publication remains pending.

Resend correction: an edited invoice can be sent when an old duplicate request left a misleading sent marker but no successful email was recorded after the edit. A successful send of the current revision is still protected from duplication. The backend correction is deployed and the invoice record and email history were checked; live sending remains unverified.

Corrección del reenvío: una factura editada puede enviarse cuando una solicitud duplicada anterior dejó una marca de enviado engañosa, pero no hay ningún correo enviado correctamente después de la edición. Un envío real de la versión actual sigue protegido contra duplicados. La corrección del backend está desplegada y se han contrastado el registro de la factura y el historial de correos; queda pendiente la comprobación de un envío real.

Pending manual-send improvement: an invoice sent outside Hexora can be marked as sent from the sending center after confirmation. This records the manual channel and removes the invoice from Pending without claiming that Hexora sent an email. The new control has not been deployed or verified in the running app.

Mejora pendiente del envío manual: una factura enviada fuera de Hexora puede marcarse como enviada desde el centro de envíos después de confirmarlo. Se registra el canal manual y la factura sale de Pendientes sin afirmar que Hexora haya enviado un correo. El nuevo control aún no se ha desplegado ni comprobado en la aplicación en ejecución.

Pending footer improvement: the invoice sending center shows the business email footer, lets staff create or edit it, and offers an attach control before reviewing and sending. The preview reflects that choice. HTML footers are included even when the chosen email message has only plain text. Runtime delivery and deployment remain unverified.

Mejora pendiente del pie de correo: el centro de envíos muestra el pie del negocio, permite crearlo o editarlo y ofrece un control para adjuntarlo antes de revisar y enviar. La vista previa refleja esa elección. Los pies HTML se incluyen aunque el mensaje elegido solo tenga texto plano. Quedan pendientes la verificación del envío real y el despliegue.

Additional pending fix: duplicate invoice email requests explicitly report that no new email was sent and preserve the original send timestamp. After an issued invoice is edited and saved as a new version, that revised version can be emailed again while duplicate protection remains active for each unchanged version. This prevents an earlier send record from blocking a corrected invoice or being presented as a fresh send. SMTP acceptance still does not confirm inbox delivery. Reviewed against a read-only production record; runtime verification and deployment remain pending.

Corrección adicional pendiente: las solicitudes duplicadas de envío de facturas indican expresamente que no se ha enviado otro correo y conservan la fecha del envío anterior. Después de editar una factura emitida y guardar una nueva versión, esa versión corregida puede enviarse otra vez, mientras la protección contra duplicados sigue activa para cada versión sin cambios. Así, un registro anterior no bloquea una factura corregida ni se presenta como un nuevo envío. La aceptación SMTP no confirma la entrega en la bandeja del destinatario. Revisado con un registro de producción en modo de solo lectura; quedan pendientes la verificación en ejecución y el despliegue.

Pending send-feedback fix: preparation is visible while the optional signature preview loads, with a bounded wait and protection against repeated clicks. Composer errors remain visible beside Send, attachment uploads explain their temporary restriction, and invoice-count refresh no longer delays acknowledgement of a successful email request. Multiple typed recipients are recognized. These latest changes have not been tested on the VM or deployed; live email delivery remains unverified.

Corrección pendiente del envío: la preparación se muestra mientras carga la vista previa opcional de la firma, con espera limitada y protección frente a clics repetidos. Los errores permanecen visibles junto a Enviar, la subida de adjuntos explica su bloqueo temporal y la actualización del recuento de facturas ya no retrasa la confirmación de una solicitud de correo aceptada. Se reconocen varios destinatarios escritos. Estos últimos cambios no se han probado en la máquina virtual ni desplegado; el envío real sigue sin verificarse.

### Title

Review and send invoices by customer

### Summary

Use the new invoice sending center to review pending invoices and email them to customers.

### Content

The sending center groups issued invoices by customer and shows every unsent invoice in Pending, including invoices without a linked customer. A compact table keeps customer, invoice count, total and sending status visible while leaving more room for the list. Search and issue-date filters share one toolbar. Customers can be selected for the current page or across all filtered pages, while blocked customers remain visible but unavailable. The final review uses an outbox-style customer list beside a single email preview, so large batches can be checked without scrolling through every complete message. When only one email is prepared, the review opens as a compact "Review email" dialog with just that preview and a "Send email" button. The preview starts with the subject and its sending status, followed by compact From, To and Template rows, the attached invoices and the message. Search and review filters only change what is visible, while customers can be excluded from the current batch independently. The preview shows the resolved message, configured business signature and original invoice PDFs, with live email and attachment totals. During sending, an anchored progress panel shows processed emails, invoices, percentage, successes, pending jobs and failures using the real response from each email request. Customer rows move through queued, preparing, sending, sent or error states, and the result remains visible when returning through in-app navigation. Hexora recommends a business message using the selected invoices' number and document language, even if a suitable category message was not marked as default. It uses the standard message only when no suitable template exists. Hexora also shows the configured business sender and warns immediately when it is unavailable. Needs attention focuses on failed sends, missing or invalid customer emails, and batches that must be divided. A send still in progress is not counted as delivered, and provider acceptance is not presented as confirmed delivery.

## Español

### Título

Revisa y envía facturas por cliente

### Resumen

Usa el nuevo centro de envíos para revisar facturas pendientes y enviarlas por correo a tus clientes.

### Contenido

El centro agrupa las facturas emitidas por cliente y muestra todas las no enviadas en Pendientes, incluso las facturas sin cliente vinculado. Una tabla compacta mantiene visibles el cliente, el número de facturas, el total y el estado, dejando más espacio para la lista. La búsqueda y el filtro por fecha comparten una sola barra. Puedes seleccionar clientes de la página actual o de todas las páginas filtradas; los clientes bloqueados siguen visibles, pero no se pueden seleccionar. La revisión final utiliza una lista de clientes tipo bandeja de salida junto a una única vista previa del correo, para comprobar lotes grandes sin recorrer cada mensaje completo. Cuando solo hay un correo preparado, la revisión se abre como un diálogo compacto «Revisar envío» con esa única vista previa y el botón «Enviar correo». La vista previa empieza por el asunto y su estado de envío, seguidos de filas compactas De, Para y Plantilla, las facturas adjuntas y el mensaje. La búsqueda y los filtros de revisión solo cambian lo visible, mientras puedes excluir clientes del lote actual de forma independiente. La vista previa muestra el mensaje resuelto, la firma configurada del negocio y los PDF originales de las facturas, con totales de correos y adjuntos actualizados al instante. Durante el envío, un panel anclado muestra correos procesados, facturas, porcentaje, éxitos, trabajos pendientes y errores usando la respuesta real de cada solicitud. Las filas avanzan por los estados en cola, preparando, enviando, enviado o error, y el resultado permanece visible al volver mediante la navegación interna. Hexora recomienda un mensaje del negocio según el número de facturas seleccionadas y el idioma de los documentos, incluso si un mensaje adecuado de esa categoría no se marcó como predeterminado. Solo utiliza el mensaje estándar cuando no hay una plantilla adecuada. Hexora también muestra el remitente configurado y avisa de inmediato si no está disponible. Requieren atención muestra fallos, correos ausentes o no válidos y lotes que deben dividirse. Un envío en curso no se cuenta como entregado, y la aceptación del proveedor no se presenta como entrega confirmada.


## React progress-panel migration — 2026-12-04

English: The web sending footer now follows Flutter’s compact selection, preparation, progress and completion states. It shows the current batch’s email and invoice totals, actual completed-request percentage, sent/error/unconfirmed counts and direct View history / Review errors actions. Results remain available across in-app tab navigation. Unconfirmed sends retain the existing duplicate-send lock and are never called successful. History hides the selection footer. Narrow screens wrap actions without horizontal overflow, and sending tabs reuse the shared compact styling.

Español: El pie de envíos web adopta los estados compactos de selección, preparación, progreso y resultado de Flutter. Muestra los correos y facturas del lote actual, el porcentaje real de solicitudes procesadas, los recuentos de enviados/errores/por comprobar y las acciones Ver historial / Revisar errores. El resultado permanece al navegar entre pestañas. Los envíos sin confirmar conservan el bloqueo contra duplicados y nunca se presentan como correctos. Historial oculta el pie de selección. En pantallas estrechas las acciones se adaptan sin desbordamiento horizontal y las pestañas reutilizan el estilo compacto compartido.

Verification: production build and 12 desktop/mobile browser fixture checks passed locally, covering successful, delayed, rejected and unconfirmed sends, PDF preview, sandboxed footer images and permissions. No real emails sent. Deployed on 2026-12-04 from commit `563cffec`; the isolated production build and 296 unit tests passed (one existing skip), and all 12 browser fixture checks also passed against the public deployment. The public invoiceSends route matches the release artifact. This scoped verification does not change the unverified Flutter/backend items above. Announcement remains draft.

React release: `/var/www/hexora-react-20261204T162235Z-LiWf84VS`. Rollback configuration: `/etc/nginx/hexora.before-hexora-react-20261204T162235Z-LiWf84VS.conf`.
