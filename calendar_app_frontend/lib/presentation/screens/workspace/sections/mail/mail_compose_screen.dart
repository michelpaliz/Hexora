import 'package:hexora/services/groups/domain/group_domain.dart';
import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:flutter/services.dart';
import 'package:flutter_quill/flutter_quill.dart' as quill;
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/models/mail/mail_message.dart';
import 'package:hexora/models/receipt/receipt.dart';
import 'package:hexora/models/presupuesto/presupuesto_kind.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';
import 'package:hexora/services/blob_storage/blob_server.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';
import 'package:hexora/services/presupuestos/presupuestos_api.dart';
import 'package:hexora/services/receipts/receipts_api.dart';
import 'package:hexora/services/mail/domain/mail_domain.dart';
import 'package:hexora/services/mail/models/mail_requests.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/state/group_dashboard_state.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/widgets/folder_section_card.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/sections/invoice_editor_pdf.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/delivery_status_badge.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/pdf_preview_launcher.dart'
    as pdf_launcher;
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/documents/presupuesto_document_workspace.dart';
import 'package:hexora/presentation/screens/workspace/sections/services_clients/sheets/add_client_sheet/add_client_sheet.dart';
import 'package:hexora/presentation/shared/widgets/client_search_select.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
import 'package:hexora/presentation/shared/widgets/hexora_section_tabs.dart';
import 'package:hexora/presentation/shared/widgets/feedback/snack_helper.dart';
import 'package:hexora/theme/colors/theme_colors.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:http/http.dart' as http;
import 'package:provider/provider.dart';

part 'compose/mail_compose_utils.dart';
part 'compose/mail_compose_view.dart';

// Widget components (split from mail_compose_widgets.dart for better maintainability)
part 'compose/widgets/email_chips_input.dart';
part 'compose/widgets/collapsed_panel.dart';
part 'compose/widgets/compose_bottom_bar.dart';
part 'compose/widgets/invoice_picker_sheet.dart';
part 'compose/widgets/inline_invoice_wizard.dart';
part 'compose/widgets/invoice_history_comparison.dart';
part 'compose/widgets/invoice_selection_preview.dart';

part 'compose/sections/recipients_card.dart';
part 'compose/sections/subject_card.dart';
part 'compose/sections/message_toolbar.dart';
part 'compose/sections/message_editor.dart';
part 'compose/sections/attachments_card.dart';
part 'compose/sections/invoice_options.dart';
part 'compose/widgets/template_picker.dart';
part 'compose/widgets/recipient_controls.dart';
part 'compose/widgets/recent_invoices_dialog.dart';
part 'compose/widgets/client_picker.dart';

Future<List<Receipt>> sendEmailAndRefreshReceipts({
  required Future<void> Function() sendEmail,
  required Iterable<String> receiptIds,
  required Future<Receipt> Function(String receiptId) loadReceipt,
}) async {
  await sendEmail();
  final refreshed = <Receipt>[];
  for (final id in receiptIds.map((value) => value.trim()).toSet()) {
    if (id.isEmpty) continue;
    try {
      refreshed.add(await loadReceipt(id));
    } catch (_) {
      // SMTP already succeeded. A follow-up refresh is best-effort and must not
      // turn the successful email into a failed send in the UI.
    }
  }
  return refreshed;
}

enum _ComposePreparationMode { clients, email, recent }

class MailComposeScreen extends StatefulWidget {
  const MailComposeScreen({
    super.key,
    this.embedded = false,
    this.groupId,
    this.clientsApi,
    this.invoicesApi,
    this.receiptsApi,
    this.presupuestosApi,
    this.replyToMessage,
    this.initialReplyBody,
    this.initialReplySubject,
    this.onSent,
    this.onReceiptsSent,
    this.onClose,
  });

  final bool embedded;
  final String? groupId;
  final ClientsApi? clientsApi;
  final InvoicesApi? invoicesApi;
  final ReceiptsApi? receiptsApi;
  final PresupuestosApi? presupuestosApi;
  final MailMessage? replyToMessage;
  final String? initialReplyBody;
  final String? initialReplySubject;
  final VoidCallback? onSent;
  final ValueChanged<List<Receipt>>? onReceiptsSent;
  final VoidCallback? onClose;

  @override
  State<MailComposeScreen> createState() => _MailComposeScreenState();
}

class _MailComposeScreenState extends State<MailComposeScreen> {
  late final _clientsApi = widget.clientsApi ?? ClientsApi();
  late final _invoicesApi = widget.invoicesApi ?? InvoicesApi();
  late final _receiptsApi = widget.receiptsApi ?? ReceiptsApi();
  late final _presupuestosApi = widget.presupuestosApi ?? PresupuestosApi();

  final _toCtrl = TextEditingController();
  final _ccCtrl = TextEditingController();
  final _bccCtrl = TextEditingController();
  final _subjectCtrl = TextEditingController();
  final _invoiceIdsCtrl = TextEditingController();
  final _bodyFocus = FocusNode();
  final _bodyScroll = ScrollController();
  late final quill.QuillController _quillController =
      quill.QuillController.basic();

  final List<String> _toList = [];
  final List<String> _ccList = [];
  final List<String> _bccList = [];

  // ── Template picker state ──────────────────────────────────────────────────
  List<Map<String, dynamic>> _composeTemplates = const [];
  bool _composeTemplatesLoading = false;
  String? _selectedComposeTemplateId;
  String? _selectedComposeTemplateName;

  bool _attachInvoicePdf = false;
  bool _includeInvoiceLinks = false;
  bool _applyDefaultFooter = true;
  bool _sending = false;
  String? _sendError;
  bool _confirmingSend = false;
  bool _uploadingAttachment = false;
  bool _showCc = false;
  bool _showBcc = false;
  bool _invoiceExpanded = false;
  bool _openingInvoicePicker = false;
  bool _loadingRecipientClients = false;
  bool _useClientMode =
      false; // true = pick from client list, false = type email directly
  bool _manualRecipientHintDismissed = false;
  bool _loadingRecentInvoices = false;
  _ComposePreparationMode _preparationMode = _ComposePreparationMode.clients;
  List<Invoice> _recentIssuedInvoices = const [];
  List<GroupClient> _recentInvoiceClients = const [];
  String? _recentInvoicesError;
  bool _inlineInvoiceLoading = false;
  String? _inlineInvoiceError;
  String? _inlineClientId;
  String? _recipientClientId;
  String? _recipientClientError;
  String? _autoRecipientEmail;

  final List<MailOutgoingAttachment> _attachments = [];
  List<GroupClient> _pickerClients = const [];
  final Map<String, List<Invoice>> _pickerInvoicesByClient = {};
  final Map<String, List<Receipt>> _pickerReceiptsByClient = {};
  Map<String, ClientUnsentDocumentCounts> _clientUnsentDocumentCounts =
      const {};
  bool _clientUnsentDocumentCountsLoading = false;
  String? _clientUnsentDocumentCountsError;
  List<Invoice>? _mailIssuedInvoices;
  List<Receipt>? _mailIssuedReceipts;
  final Map<String, List<Map<String, dynamic>>> _pickerPresupuestosByClient =
      {};
  final Set<String> _wordPresupuestoIds = <String>{};
  final Map<String, MailOutgoingAttachment> _wordPresupuestoAttachments = {};
  final Set<String> _selectedPresupuestoIds = <String>{};
  final Set<String> _selectedReceiptIds = <String>{};

  void update(VoidCallback fn) {
    if (!mounted) return;
    setState(fn);
  }

  void _setRecipientSelectionMode(
    bool selective, {
    bool loadClientWorkflow = true,
  }) {
    if (_sending || _useClientMode == selective) return;
    setState(() => _useClientMode = selective);
    if (selective && loadClientWorkflow) {
      unawaited(_prepareInlineInvoiceFlow());
    }
  }

  void _refreshCanSendState() {
    if (!mounted) return;
    setState(() {});
  }

  @override
  void initState() {
    super.initState();
    final reply = widget.replyToMessage;
    if (reply != null) {
      final isSent = (reply.folder ?? '').toLowerCase().contains('sent');
      final rawRecipient = (isSent
              ? reply.to.firstOrNull?.address
              : (reply.replyTo?.address ?? reply.from?.address))
          ?.trim();
      final recipient = rawRecipient == null
          ? null
          : RegExp(
              r'[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}',
              caseSensitive: false,
            ).firstMatch(rawRecipient)?.group(0);
      if (recipient != null && recipient.isNotEmpty) _toList.add(recipient);
      final subject = reply.subject.trim();
      _subjectCtrl.text = subject.isEmpty
          ? 'Re:'
          : RegExp(r'^re\s*:', caseSensitive: false).hasMatch(subject)
              ? subject
              : 'Re: $subject';
      if (widget.initialReplySubject?.trim().isNotEmpty == true) {
        _subjectCtrl.text = widget.initialReplySubject!.trim();
      }
      final body = widget.initialReplyBody;
      if (body != null && body.isNotEmpty) {
        _quillController.replaceText(
          0,
          0,
          body,
          TextSelection.collapsed(offset: body.length),
        );
      }
    }
    _toCtrl.addListener(_refreshCanSendState);
    _subjectCtrl.addListener(_refreshCanSendState);
    _quillController.addListener(_refreshCanSendState);
    debugPrint('[MailCompose] opened (embedded=${widget.embedded})');
    if (widget.embedded) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        _prepareInlineInvoiceFlow();
      });
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _loadRecipientClientsIfNeeded();
    });
  }

  @override
  void dispose() {
    _toCtrl.removeListener(_refreshCanSendState);
    _subjectCtrl.removeListener(_refreshCanSendState);
    _quillController.removeListener(_refreshCanSendState);
    _toCtrl.dispose();
    _ccCtrl.dispose();
    _bccCtrl.dispose();
    _subjectCtrl.dispose();
    _invoiceIdsCtrl.dispose();
    _bodyFocus.dispose();
    _bodyScroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _MailComposeView(state: this);
  }

  Future<void> _addAttachment() async {
    final l = AppLocalizations.of(context)!;
    final storageKeyCtrl = TextEditingController();
    final filenameCtrl = TextEditingController();
    final contentTypeCtrl = TextEditingController();
    final sizeCtrl = TextEditingController();

    final result = await showHexoraDialog<MailOutgoingAttachment>(
      context: context,
      builder: (context) {
        return AlertDialog(
          title: Text(l.mailComposeAddAttachment),
          content: SingleChildScrollView(
            child: Column(
              children: [
                TextField(
                  controller: storageKeyCtrl,
                  decoration: InputDecoration(
                    labelText: l.mailComposeStorageKeyLabel,
                    hintText: l.mailComposeStorageKeyHint,
                  ),
                ),
                TextField(
                  controller: filenameCtrl,
                  decoration: InputDecoration(
                    labelText: l.mailComposeFilenameLabel,
                    hintText: l.mailComposeFilenameHint,
                  ),
                ),
                TextField(
                  controller: contentTypeCtrl,
                  decoration: InputDecoration(
                    labelText: l.mailComposeContentTypeLabel,
                    hintText: l.mailComposeContentTypeHint,
                  ),
                ),
                TextField(
                  controller: sizeCtrl,
                  keyboardType: TextInputType.number,
                  decoration: InputDecoration(
                    labelText: l.mailComposeSizeLabel,
                    hintText: l.mailComposeSizeHint,
                  ),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: Text(l.mailComposeCancel),
            ),
            FilledButton(
              onPressed: () {
                final key = storageKeyCtrl.text.trim();
                if (key.isEmpty) {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text(l.mailComposeStorageKeyRequired)),
                  );
                  return;
                }
                final size = int.tryParse(sizeCtrl.text.trim());
                Navigator.of(context).pop(
                  MailOutgoingAttachment(
                    storageKey: key,
                    filename: filenameCtrl.text.trim().isEmpty
                        ? null
                        : filenameCtrl.text.trim(),
                    contentType: contentTypeCtrl.text.trim().isEmpty
                        ? null
                        : contentTypeCtrl.text.trim(),
                    size: size,
                  ),
                );
              },
              child: Text(l.mailComposeAddAttachment),
            ),
          ],
        );
      },
    );

    if (result != null) {
      setState(() {
        _attachments.add(result);
      });
    }
  }

  Future<void> _pickAndUploadAttachment() async {
    final l = AppLocalizations.of(context)!;
    final authHeaders = await AuthenticatedHttpClient.authorizedHeaders(
      includeJsonContentType: false,
    );
    final auth = authHeaders['Authorization'] ?? '';
    final token = auth.startsWith('Bearer ')
        ? auth.substring('Bearer '.length).trim()
        : '';
    if (!mounted) return;
    if (token.isEmpty) {
      _showError(l.notAuthenticatedOrUserMissing);
      return;
    }

    final result = await FilePicker.platform.pickFiles(
      allowMultiple: false,
      withData: kIsWeb,
    );
    if (!mounted) return;
    final file = result?.files.single;
    if (file == null) return;

    if (!kIsWeb && (file.path == null || file.path!.isEmpty)) {
      _showError(l.mailComposeFileReadError);
      return;
    }
    if (kIsWeb && file.bytes == null) {
      _showError(l.mailComposeFileReadError);
      return;
    }

    setState(() => _uploadingAttachment = true);
    try {
      final mimeType = _inferMimeType(file);
      final uploadResult = await uploadImageToAzure(
        scope: 'users',
        accessToken: token,
        file: kIsWeb ? null : File(file.path!),
        bytes: kIsWeb ? file.bytes : null,
        mimeType: mimeType,
      );

      setState(() {
        _attachments.add(
          MailOutgoingAttachment(
            storageKey: uploadResult.blobName,
            filename: file.name,
            contentType: mimeType,
            size: file.size,
          ),
        );
      });
    } catch (e) {
      _showError(l.mailComposeUploadFailed(e.toString()));
    } finally {
      if (mounted) setState(() => _uploadingAttachment = false);
    }
  }

  Future<void> _send() async {
    if (_sending || _confirmingSend || _uploadingAttachment) return;
    setState(() => _sendError = null);
    final l = AppLocalizations.of(context)!;
    _flushRecipientInputs();
    _applySelectedClientEmailIfNeeded();
    final to = _toList;
    if (to.isEmpty) {
      _showError(l.mailComposeToRequired);
      return;
    }

    final cc = _ccList;
    final bcc = _bccList;
    final subject = _subjectCtrl.text.trim();
    final body = _quillController.document.toPlainText().trim();
    if (subject.isEmpty) {
      _showError(l.mailComposeSubjectRequired);
      return;
    }
    if (body.isEmpty) {
      _showError(l.mailComposeBodyRequired);
      return;
    }

    final invoiceIds = _splitValues(_normalizeInvoiceIds(_invoiceIdsCtrl.text))
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toSet()
        .toList(growable: false);
    final selectedPresupuestoIds = _selectedPresupuestoIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toSet()
        .toList(growable: false);
    final wordPresupuestoIds = selectedPresupuestoIds
        .where(_wordPresupuestoIds.contains)
        .toList(growable: false);
    final presupuestoIds = selectedPresupuestoIds
        .where((id) => !_wordPresupuestoIds.contains(id))
        .toList(growable: false);
    final receiptIds = _selectedReceiptIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toSet()
        .toList(growable: false);
    final hasDocumentIds = invoiceIds.isNotEmpty ||
        selectedPresupuestoIds.isNotEmpty ||
        receiptIds.isNotEmpty;
    final selectedTemplateCategory = _activeTemplateCategory;
    final selectedDocumentCounts = _selectedTemplateDocumentCounts;
    if (selectedTemplateCategory != null &&
        selectedTemplateCategory.isNotEmpty) {
      if (selectedDocumentCounts.length > 1) {
        _showError(_isSpanishLocale
            ? 'La plantilla seleccionada solo puede usarse con un tipo de documento.'
            : 'The selected template can only be used with one document type.');
        return;
      }
      final documentCategory = _selectedDocumentTemplateCategory;
      if (documentCategory != null &&
          selectedTemplateCategory != documentCategory) {
        _showError(_isSpanishLocale
            ? 'La plantilla seleccionada no corresponde al tipo o cantidad de documentos.'
            : 'The selected template does not match the document type or quantity.');
        return;
      }
    }
    if (_useClientMode && !hasDocumentIds && _attachments.isEmpty) {
      final isSpanish = l.localeName.toLowerCase().startsWith('es');
      setState(() => _confirmingSend = true);
      bool? confirmed;
      try {
        confirmed = await showHexoraDialog<bool>(
          context: context,
          builder: (dialogContext) => AlertDialog(
            icon: const Icon(Icons.warning_amber_rounded),
            title: Text(isSpanish
                ? 'No hay documentos adjuntos'
                : 'No documents attached'),
            content: Text(isSpanish
                ? 'No has adjuntado ningún documento. ¿Quieres enviar el correo solo con el texto?'
                : 'You haven’t attached any documents. Do you want to send the email with text only?'),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(false),
                child: Text(isSpanish ? 'Volver' : 'Go back'),
              ),
              FilledButton(
                onPressed: () => Navigator.of(dialogContext).pop(true),
                child: Text(isSpanish
                    ? 'Enviar sin adjuntos'
                    : 'Send without attachments'),
              ),
            ],
          ),
        );
      } finally {
        if (mounted) setState(() => _confirmingSend = false);
      }
      if (!mounted || confirmed != true) return;
    }
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _showError(l.notAuthenticatedOrUserMissing);
      return;
    }

    setState(() => _sending = true);
    try {
      final mailDomain = context.read<MailDomain>();
      final wordPresupuestoAttachments =
          await _prepareWordPresupuestoAttachments(wordPresupuestoIds);
      debugPrint('[MailCompose] send requested '
          'to=${to.join(',')} '
          'cc=${_ccList.join(',')} '
          'bcc=${_bccList.join(',')} '
          'invoiceIds=${invoiceIds.join(',')} '
          'presupuestoIds=${presupuestoIds.join(',')} '
          'wordPresupuestoIds=${wordPresupuestoIds.join(',')} '
          'receiptIds=${receiptIds.join(',')} '
          'receiptPdfAttachments=0 (frontend fallback disabled) '
          'attachInvoicePdf=$_attachInvoicePdf '
          'attachPresupuestoPdf=${presupuestoIds.isNotEmpty ? true : null} '
          'attachReceiptPdf=${receiptIds.isNotEmpty ? true : null} '
          'includeLinks=$_includeInvoiceLinks '
          'applyDefaultFooter=$_applyDefaultFooter');
      final request = MailSendRequest(
        locale: _isSpanishLocale ? 'es' : 'en',
        groupId: groupId,
        replyToMessageId: widget.replyToMessage?.id,
        to: to,
        cc: cc,
        bcc: bcc,
        subject: subject,
        textBody: body,
        htmlBody: _quillToHtml(_quillController.document),
        attachments: <MailOutgoingAttachment>[
          ..._attachments,
          ...wordPresupuestoAttachments,
        ],
        invoiceIds: invoiceIds,
        presupuestoIds: presupuestoIds,
        receiptIds: receiptIds,
        // Word-style presupuestos are uploaded above as exact PDF attachments;
        // only legacy presupuesto IDs reach the backend PDF renderer.
        attachInvoicePdf: invoiceIds.isNotEmpty ? true : null,
        attachPresupuestoPdf: presupuestoIds.isNotEmpty ? true : null,
        attachReceiptPdf: receiptIds.isNotEmpty ? true : null,
        includeInvoiceLinks: invoiceIds.isNotEmpty || presupuestoIds.isNotEmpty
            ? _includeInvoiceLinks
            : null,
        applyDefaultFooter: true,
        templateId: _selectedComposeTemplateId,
      );
      final refreshedReceipts = await sendEmailAndRefreshReceipts(
        sendEmail: () async {
          await mailDomain.sendMessage(request);
        },
        receiptIds: receiptIds,
        loadReceipt: _receiptsApi.getById,
      );
      // Refreshing the picker must not delay acknowledgement of a sent email.
      unawaited(_loadClientUnsentDocumentCounts(groupId, force: true));
      if (!mounted) return;
      if (refreshedReceipts.isNotEmpty) {
        setState(() {
          for (final refreshed in refreshedReceipts) {
            for (final receipts in _pickerReceiptsByClient.values) {
              final index =
                  receipts.indexWhere((item) => item.id == refreshed.id);
              if (index >= 0) receipts[index] = refreshed;
            }
          }
        });
        widget.onReceiptsSent?.call(refreshedReceipts);
      }
      if (selectedPresupuestoIds.isNotEmpty) {
        _pickerPresupuestosByClient.clear();
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            widget.replyToMessage == null
                ? l.mailComposeSentToast
                : (_isSpanishLocale ? 'Respuesta enviada.' : 'Reply sent.'),
          ),
        ),
      );
      _resetForm();
      if (widget.embedded) {
        widget.onSent?.call();
      } else {
        Navigator.of(context).maybePop();
      }
    } catch (e) {
      _showError(l.mailComposeSendFailed(e.toString()));
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<List<MailOutgoingAttachment>> _prepareWordPresupuestoAttachments(
    List<String> ids,
  ) async {
    if (ids.isEmpty) return const [];
    final authHeaders = await AuthenticatedHttpClient.authorizedHeaders(
      includeJsonContentType: false,
    );
    final auth = authHeaders['Authorization'] ?? '';
    final token = auth.startsWith('Bearer ')
        ? auth.substring('Bearer '.length).trim()
        : '';
    if (token.isEmpty) {
      throw Exception('No se pudo autenticar la descarga del presupuesto.');
    }

    final attachments = <MailOutgoingAttachment>[];
    for (final id in ids) {
      final cached = _wordPresupuestoAttachments[id];
      if (cached != null) {
        attachments.add(cached);
        continue;
      }
      final response = await _presupuestosApi.downloadTemplatePdf(id);
      final bytes = InvoiceEditorPdf.validatePdf(response);
      final fileName = _wordPresupuestoFileName(id);
      final upload = await uploadImageToAzure(
        scope: 'users',
        accessToken: token,
        bytes: bytes,
        mimeType: 'application/pdf',
      );
      final attachment = MailOutgoingAttachment(
        storageKey: upload.blobName,
        filename: fileName,
        contentType: 'application/pdf',
        size: bytes.length,
        presupuestoId: id,
      );
      _wordPresupuestoAttachments[id] = attachment;
      attachments.add(attachment);
    }
    return attachments;
  }

  String _wordPresupuestoFileName(String id) {
    Map<String, dynamic>? document;
    for (final items in _pickerPresupuestosByClient.values) {
      for (final item in items) {
        if (_mailPresupuestoId(item) == id && _isWordPresupuesto(item)) {
          document = item;
          break;
        }
      }
      if (document != null) break;
    }
    final number =
        (document?['presupuestoNumber'] ?? document?['budgetNumber'] ?? id)
            .toString()
            .trim()
            .replaceAll(RegExp(r'[^a-zA-Z0-9_-]+'), '-');
    return '${_isSpanishLocale ? 'presupuesto' : 'budget'}-${number.isEmpty ? id : number}.pdf';
  }

  String? _currentGroupId() {
    if (widget.groupId?.trim().isNotEmpty == true) {
      return widget.groupId!.trim();
    }
    try {
      return context.read<GroupDashboardState>().group.id;
    } catch (_) {
      return context.read<GroupDomain?>()?.currentGroup?.id;
    }
  }

  http.Client? _mailHttpClient() {
    try {
      return context.read<http.Client>();
    } catch (_) {
      return null;
    }
  }

  void _resetForm() {
    _toCtrl.clear();
    _ccCtrl.clear();
    _bccCtrl.clear();
    _subjectCtrl.clear();
    _quillController.replaceText(
      0,
      _quillController.document.length,
      '',
      const TextSelection.collapsed(offset: 0),
    );
    _invoiceIdsCtrl.clear();
    setState(() {
      _attachInvoicePdf = false;
      _includeInvoiceLinks = false;
      _applyDefaultFooter = true;
      _sending = false;
      _sendError = null;
      _showCc = false;
      _showBcc = false;
      _invoiceExpanded = false;
      _useClientMode = false;
      _manualRecipientHintDismissed = false;
      _preparationMode = _ComposePreparationMode.clients;
      _recentIssuedInvoices = const [];
      _recentInvoiceClients = const [];
      _recentInvoicesError = null;
      _recipientClientId = null;
      _inlineClientId = null;
      _autoRecipientEmail = null;
      _toList.clear();
      _ccList.clear();
      _bccList.clear();
      _attachments.clear();
      _wordPresupuestoAttachments.clear();
      _selectedPresupuestoIds.clear();
      _selectedReceiptIds.clear();
      _selectedComposeTemplateId = null;
      _selectedComposeTemplateName = null;
    });
  }

  void _showError(String message) {
    if (!mounted) return;
    setState(() => _sendError = message);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }

  bool _isManualPdfAttachment(MailOutgoingAttachment attachment) {
    final contentType = (attachment.contentType ?? '').toLowerCase().trim();
    if (contentType.contains('pdf')) return true;
    final filename = (attachment.filename ?? '').toLowerCase().trim();
    return filename.endsWith('.pdf');
  }

  List<MailOutgoingAttachment> get _manualPdfAttachments =>
      _attachments.where(_isManualPdfAttachment).toList(growable: false);

  int get _manualPdfAttachmentCount => _manualPdfAttachments.length;

  Set<String> get _composerInvoiceIds => _splitValues(
        _normalizeInvoiceIds(_invoiceIdsCtrl.text),
      ).where((id) => id.trim().isNotEmpty).toSet();

  Set<String> get _attachedInvoiceIds =>
      _attachInvoicePdf ? _composerInvoiceIds : <String>{};

  List<String> get _generatedDocumentDisplayNames {
    final names = <String>[];
    if (_attachInvoicePdf) {
      final invoicesById = <String, Invoice>{
        for (final invoices in _pickerInvoicesByClient.values)
          for (final invoice in invoices) invoice.id: invoice,
      };
      for (final id in _composerInvoiceIds) {
        final invoice = invoicesById[id];
        final number = invoice?.invoiceNumber.trim() ?? '';
        names.add(
          '${_isSpanishLocale ? 'Factura' : 'Invoice'} ${number.isEmpty ? id : number}.pdf',
        );
      }

      for (final id in _selectedReceiptIds) {
        final receipt = _pickerReceiptsByClient.values
            .expand((items) => items)
            .cast<Receipt?>()
            .firstWhere((item) => item?.id == id, orElse: () => null);
        final number = receipt?.receiptNumber?.trim() ?? '';
        names.add(
          '${_isSpanishLocale ? 'Recibo' : 'Receipt'} ${number.isEmpty ? id : number}.pdf',
        );
      }

      for (final id in _selectedPresupuestoIds) {
        names.add(_presupuestoDisplayFileName(id));
      }
    }
    return names;
  }

  String _presupuestoDisplayFileName(String id) {
    Map<String, dynamic>? presupuesto;
    for (final items in _pickerPresupuestosByClient.values) {
      for (final item in items) {
        if (_mailPresupuestoId(item) == id) {
          presupuesto = item;
          break;
        }
      }
      if (presupuesto != null) break;
    }

    final number = (presupuesto?['presupuestoNumber'] ??
            presupuesto?['budgetNumber'] ??
            '')
        .toString()
        .trim();
    if (number.isNotEmpty) {
      return '${_isSpanishLocale ? 'Presupuesto' : 'Estimate'} $number.pdf';
    }
    if (presupuesto != null && _isWordPresupuesto(presupuesto)) {
      final title = presupuestoDocumentTitle(presupuesto).trim();
      if (title.isNotEmpty) return '$title.pdf';
    }
    return '${_isSpanishLocale ? 'Presupuesto' : 'Estimate'} $id.pdf';
  }

  String _manualPdfAttachmentName(MailOutgoingAttachment attachment) {
    final filename = (attachment.filename ?? '').trim();
    if (filename.isNotEmpty) return filename;
    final storageKey = (attachment.storageKey ?? '').trim();
    return storageKey.isNotEmpty ? storageKey : 'PDF';
  }

  String _manualPdfAttachmentNamesSummary({int maxNames = 2}) {
    final names = _manualPdfAttachments
        .map(_manualPdfAttachmentName)
        .where((name) => name.trim().isNotEmpty)
        .toList(growable: false);
    if (names.isEmpty) return '';
    final visible = names.take(maxNames).join(', ');
    final hidden = names.length - maxNames;
    return hidden > 0 ? '$visible +$hidden' : visible;
  }

  bool get _isSpanishLocale => Localizations.localeOf(context)
      .languageCode
      .toLowerCase()
      .startsWith('es');

  Map<String, int> get _selectedTemplateDocumentCounts {
    final counts = <String, int>{};
    final invoiceCount = _composerInvoiceIds.length;
    final receiptCount = _selectedReceiptIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toSet()
        .length;
    final presupuestoCount = _selectedPresupuestoIds
        .map((id) => id.trim())
        .where((id) => id.isNotEmpty)
        .toSet()
        .length;
    if (invoiceCount > 0) counts['invoice'] = invoiceCount;
    if (receiptCount > 0) counts['receipt'] = receiptCount;
    if (presupuestoCount > 0) counts['presupuesto'] = presupuestoCount;
    return counts;
  }

  String? get _selectedDocumentTemplateCategory {
    final counts = _selectedTemplateDocumentCounts;
    if (counts.length != 1) return null;
    final entry = counts.entries.single;
    return '${entry.key}_${entry.value == 1 ? 'single' : 'multiple'}';
  }

  String? get _activeTemplateCategory {
    final selectedId = _selectedComposeTemplateId;
    if (selectedId == null || selectedId.isEmpty) return null;
    for (final template in _composeTemplates) {
      final id = (template['id'] ?? template['_id'])?.toString().trim();
      if (id == selectedId) return template['category']?.toString().trim();
    }
    return null;
  }

  // ── Template loading & application ────────────────────────────────────────

  Future<bool> _loadComposeTemplates() async {
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _showError(l.notAuthenticatedOrUserMissing);
      return false;
    }
    setState(() {
      _composeTemplatesLoading = true;
    });
    try {
      final base = ApiConstants.baseUrl.endsWith('/api')
          ? ApiConstants.baseUrl
          : '${ApiConstants.baseUrl}/api';
      final uri = Uri.parse('$base/mail/templates')
          .replace(queryParameters: {'groupId': groupId});
      final r = await AuthenticatedHttpClient.get(
        uri,
        client: _mailHttpClient(),
      );
      if (!mounted) return false;
      if (r.statusCode < 200 || r.statusCode >= 300) {
        throw Exception(
          r.body.trim().isNotEmpty ? r.body.trim() : r.reasonPhrase,
        );
      }

      final decoded = jsonDecode(r.body);
      final dynamic raw = decoded is List
          ? decoded
          : decoded is Map
              ? decoded['items'] ??
                  decoded['data'] ??
                  decoded['templates'] ??
                  const <dynamic>[]
              : null;
      if (raw is! List) {
        throw const FormatException('Unexpected templates response');
      }

      final templates = raw
          .whereType<Map>()
          .map((item) => item.cast<String, dynamic>())
          .toList(growable: false);
      setState(() {
        _composeTemplates = templates;
      });
      return true;
    } catch (e) {
      if (!mounted) return false;
      final detail = e.toString().replaceFirst('Exception: ', '').trim();
      final message = _isSpanishLocale
          ? 'No se pudieron cargar las plantillas${detail.isEmpty ? '.' : ': $detail'}'
          : 'Could not load templates${detail.isEmpty ? '.' : ': $detail'}';
      setState(() {
        _composeTemplates = const [];
      });
      _showError(message);
      return false;
    } finally {
      if (mounted) setState(() => _composeTemplatesLoading = false);
    }
  }

  void _applyComposeTemplate(Map<String, dynamic> template) {
    final id = (template['id'] ?? template['_id'])?.toString().trim() ?? '';
    final name = (template['name'] ?? '').toString().trim();
    final subject = (template['subject'] ?? '').toString().trim();
    final text = (template['text'] ?? '').toString().trim();
    if (subject.isNotEmpty) _subjectCtrl.text = subject;
    // Replace existing content. Use document.length - 1 to preserve the
    // mandatory trailing newline that Quill always keeps at the end.
    final docLen = _quillController.document.length;
    final replaceLen = docLen > 1 ? docLen - 1 : 0;
    _quillController.replaceText(
      0,
      replaceLen,
      text,
      TextSelection.collapsed(offset: text.length),
    );
    setState(() {
      _selectedComposeTemplateId = id.isNotEmpty ? id : null;
      _selectedComposeTemplateName = name.isNotEmpty ? name : null;
    });
  }

  Future<void> _showTemplatePicker() async {
    if (_composeTemplatesLoading) return;
    if (_composeTemplates.isEmpty) {
      final loaded = await _loadComposeTemplates();
      if (!mounted) return;
      if (!loaded) return;
    }
    if (_composeTemplates.isEmpty) {
      _showError(_isSpanishLocale
          ? 'No hay plantillas disponibles. Crea una en la sección Templates.'
          : 'No templates are available. Create one in the Templates section.');
      return;
    }
    final documentCounts = _selectedTemplateDocumentCounts;
    if (documentCounts.length > 1) {
      _showError(_isSpanishLocale
          ? 'Selecciona documentos del mismo tipo antes de aplicar una plantilla.'
          : 'Select documents of the same type before applying a template.');
      return;
    }
    final category = _selectedDocumentTemplateCategory;
    if (category != null &&
        !_composeTemplates.any((template) =>
            template['category']?.toString().trim() == category)) {
      _showError(_isSpanishLocale
          ? 'No hay una plantilla disponible para esta categoría.'
          : 'No template is available for this category.');
      return;
    }
    final hasSelected = _selectedComposeTemplateId != null;
    await showHexoraDialog<void>(
      context: context,
      builder: (dialogCtx) => Dialog(
        insetPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 32),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        clipBehavior: Clip.antiAlias,
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560, maxHeight: 680),
          child: _ComposeTemplatePicker(
            templates: _composeTemplates,
            category: category,
            selectedId: _selectedComposeTemplateId,
            onSelect: (template) {
              Navigator.pop(dialogCtx);
              _applyComposeTemplate(template);
            },
            onClear: hasSelected
                ? () {
                    Navigator.pop(dialogCtx);
                    setState(() {
                      _selectedComposeTemplateId = null;
                      _selectedComposeTemplateName = null;
                    });
                  }
                : null,
          ),
        ),
      ),
    );
  }

  List<String> _splitValues(String raw) {
    return raw
        .split(RegExp(r'[;,\n]'))
        .map((e) => e.trim())
        .where((e) => e.isNotEmpty)
        .toList();
  }

  void _flushRecipientInputs() {
    _consumeAddresses(_toCtrl, _toList);
    _consumeAddresses(_ccCtrl, _ccList);
    _consumeAddresses(_bccCtrl, _bccList);
  }

  void _consumeAddresses(TextEditingController controller, List<String> list) {
    final text = controller.text.trim();
    if (text.isEmpty) return;
    final parts = text.split(RegExp(r'[;,\s]'));
    final added = <String>[];
    for (final raw in parts) {
      final value = raw.trim();
      if (value.isEmpty) continue;
      if (_isValidEmail(value) && !list.contains(value)) {
        added.add(value);
      }
    }
    if (added.isNotEmpty) {
      list.addAll(added);
      controller.clear();
    }
  }

  bool _isValidEmail(String value) {
    return RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(value);
  }

  String _clientPrimaryEmail(GroupClient client) {
    final billingEmail = (client.billing?.email ?? '').trim();
    if (_isValidEmail(billingEmail)) return billingEmail;
    final email = (client.email ?? '').trim();
    return _isValidEmail(email) ? email : '';
  }

  String _clientEmailIssue(GroupClient client) {
    if (_clientPrimaryEmail(client).isNotEmpty) return '';
    final hasSavedValue = [client.billing?.email, client.email]
        .any((value) => (value ?? '').trim().isNotEmpty);
    return hasSavedValue ? 'invalid' : 'missing';
  }

  GroupClient? _selectedRecipientClient() {
    final id = (_recipientClientId ?? '').trim();
    if (id.isEmpty) return null;
    for (final client in _pickerClients) {
      if (client.id == id) return client;
    }
    return null;
  }

  void _enterRecipientManually() {
    setState(() => _useClientMode = false);
  }

  bool get _canEditClients {
    try {
      return (context.read<GroupDashboardState>().role?.rank ?? 0) >= 1;
    } catch (_) {
      return false;
    }
  }

  Future<void> _editSelectedRecipientClient() async {
    if (!_canEditClients) return;
    final client = _selectedRecipientClient();
    final groupId = _currentGroupId();
    if (client == null || groupId == null || groupId.isEmpty) return;
    final updated = await showClientEditor(
      context: context,
      groupId: groupId,
      api: _clientsApi,
      client: client,
      existingClients: _pickerClients,
    );
    if (!mounted || updated == null) return;
    _applyRecipientClient(updated.id, updated, replaceClient: true);
  }

  DateTime _invoiceDisplayDate(Invoice invoice) {
    return (invoice.issueDate ??
            invoice.issuedAtResolved ??
            invoice.registeredAt ??
            DateTime.fromMillisecondsSinceEpoch(0))
        .toLocal();
  }

  bool _isToday(DateTime value) {
    final local = value.toLocal();
    final now = DateTime.now();
    return local.year == now.year &&
        local.month == now.month &&
        local.day == now.day;
  }

  String _formatInvoiceDate(DateTime value) {
    final local = value.toLocal();
    return '${local.day.toString().padLeft(2, '0')}/'
        '${local.month.toString().padLeft(2, '0')}/'
        '${local.year.toString().padLeft(4, '0')}';
  }

  String _formatInvoiceTotal(Invoice invoice) {
    final formatted = (invoice.totalFormatted ?? '').trim();
    if (formatted.isNotEmpty) return formatted;
    final total = invoice.total;
    if (total == null) return '-';
    final amount = total.toStringAsFixed(2);
    final currency = (invoice.currency ?? 'EUR').trim();
    return currency.isEmpty ? amount : '$amount $currency';
  }

  Future<void> _loadRecipientClientsIfNeeded() async {
    if (_loadingRecipientClients || _pickerClients.isNotEmpty) return;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      setState(() => _recipientClientError = _isSpanishLocale
          ? 'Selecciona un grupo para buscar clientes.'
          : 'Select a group to search for clients.');
      return;
    }
    setState(() {
      _loadingRecipientClients = true;
      _recipientClientError = null;
    });
    try {
      final clients = await _ensurePickerClientsLoaded(groupId);
      if (!mounted) return;
      setState(() {
        final selectedId = (_recipientClientId ?? '').trim();
        final selectionStillExists = selectedId.isNotEmpty &&
            clients.any((client) =>
                client.id == selectedId &&
                _clientPrimaryEmail(client).isNotEmpty);
        if (!selectionStillExists) _recipientClientId = null;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _recipientClientError = _isSpanishLocale
          ? 'No se pudieron cargar los clientes.'
          : 'Could not load clients.');
    } finally {
      if (mounted) {
        setState(() => _loadingRecipientClients = false);
      }
    }
  }

  List<GroupClient> _recipientClientsWithEmail() {
    return _pickerClients;
  }

  String? _selectedRecipientClientEmail() {
    final id = (_recipientClientId ?? '').trim();
    if (id.isEmpty) return null;
    for (final c in _pickerClients) {
      if (c.id != id) continue;
      final email = _clientPrimaryEmail(c);
      return email.isEmpty ? null : email;
    }
    return null;
  }

  bool _hasRecipientCandidate() {
    if (_toList.isNotEmpty) return true;
    final pending = _toCtrl.text.trim();
    final addresses = pending
        .split(RegExp(r'[;,\s]+'))
        .where((value) => value.isNotEmpty)
        .toList();
    if (addresses.isNotEmpty && addresses.every(_isValidEmail)) return true;
    return _useClientMode && _selectedRecipientClientEmail() != null;
  }

  void _applySelectedClientEmailIfNeeded() {
    if (!_useClientMode) return;
    if (_toList.isNotEmpty) return;
    final email = _selectedRecipientClientEmail();
    if (email == null || email.isEmpty) return;
    if (_toList.contains(email)) return;
    _toList.add(email);
  }

  void _applyRecipientClient(
    String clientId,
    GroupClient client, {
    bool replaceClient = false,
  }) {
    final email = _clientPrimaryEmail(client);
    setState(() {
      _useClientMode = true;
      _recipientClientId = clientId;
      _inlineClientId = clientId;

      final previousEmail = _autoRecipientEmail;
      if (previousEmail != null && previousEmail != email) {
        _toList.remove(previousEmail);
      }
      if (email.isNotEmpty && !_toList.contains(email)) {
        _toList.add(email);
      }
      _autoRecipientEmail = email.isEmpty ? null : email;

      if (replaceClient) {
        final index = _pickerClients.indexWhere((item) => item.id == clientId);
        if (index >= 0) {
          _pickerClients = [..._pickerClients]..[index] = client;
        }
      }
    });
  }

  Future<void> _selectRecipientClient(String id) async {
    final normalizedId = id.trim();
    if (normalizedId.isEmpty) return;
    final client = _pickerClients.cast<GroupClient?>().firstWhere(
          (item) => item?.id == normalizedId,
          orElse: () => null,
        );
    if (client == null) return;

    // Apply the list value immediately, then refresh the full client record.
    // The list endpoint can omit nested billing contact details.
    _applyRecipientClient(normalizedId, client);
    try {
      final detailedClient = await _clientsApi.getById(normalizedId);
      if (!mounted || _recipientClientId != normalizedId) return;
      _applyRecipientClient(
        normalizedId,
        detailedClient,
        replaceClient: true,
      );
    } catch (_) {
      // Keep the list value and selected client available if detail refresh
      // fails; the existing missing/invalid email guidance remains visible.
    }
  }

  Future<void> _openRecentIssuedInvoicesPicker() async {
    if (_loadingRecentInvoices) return;
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _showError(l.notAuthenticatedOrUserMissing);
      return;
    }

    setState(() => _loadingRecentInvoices = true);
    try {
      final responses = await Future.wait([
        _invoicesApi.listByGroup(
          groupId,
          status: 'issued',
          sortBy: 'issueDate',
          sortDir: 'desc',
        ),
        _ensurePickerClientsLoaded(groupId),
      ]);
      if (!mounted) return;
      final invoices = (responses[0] as List<Invoice>)
          .where((invoice) => _isToday(_invoiceDisplayDate(invoice)))
          .toList(growable: false)
        ..sort(
            (a, b) => _invoiceDisplayDate(b).compareTo(_invoiceDisplayDate(a)));
      final clients = responses[1] as List<GroupClient>;

      final selected = await showHexoraDialog<Invoice>(
        context: context,
        builder: (dialogContext) => _RecentIssuedInvoicesDialog(
          invoices: invoices,
          clients: clients,
          isSpanish: _isSpanishLocale,
          formatDate: _formatInvoiceDate,
          formatTotal: _formatInvoiceTotal,
        ),
      );
      if (!mounted || selected == null) return;
      _applyRecentInvoiceSelection(selected, clients);
    } catch (e) {
      if (!mounted) return;
      _showError(e.toString());
    } finally {
      if (mounted) setState(() => _loadingRecentInvoices = false);
    }
  }

  void _applyRecentInvoiceSelection(
    Invoice invoice,
    List<GroupClient> clients,
  ) {
    final clientId = invoice.clientId.trim();
    if (clientId.isEmpty) {
      _showError(_isSpanishLocale
          ? 'La factura no tiene cliente asociado.'
          : 'This invoice has no linked client.');
      return;
    }
    final client = clients.cast<GroupClient?>().firstWhere(
          (item) => item?.id == clientId,
          orElse: () => null,
        );
    final email = client == null ? '' : _clientPrimaryEmail(client);
    if (email.isEmpty) {
      _showError(_isSpanishLocale
          ? 'Este cliente no tiene email guardado.'
          : 'This client has no saved email.');
    }

    setState(() {
      _preparationMode = _ComposePreparationMode.recent;
      _useClientMode = false;
      _recipientClientId = clientId;
      _inlineClientId = clientId;
      final existing = _splitValues(_normalizeInvoiceIds(_invoiceIdsCtrl.text));
      final merged = <String>{...existing, invoice.id}
          .where((id) => id.trim().isNotEmpty)
          .toList(growable: false);
      _invoiceIdsCtrl.text = merged.join(',');
      _attachInvoicePdf = true;
      _includeInvoiceLinks = true;
      _invoiceExpanded = true;
      if (email.isNotEmpty && !_toList.contains(email)) _toList.add(email);
    });
  }

  Future<void> _selectPreparationMode(_ComposePreparationMode mode) async {
    if (_sending) return;
    setState(() {
      _preparationMode = mode;
      _useClientMode = mode == _ComposePreparationMode.clients;
    });
    if (mode == _ComposePreparationMode.clients) {
      await _loadRecipientClientsIfNeeded();
    } else if (mode == _ComposePreparationMode.recent) {
      await _loadRecentIssuedInvoices();
    }
  }

  Future<void> _loadRecentIssuedInvoices({bool force = false}) async {
    if (_loadingRecentInvoices ||
        (!force && _recentIssuedInvoices.isNotEmpty)) {
      return;
    }
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      setState(() => _recentInvoicesError = _isSpanishLocale
          ? 'Selecciona un grupo para cargar las facturas recientes.'
          : 'Select a group to load recent invoices.');
      return;
    }
    setState(() {
      _loadingRecentInvoices = true;
      _recentInvoicesError = null;
    });
    try {
      final responses = await Future.wait([
        _invoicesApi.listByGroup(
          groupId,
          status: 'issued',
          sortBy: 'issueDate',
          sortDir: 'desc',
        ),
        _ensurePickerClientsLoaded(groupId),
      ]);
      if (!mounted) return;
      final invoices = List<Invoice>.from(responses[0] as List<Invoice>)
        ..sort(
          (a, b) => _invoiceDisplayDate(b).compareTo(_invoiceDisplayDate(a)),
        );
      setState(() {
        _recentIssuedInvoices = invoices;
        _recentInvoiceClients =
            List<GroupClient>.from(responses[1] as List<GroupClient>);
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _recentInvoicesError = _isSpanishLocale
          ? 'No se pudieron cargar las facturas recientes.'
          : 'Recent invoices could not be loaded.');
    } finally {
      if (mounted) setState(() => _loadingRecentInvoices = false);
    }
  }

  void _toggleRecentInvoice(Invoice invoice) {
    final ids =
        _splitValues(_normalizeInvoiceIds(_invoiceIdsCtrl.text)).toSet();
    final selecting = !ids.remove(invoice.id);
    if (selecting) ids.add(invoice.id);

    final client = _recentInvoiceClients.cast<GroupClient?>().firstWhere(
          (item) => item?.id == invoice.clientId,
          orElse: () => null,
        );
    final email = client == null ? '' : _clientPrimaryEmail(client);
    setState(() {
      _invoiceIdsCtrl.text = ids.where((id) => id.trim().isNotEmpty).join(',');
      if (selecting) {
        _attachInvoicePdf = true;
        _includeInvoiceLinks = true;
        _invoiceExpanded = true;
        if (email.isNotEmpty && !_toList.contains(email)) _toList.add(email);
      }
    });
    if (selecting && email.isEmpty) {
      _showError(_isSpanishLocale
          ? 'El cliente no tiene un email guardado. Introduce el destinatario manualmente.'
          : 'The client has no saved email. Enter the recipient manually.');
    }
  }

  String _normalizeInvoiceIds(String raw) {
    return raw.replaceAll(RegExp(r'[\s;]+'), ',');
  }

  Future<List<GroupClient>> _ensurePickerClientsLoaded(String groupId) async {
    if (_pickerClients.isNotEmpty) return _pickerClients;
    final clients = await _clientsApi.list(groupId: groupId, active: null);
    if (!mounted) return clients;
    setState(() => _pickerClients = clients);
    return clients;
  }

  bool _isReliablyUnsentDelivery(String? rawStatus, DateTime? sentAt) {
    if (sentAt != null) return false;
    final status = (rawStatus ?? '').trim().toLowerCase();
    return const {
      'not_sent',
      'not-sent',
      'unsent',
      'failed',
      'error',
      'send_failed',
      'delivery_failed',
    }.contains(status);
  }

  Future<void> _loadClientUnsentDocumentCounts(
    String groupId, {
    bool force = false,
  }) async {
    if (_clientUnsentDocumentCountsLoading ||
        (!force &&
            _mailIssuedInvoices != null &&
            _mailIssuedReceipts != null)) {
      return;
    }
    if (mounted) {
      setState(() {
        _clientUnsentDocumentCountsLoading = true;
        _clientUnsentDocumentCountsError = null;
      });
    }
    try {
      final responses = await Future.wait([
        _invoicesApi.listByGroup(groupId, status: 'issued'),
        _receiptsApi.list(groupId: groupId, status: 'issued'),
      ]);
      final invoices = List<Invoice>.from(responses[0] as List<Invoice>);
      final receipts = List<Receipt>.from(responses[1] as List<Receipt>);
      final invoiceCounts = <String, int>{};
      final receiptCounts = <String, int>{};

      for (final invoice in invoices) {
        if (invoice.groupId != groupId ||
            (invoice.status ?? '').trim().toLowerCase() != 'issued' ||
            !_isReliablyUnsentDelivery(
                invoice.deliveryStatus, invoice.sentAt)) {
          continue;
        }
        final clientId = invoice.clientId.trim();
        if (clientId.isNotEmpty) {
          invoiceCounts.update(clientId, (value) => value + 1,
              ifAbsent: () => 1);
        }
      }
      for (final receipt in receipts) {
        if (receipt.groupId != groupId ||
            (receipt.status ?? '').trim().toLowerCase() != 'issued' ||
            !_isReliablyUnsentDelivery(
                receipt.deliveryStatus, receipt.sentAt)) {
          continue;
        }
        final clientId = receipt.clientId.trim();
        if (clientId.isNotEmpty) {
          receiptCounts.update(clientId, (value) => value + 1,
              ifAbsent: () => 1);
        }
      }

      final clientIds = <String>{
        ...invoiceCounts.keys,
        ...receiptCounts.keys,
      };
      final counts = <String, ClientUnsentDocumentCounts>{
        for (final clientId in clientIds)
          clientId: ClientUnsentDocumentCounts(
            invoices: invoiceCounts[clientId] ?? 0,
            receipts: receiptCounts[clientId] ?? 0,
          ),
      };
      if (!mounted) return;
      setState(() {
        _mailIssuedInvoices = invoices;
        _mailIssuedReceipts = receipts;
        _clientUnsentDocumentCounts = counts;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _clientUnsentDocumentCountsError = _isSpanishLocale
            ? 'No se pudieron cargar los documentos sin enviar.'
            : 'Unsent document counts could not be loaded.';
      });
    } finally {
      if (mounted) {
        setState(() => _clientUnsentDocumentCountsLoading = false);
      }
    }
  }

  Future<List<Invoice>> _loadInvoicesForClient({
    required String groupId,
    required String clientId,
  }) async {
    final cached = _pickerInvoicesByClient[clientId];
    if (cached != null) return cached;

    final issued = _mailIssuedInvoices ??
        await _invoicesApi.listByGroup(groupId, status: 'issued');
    final drafts = await _invoicesApi.listByGroup(groupId, status: 'draft');
    final merged = <String, Invoice>{};
    for (final invoice in [...issued, ...drafts]) {
      if (invoice.clientId == clientId) merged[invoice.id] = invoice;
    }
    final list = merged.values.toList()
      ..sort((a, b) {
        final aDate = a.registeredAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bDate = b.registeredAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        return bDate.compareTo(aDate);
      });
    _pickerInvoicesByClient[clientId] = list;
    return list;
  }

  Future<List<Receipt>> _loadReceiptsForClient({
    required String groupId,
    required String clientId,
  }) async {
    final cached = _pickerReceiptsByClient[clientId];
    if (cached != null) return cached;

    final issued = _mailIssuedReceipts ??
        await _receiptsApi.list(groupId: groupId, status: 'issued');
    final drafts = await _receiptsApi.list(groupId: groupId, status: 'draft');
    final merged = <String, Receipt>{};
    for (final receipt in [...issued, ...drafts]) {
      if (receipt.clientId == clientId) merged[receipt.id] = receipt;
    }
    final list = merged.values.toList()
      ..sort((a, b) {
        final aDate = a.registeredAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        final bDate = b.registeredAt ?? DateTime.fromMillisecondsSinceEpoch(0);
        return bDate.compareTo(aDate);
      });
    _pickerReceiptsByClient[clientId] = list;
    return list;
  }

  DateTime _parseSortDate(dynamic raw) {
    if (raw is DateTime) return raw;
    if (raw is int) {
      return DateTime.fromMillisecondsSinceEpoch(
        raw.abs() < 1000000000000 ? raw * 1000 : raw,
      );
    }
    if (raw is String) {
      return DateTime.tryParse(raw) ?? DateTime.fromMillisecondsSinceEpoch(0);
    }
    return DateTime.fromMillisecondsSinceEpoch(0);
  }

  Future<List<Map<String, dynamic>>> _loadPresupuestosForClient({
    required String groupId,
    required String clientId,
  }) async {
    final cached = _pickerPresupuestosByClient[clientId];
    if (cached != null) return cached;
    final responses = await Future.wait<List<Map<String, dynamic>>>([
      _presupuestosApi.listByGroup(
        groupId: groupId,
        clientId: clientId,
        presupuestoKind: PresupuestoKind.structured,
      ),
      _presupuestosApi.listDocumentsByGroup(groupId),
    ]);
    final documents = responses[1]
        .where(presupuestoHasDocumentContent)
        .where((item) => presupuestoDocumentStatus(item) == 'issued')
        .where((item) => _wordPresupuestoBelongsToClient(item, clientId))
        .map((item) => <String, dynamic>{
              ...item,
              '_mailPresupuestoType': 'word',
            });
    final byId = <String, Map<String, dynamic>>{
      for (final item in responses[0]) _mailPresupuestoId(item): item,
      for (final item in documents) _mailPresupuestoId(item): item,
    }..remove('');
    final list = byId.values.toList(growable: false);
    _wordPresupuestoIds.addAll(
      documents.map(_mailPresupuestoId).where((id) => id.isNotEmpty),
    );
    list.sort((a, b) {
      final aDate = _parseSortDate(a['createdAt'] ?? a['updatedAt']);
      final bDate = _parseSortDate(b['createdAt'] ?? b['updatedAt']);
      return bDate.compareTo(aDate);
    });
    _pickerPresupuestosByClient[clientId] = list;
    return list;
  }

  String _mailPresupuestoId(Map<String, dynamic> item) =>
      (item['presupuestoId'] ?? item['_id'] ?? item['id'] ?? '')
          .toString()
          .trim();

  bool _isWordPresupuesto(Map<String, dynamic> item) =>
      item['_mailPresupuestoType'] == 'word' ||
      presupuestoHasDocumentContent(item);

  bool _wordPresupuestoBelongsToClient(
    Map<String, dynamic> item,
    String clientId,
  ) {
    final snapshot = item['clientSnapshot'];
    final client = item['client'];
    final ids = <Object?>[
      item['clientId'],
      if (snapshot is Map) snapshot['_id'] ?? snapshot['id'],
      if (client is Map) client['_id'] ?? client['id'],
    ];
    final normalizedClientId = clientId.trim();
    if (ids.any((value) => value?.toString().trim() == normalizedClientId)) {
      return true;
    }
    if (ids.any((value) => (value?.toString().trim() ?? '').isNotEmpty)) {
      return false;
    }

    GroupClient? selectedClient;
    for (final candidate in _pickerClients) {
      if (candidate.id == normalizedClientId) {
        selectedClient = candidate;
        break;
      }
    }
    if (selectedClient == null) return false;
    final expectedName = selectedClient.name.trim().toLowerCase();
    return expectedName.isNotEmpty &&
        presupuestoDocumentClientName(item).trim().toLowerCase() ==
            expectedName;
  }

  String _wordPresupuestoSectionLabel(AppLocalizations l) =>
      l.localeName.toLowerCase().startsWith('es')
          ? 'Presupuestos Word'
          : 'Word budgets';

  Future<void> _openPresupuestoPdfPreviewById(String id) async {
    final l = AppLocalizations.of(context)!;
    try {
      final r = _wordPresupuestoIds.contains(id)
          ? await _presupuestosApi.previewTemplatePdf(id)
          : await _presupuestosApi.previewPdf(id);
      final bytes = InvoiceEditorPdf.validatePdf(r);
      await pdf_launcher.launchPdfPreview(
        bytes,
        fileName:
            '${_isSpanishLocale ? 'presupuesto' : 'budget'}-preview-$id.pdf',
      );
    } catch (e) {
      if (!mounted) return;
      final msg = e.toString().replaceFirst('Exception: ', '').trim();
      _showError(msg.isEmpty ? l.failedWithReason('') : msg);
    }
  }

  Future<void> _openInvoicePicker() async {
    if (_openingInvoicePicker) return;
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      _showError(l.notAuthenticatedOrUserMissing);
      return;
    }

    setState(() => _openingInvoicePicker = true);
    try {
      final clients = await _ensurePickerClientsLoaded(groupId);
      await _loadClientUnsentDocumentCounts(groupId);
      if (!mounted) return;
      if (clients.isEmpty) {
        _showError(l.noClientsYet);
        return;
      }

      final currentIds =
          _splitValues(_normalizeInvoiceIds(_invoiceIdsCtrl.text));
      final initialClientId = _inlineClientId ?? clients.first.id;
      final result = await Navigator.of(context).push<_InvoicePickerResult>(
        MaterialPageRoute(
          fullscreenDialog: true,
          builder: (_) => Scaffold(
            appBar: AppBar(
              title: Text(l.mailComposeInvoiceOptions),
            ),
            body: SafeArea(
              child: _InvoicePickerSheet(
                clients: clients,
                initialClientId: initialClientId,
                initialInvoiceIds: currentIds,
                initialPresupuestoIds:
                    _selectedPresupuestoIds.toList(growable: false),
                onLoadInvoices: (clientId) => _loadInvoicesForClient(
                  groupId: groupId,
                  clientId: clientId,
                ),
                onLoadReceipts: (clientId) => _loadReceiptsForClient(
                  groupId: groupId,
                  clientId: clientId,
                ),
                onLoadPresupuestos: (clientId) => _loadPresupuestosForClient(
                  groupId: groupId,
                  clientId: clientId,
                ),
                onPreviewPresupuesto: _openPresupuestoPdfPreviewById,
                initialReceiptIds: _selectedReceiptIds.toList(growable: false),
              ),
            ),
          ),
        ),
      );
      if (!mounted || result == null) return;
      _applyInvoicePickerResult(result);
    } catch (e) {
      if (!mounted) return;
      _showError(e.toString());
    } finally {
      if (mounted) setState(() => _openingInvoicePicker = false);
    }
  }

  void _applyInvoicePickerResult(_InvoicePickerResult result) {
    if (!mounted) return;
    setState(() {
      _inlineClientId = result.clientId;
      final existing = _splitValues(_normalizeInvoiceIds(_invoiceIdsCtrl.text));
      final merged = <String>{...existing, ...result.invoiceIds}
          .where((id) => id.trim().isNotEmpty)
          .toList(growable: false);
      _invoiceIdsCtrl.text = merged.join(',');
      _selectedPresupuestoIds
        ..clear()
        ..addAll(result.presupuestoIds);
      _selectedReceiptIds
        ..clear()
        ..addAll(result.receiptIds);
      if (merged.isNotEmpty ||
          _selectedPresupuestoIds.isNotEmpty ||
          _selectedReceiptIds.isNotEmpty) {
        _attachInvoicePdf = true;
        _includeInvoiceLinks = true;
      }
    });
  }

  Future<void> _prepareInlineInvoiceFlow() async {
    final l = AppLocalizations.of(context)!;
    final groupId = _currentGroupId();
    if (groupId == null || groupId.isEmpty) {
      setState(() => _inlineInvoiceError = l.notAuthenticatedOrUserMissing);
      return;
    }
    setState(() {
      _inlineInvoiceLoading = true;
      _inlineInvoiceError = null;
    });
    try {
      final clients = await _ensurePickerClientsLoaded(groupId);
      await _loadClientUnsentDocumentCounts(groupId);
      if (!mounted) return;
      final clientId = (_inlineClientId ?? '').trim();
      final hasExplicitSelection =
          clientId.isNotEmpty && clients.any((client) => client.id == clientId);
      if (hasExplicitSelection) {
        await _loadInvoicesForClient(groupId: groupId, clientId: clientId);
        await _loadReceiptsForClient(groupId: groupId, clientId: clientId);
        await _loadPresupuestosForClient(groupId: groupId, clientId: clientId);
        if (!mounted) return;
      } else {
        setState(() => _inlineClientId = null);
      }
    } catch (e) {
      if (!mounted) return;
      setState(() => _inlineInvoiceError = e.toString());
    } finally {
      if (mounted) setState(() => _inlineInvoiceLoading = false);
    }
  }

  Future<void> _openDocumentSelectionWorkflow() async {
    if (_openingInvoicePicker || _sending) return;
    setState(() => _openingInvoicePicker = true);
    try {
      await _prepareInlineInvoiceFlow();
      if (!mounted || (_inlineInvoiceError ?? '').trim().isNotEmpty) return;

      final media = MediaQuery.of(context);
      final compact = media.size.width < 700;
      await showHexoraDialog<void>(
        context: context,
        barrierDismissible: true,
        builder: (dialogContext) {
          final content = _InlineInvoiceFlowPanel(
            state: this,
            onComplete: () => Navigator.of(dialogContext).pop(),
            onClose: () => Navigator.of(dialogContext).pop(),
          );
          if (compact) {
            return Dialog.fullscreen(
              child: SafeArea(child: content),
            );
          }
          return Dialog(
            insetPadding: const EdgeInsets.symmetric(
              horizontal: 28,
              vertical: 24,
            ),
            clipBehavior: Clip.antiAlias,
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: 900,
                maxHeight: media.size.height * 0.88,
              ),
              child: content,
            ),
          );
        },
      );
    } finally {
      if (mounted) setState(() => _openingInvoicePicker = false);
    }
  }

  void _removeAttachedDocumentAt(int index) {
    final invoiceIds = _composerInvoiceIds.toList(growable: true);
    if (index < invoiceIds.length) {
      invoiceIds.removeAt(index);
      setState(() {
        _invoiceIdsCtrl.text = invoiceIds.join(',');
        _attachInvoicePdf = invoiceIds.isNotEmpty ||
            _selectedReceiptIds.isNotEmpty ||
            _selectedPresupuestoIds.isNotEmpty;
      });
      return;
    }

    var remaining = index - invoiceIds.length;
    final receiptIds = _selectedReceiptIds.toList(growable: false);
    if (remaining < receiptIds.length) {
      setState(() {
        _selectedReceiptIds.remove(receiptIds[remaining]);
        _attachInvoicePdf = invoiceIds.isNotEmpty ||
            _selectedReceiptIds.isNotEmpty ||
            _selectedPresupuestoIds.isNotEmpty;
      });
      return;
    }

    remaining -= receiptIds.length;
    final presupuestoIds = _selectedPresupuestoIds.toList(growable: false);
    if (remaining < presupuestoIds.length) {
      setState(() {
        _selectedPresupuestoIds.remove(presupuestoIds[remaining]);
        _attachInvoicePdf = invoiceIds.isNotEmpty ||
            _selectedReceiptIds.isNotEmpty ||
            _selectedPresupuestoIds.isNotEmpty;
      });
      return;
    }

    remaining -= presupuestoIds.length;
    final manual = _manualPdfAttachments;
    if (remaining < manual.length) {
      setState(() => _attachments.remove(manual[remaining]));
    }
  }

  Future<void> _promptLink() async {
    final l = AppLocalizations.of(context)!;
    final selection = _quillController.selection;
    final selectedText = selection.isCollapsed
        ? ''
        : _quillController.document
            .getPlainText(selection.start, selection.end - selection.start)
            .trim();
    final labelCtrl = TextEditingController(text: selectedText);
    final urlCtrl = TextEditingController(text: 'https://');

    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(l.mailComposeAddAttachment),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: labelCtrl,
              decoration: InputDecoration(
                labelText: l.mailComposeSubjectLabel,
                hintText: l.mailComposeSubjectHint,
              ),
            ),
            const SizedBox(height: 8),
            TextField(
              controller: urlCtrl,
              decoration: const InputDecoration(
                labelText: 'URL',
                hintText: 'https://example.com',
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(l.mailComposeCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.mailComposeAddAttachment),
          ),
        ],
      ),
    );

    if (confirmed != true) return;
    final url = urlCtrl.text.trim();
    if (url.isEmpty) return;
    final label = labelCtrl.text.trim().isEmpty ? url : labelCtrl.text.trim();

    final index = selection.start;
    final length = selection.end - selection.start;
    _quillController.replaceText(
      index,
      length,
      label,
      TextSelection.collapsed(offset: index + label.length),
    );
    _quillController.formatSelection(quill.LinkAttribute(url));
  }

  Future<void> _showAttachmentActions() async {
    final l = AppLocalizations.of(context)!;
    final choice = await showModalBottomSheet<String>(
      sheetAnimationStyle: HexoraMotion.sheetStyle(context),
      context: context,
      builder: (context) {
        return SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.cloud_upload_outlined),
                title: Text(l.mailComposeUploadAttachment),
                onTap: () => Navigator.of(context).pop('upload'),
              ),
              ListTile(
                leading: const Icon(Icons.receipt_long_outlined),
                title: Text(_isSpanishLocale
                    ? 'Adjuntar documentos'
                    : 'Attach documents'),
                onTap: () => Navigator.of(context).pop('documents'),
              ),
              ListTile(
                leading: const Icon(Icons.link_outlined),
                title: Text(l.mailComposeAddAttachment),
                onTap: () => Navigator.of(context).pop('manual'),
              ),
            ],
          ),
        );
      },
    );

    if (!mounted || choice == null) return;
    if (choice == 'documents') {
      await _openDocumentSelectionWorkflow();
    } else if (choice == 'upload') {
      await _pickAndUploadAttachment();
    } else {
      await _addAttachment();
    }
  }
}
