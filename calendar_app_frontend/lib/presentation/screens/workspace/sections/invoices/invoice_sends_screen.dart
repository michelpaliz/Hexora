import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_widget_from_html/flutter_widget_from_html.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/sections/invoice_editor_pdf.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/pdf_preview_launcher.dart'
    as pdf_launcher;
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';
import 'package:hexora/services/mail/domain/mail_domain.dart';
import 'package:hexora/services/mail/models/mail_requests.dart';
import 'package:hexora/presentation/shared/widgets/hexora_list_row.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

class InvoiceSendsScreen extends StatefulWidget {
  const InvoiceSendsScreen({
    super.key,
    required this.groupId,
    required this.invoices,
    required this.clients,
    required this.onRefresh,
    required this.onEditClient,
  });

  final String groupId;
  final List<Invoice> invoices;
  final List<GroupClient> clients;
  final Future<void> Function() onRefresh;
  final Future<void> Function(GroupClient client) onEditClient;

  @override
  State<InvoiceSendsScreen> createState() => _InvoiceSendsScreenState();
}

class _InvoiceSendsScreenState extends State<InvoiceSendsScreen> {
  static final Map<String, ValueNotifier<_InvoiceSendBatchProgress?>>
      _progressByGroup = {};

  List<Map<String, dynamic>> _templates = const [];
  Map<String, dynamic>? _mailAccount;
  _InvoiceEmailFooter? _emailFooter;
  final Set<String> _selectedClientIds = <String>{};
  final Set<String> _localFailedClientIds = <String>{};
  final Set<String> _markingManualInvoiceIds = <String>{};
  final InvoicesApi _invoicesApi = InvoicesApi();
  bool _loadingTemplates = true;
  bool _templateLoadFailed = false;
  bool _loadingAccount = true;
  bool _loadingFooter = true;
  bool _footerLoadFailed = false;
  bool _attachFooter = true;
  bool _sending = false;
  bool _preparingSend = false;
  String _search = '';
  final Set<String> _expandedClients = {};
  String? _error;
  String? _accountError;
  DateTime? _startDate;
  DateTime? _endDate;
  int _tab = 0;
  int _page = 0;
  static const int _pageSize = 20;
  int _templateLoadGeneration = 0;
  int _accountLoadGeneration = 0;
  int _footerLoadGeneration = 0;
  _InvoiceSendBatchProgress? _sendProgress;
  late ValueNotifier<_InvoiceSendBatchProgress?> _progressNotifier;

  bool get _isSpanish => Localizations.localeOf(context)
      .languageCode
      .toLowerCase()
      .startsWith('es');

  void _selectTab(int tab) {
    setState(() {
      _tab = tab;
      _page = 0;
      _selectedClientIds.clear();
    });
  }

  Future<void> _selectDateRange() async {
    final now = DateTime.now();
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2000),
      lastDate: DateTime(now.year + 5, 12, 31),
      initialDateRange: _startDate == null || _endDate == null
          ? null
          : DateTimeRange(start: _startDate!, end: _endDate!),
      helpText: _isSpanish
          ? 'Filtrar facturas por fecha de emisión'
          : 'Filter invoices by issue date',
      saveText: _isSpanish ? 'Aplicar' : 'Apply',
    );
    if (!mounted || range == null) return;
    setState(() {
      _startDate =
          DateTime(range.start.year, range.start.month, range.start.day);
      _endDate = DateTime(range.end.year, range.end.month, range.end.day);
      _page = 0;
      _selectedClientIds.clear();
    });
    _loadTemplates();
  }

  bool _matchesSelectedDateRange(Invoice invoice) {
    if (_startDate == null || _endDate == null) return true;
    final date = invoice.issueDate ?? invoice.issuedAtResolved;
    if (date == null) return false;
    final day = DateTime(date.year, date.month, date.day);
    return !day.isBefore(_startDate!) && !day.isAfter(_endDate!);
  }

  String get _selectedDateRangeLabel {
    if (_startDate == null || _endDate == null) {
      return _isSpanish ? 'Todas las fechas' : 'All dates';
    }
    final locale = _isSpanish ? 'es_ES' : 'en_US';
    final format = DateFormat.yMMMd(locale);
    return '${format.format(_startDate!)} – ${format.format(_endDate!)}';
  }

  @override
  void initState() {
    super.initState();
    _progressNotifier = _progressByGroup.putIfAbsent(
      widget.groupId,
      () => ValueNotifier<_InvoiceSendBatchProgress?>(null),
    );
    _progressNotifier.addListener(_onSendProgressChanged);
    _sendProgress = _progressNotifier.value;
    _sending = _sendProgress?.isActive ?? false;
    context.read<MailDomain>().setGroupScope(widget.groupId);
    _loadTemplates();
    _loadMailAccount();
    _loadEmailFooter();
  }

  @override
  void dispose() {
    _progressNotifier.removeListener(_onSendProgressChanged);
    super.dispose();
  }

  @override
  void didUpdateWidget(covariant InvoiceSendsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.groupId == widget.groupId) {
      if (_invoiceListChanged(oldWidget.invoices, widget.invoices)) {
        _loadTemplates();
      }
      return;
    }
    context.read<MailDomain>().setGroupScope(widget.groupId);
    _progressNotifier.removeListener(_onSendProgressChanged);
    _progressNotifier = _progressByGroup.putIfAbsent(
      widget.groupId,
      () => ValueNotifier<_InvoiceSendBatchProgress?>(null),
    );
    _progressNotifier.addListener(_onSendProgressChanged);
    _sendProgress = _progressNotifier.value;
    _sending = _sendProgress?.isActive ?? false;
    _selectedClientIds.clear();
    _localFailedClientIds.clear();
    _templates = const [];
    _mailAccount = null;
    _emailFooter = null;
    _attachFooter = true;
    _accountError = null;
    _startDate = null;
    _endDate = null;
    _tab = 0;
    _loadTemplates();
    _loadMailAccount();
    _loadEmailFooter();
  }

  void _publishSendProgress(
    _InvoiceSendBatchProgress progress, [
    ValueNotifier<_InvoiceSendBatchProgress?>? notifier,
  ]) {
    (notifier ?? _progressNotifier).value = progress;
  }

  void _onSendProgressChanged() {
    _sendProgress = _progressNotifier.value;
    _sending = _sendProgress?.isActive ?? false;
    if (mounted) setState(() {});
  }

  _InvoiceSendBatchProgress _terminalProgress(
    _InvoiceSendBatchProgress progress,
    String clientId, {
    required bool success,
    String? error,
  }) {
    return progress.copyWith(
      processedEmails: progress.processedEmails + 1,
      successfulEmails: progress.successfulEmails + (success ? 1 : 0),
      failedEmails: progress.failedEmails + (success ? 0 : 1),
      jobStatuses: {
        ...progress.jobStatuses,
        clientId:
            success ? _InvoiceSendJobStatus.sent : _InvoiceSendJobStatus.failed,
      },
      errors: error == null
          ? progress.errors
          : {...progress.errors, clientId: error},
    );
  }

  bool _invoiceListChanged(List<Invoice> before, List<Invoice> after) {
    if (before.length != after.length) return true;
    for (var index = 0; index < before.length; index++) {
      if (before[index].id != after[index].id ||
          before[index].status != after[index].status ||
          before[index].deliveryStatus != after[index].deliveryStatus ||
          before[index].documentLanguage != after[index].documentLanguage ||
          before[index].issueDate != after[index].issueDate) {
        return true;
      }
    }
    return false;
  }

  Uri get _accountUri {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/account')
        .replace(queryParameters: {'groupId': widget.groupId});
  }

  Future<void> _loadMailAccount() async {
    final generation = ++_accountLoadGeneration;
    setState(() {
      _loadingAccount = true;
      _accountError = null;
    });
    try {
      final response = await AuthenticatedHttpClient.get(_accountUri);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
            response.body.isNotEmpty ? response.body : response.reasonPhrase);
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) throw const FormatException('Invalid email account');
      if (!mounted || generation != _accountLoadGeneration) return;
      setState(() {
        _mailAccount = decoded.cast<String, dynamic>();
        _accountError = null;
      });
    } catch (error) {
      if (!mounted || generation != _accountLoadGeneration) return;
      setState(() {
        _mailAccount = null;
        _accountError = error.toString();
      });
    } finally {
      if (mounted && generation == _accountLoadGeneration) {
        setState(() => _loadingAccount = false);
      }
    }
  }

  String? get _senderAddress {
    if (_mailAccount?['configured'] != true) return null;
    final address = (_mailAccount?['emailAddress'] ?? '').toString().trim();
    return _isValidEmail(address) ? address : null;
  }

  String? get _senderLabel {
    final address = _senderAddress;
    if (address == null) return null;
    final name = (_mailAccount?['displayName'] ?? '').toString().trim();
    return name.isEmpty ? address : '$name <$address>';
  }

  Uri get _defaultFooterUri {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/footers/default')
        .replace(queryParameters: {'groupId': widget.groupId});
  }

  Future<void> _loadEmailFooter() async {
    final generation = ++_footerLoadGeneration;
    setState(() {
      _loadingFooter = true;
      _footerLoadFailed = false;
    });
    try {
      final response = await AuthenticatedHttpClient.get(_defaultFooterUri);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
            response.body.isNotEmpty ? response.body : response.reasonPhrase);
      }
      final decoded = jsonDecode(response.body);
      final raw = decoded is Map ? decoded['footer'] : null;
      if (!mounted || generation != _footerLoadGeneration) return;
      setState(() {
        _footerLoadFailed = false;
        _emailFooter = raw is Map
            ? _InvoiceEmailFooter.fromJson(
                Map<String, dynamic>.from(raw),
              )
            : null;
      });
    } catch (_) {
      if (!mounted || generation != _footerLoadGeneration) return;
      setState(() {
        _emailFooter = null;
        _footerLoadFailed = true;
      });
    } finally {
      if (mounted && generation == _footerLoadGeneration) {
        setState(() => _loadingFooter = false);
      }
    }
  }

  Future<void> _openEmailFooterManager() async {
    final result = await showDialog<_InvoiceEmailFooterResult>(
      context: context,
      barrierDismissible: false,
      builder: (_) => _InvoiceEmailFooterDialog(
        groupId: widget.groupId,
        initialFooter: _emailFooter,
        initiallyAttached: _attachFooter,
        isSpanish: _isSpanish,
      ),
    );
    if (!mounted || result == null) return;
    setState(() {
      _emailFooter = result.footer;
      _attachFooter = result.attached;
    });
  }

  Uri get _templatesUri {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/templates/recommendations/invoices')
        .replace(queryParameters: {'groupId': widget.groupId});
  }

  Future<void> _loadTemplates() async {
    final generation = ++_templateLoadGeneration;
    final groups = _groupedInvoices;
    final selections = <Map<String, dynamic>>[];
    final seen = <String>{};
    for (final invoices in groups.values) {
      final pending = _sendableInvoices(invoices);
      if (pending.isEmpty) continue;
      final key = _recommendationKey(pending);
      if (seen.add(key)) {
        selections.add({
          'key': key,
          'invoiceIds': pending.map((invoice) => invoice.id).toList(),
        });
      }
    }
    setState(() {
      _loadingTemplates = true;
      _templateLoadFailed = false;
      _error = null;
    });
    try {
      final response = await AuthenticatedHttpClient.post(
        _templatesUri,
        body: jsonEncode({
          'groupId': widget.groupId,
          'selections': selections,
        }),
      );
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
            response.body.isNotEmpty ? response.body : response.reasonPhrase);
      }
      final decoded = jsonDecode(response.body);
      final rows = decoded is Map ? decoded['items'] : decoded;
      if (!mounted || generation != _templateLoadGeneration) return;
      setState(() {
        _templates = rows is List
            ? rows
                .whereType<Map>()
                .where((row) => row['template'] is Map)
                .map((row) {
                final template =
                    Map<String, dynamic>.from(row['template'] as Map);
                template['recommendationKey'] = row['key'];
                return template;
              }).toList(growable: false)
            : const [];
      });
    } catch (error) {
      if (mounted && generation == _templateLoadGeneration) {
        setState(() {
          _templates = const [];
          _templateLoadFailed = true;
          _error = error.toString();
        });
      }
    } finally {
      if (mounted && generation == _templateLoadGeneration) {
        setState(() => _loadingTemplates = false);
      }
    }
  }

  Map<String, List<Invoice>> get _groupedInvoices {
    final result = <String, List<Invoice>>{};
    for (final invoice in widget.invoices) {
      if ((invoice.status ?? '').toLowerCase() != 'issued') continue;
      if (!_matchesSelectedDateRange(invoice)) continue;
      final clientId = invoice.clientId.trim();
      final clientName = (invoice.clientName ?? '').trim().toLowerCase();
      final key = clientId.isNotEmpty
          ? clientId
          : 'unlinked:${clientName.isNotEmpty ? clientName : invoice.id}';
      result.putIfAbsent(key, () => <Invoice>[]).add(invoice);
    }
    for (final items in result.values) {
      items.sort((a, b) {
        final byDate = (b.issueDate ?? DateTime.fromMillisecondsSinceEpoch(0))
            .compareTo(a.issueDate ?? DateTime.fromMillisecondsSinceEpoch(0));
        if (byDate != 0) return byDate;
        return (b.sequenceNumber ?? 0).compareTo(a.sequenceNumber ?? 0);
      });
    }
    return result;
  }

  String _recommendationKey(List<Invoice> invoices) =>
      (invoices.map((invoice) => invoice.id).toList()..sort()).join(',');

  Set<String> _documentLocales(List<Invoice> invoices) => invoices
      .map((invoice) =>
          invoice.documentLanguage?.trim().toLowerCase() == 'en' ? 'en' : 'es')
      .toSet();

  String _documentLocale(List<Invoice> invoices) {
    final languages = _documentLocales(invoices);
    return languages.length == 1 ? languages.first : (_isSpanish ? 'es' : 'en');
  }

  Map<String, dynamic>? _matchingTemplate(List<Invoice> invoices) {
    final key = _recommendationKey(invoices);
    for (final template in _templates) {
      if (template['recommendationKey']?.toString() == key) {
        return template;
      }
    }
    return null;
  }

  Map<String, String> _templateVars(
          GroupClient client, List<Invoice> invoices) =>
      {
        'clientName': client.name,
        'invoiceNumbers':
            invoices.map((invoice) => invoice.invoiceNumber).join(', '),
        'invoiceCount': invoices.length.toString(),
      };

  String _renderMessage(String value, Map<String, String> vars) =>
      value.replaceAllMapped(RegExp(r'{{\s*([A-Za-z0-9_]+)\s*}}'),
          (match) => vars[match.group(1)] ?? match.group(0)!);

  _InvoiceSendMessage _messageFor(GroupClient client, List<Invoice> invoices) {
    final template = _matchingTemplate(invoices);
    final vars = _templateVars(client, invoices);
    final plural = invoices.length != 1;
    final spanishMessage = _documentLocale(invoices) == 'es';
    final fallbackSubject = spanishMessage
        ? (plural ? 'Tus facturas' : 'Tu factura')
        : (plural ? 'Your invoices' : 'Your invoice');
    final fallbackText = spanishMessage
        ? 'Hola {{clientName}},\n\nAdjuntamos ${plural ? 'las facturas' : 'la factura'} {{invoiceNumbers}} en PDF.\n\nUn saludo.'
        : 'Hello {{clientName}},\n\nPlease find ${plural ? 'invoices' : 'invoice'} {{invoiceNumbers}} attached as ${plural ? 'PDFs' : 'a PDF'}.\n\nKind regards.';
    final rawSubject = (template?['subject'] ?? '').toString().trim();
    final rawText = (template?['text'] ?? '').toString().trim();
    final rawHtml = (template?['html'] ?? '').toString().trim();
    final templateName = (template?['name'] ?? '').toString().trim();
    return _InvoiceSendMessage(
      name: templateName.isEmpty
          ? (_isSpanish
              ? 'Mensaje estándar de factura'
              : 'Standard invoice message')
          : templateName,
      subject: _renderMessage(
          rawSubject.isEmpty ? fallbackSubject : rawSubject, vars),
      text: rawText.isEmpty && rawHtml.isNotEmpty
          ? null
          : _renderMessage(rawText.isEmpty ? fallbackText : rawText, vars),
      html: rawHtml.isEmpty ? null : _renderMessage(rawHtml, vars),
      templateId: template?['id']?.toString(),
    );
  }

  String _clientEmail(GroupClient client) {
    final billingEmail = (client.billing?.email ?? '').trim();
    final contactEmail = (client.email ?? '').trim();
    if (_isValidEmail(billingEmail)) return billingEmail;
    if (_isValidEmail(contactEmail)) return contactEmail;
    return billingEmail.isNotEmpty ? billingEmail : contactEmail;
  }

  bool _isValidEmail(String value) =>
      RegExp(r'^[^\s@,]+@[^\s@,]+\.[^\s@,]+$').hasMatch(value.trim());

  bool _isDelivered(Invoice invoice) {
    final status = (invoice.deliveryStatus ?? '').toLowerCase();
    return status == 'sent' ||
        status == 'delivered' ||
        status == 'confirmed_delivered';
  }

  Future<void> _markInvoiceSentManually(Invoice invoice) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(_isSpanish ? 'Registrar envío manual' : 'Record manual send'),
        content: Text(_isSpanish
            ? '¿Ya has enviado la factura ${invoice.invoiceNumber} fuera de Hexora? Esto solo actualiza su estado; no envía ningún correo.'
            : 'Have you already sent invoice ${invoice.invoiceNumber} outside Hexora? This only updates its status; it does not send an email.'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(_isSpanish ? 'Marcar como enviada' : 'Mark as sent'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted || _markingManualInvoiceIds.contains(invoice.id)) return;
    setState(() => _markingManualInvoiceIds.add(invoice.id));
    try {
      await _invoicesApi.markInvoiceSent(invoice.id, channel: 'manual');
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(_isSpanish
            ? 'No se pudo actualizar el estado de envío: $error'
            : 'Could not update send status: $error'),
      ));
      return;
    } finally {
      if (mounted) setState(() => _markingManualInvoiceIds.remove(invoice.id));
    }
    try {
      await widget.onRefresh();
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(
        content: Text(_isSpanish
            ? 'Envío manual registrado. Actualiza la lista para ver el estado.'
            : 'Manual send recorded. Refresh the list to see its status.'),
      ));
      return;
    }
    if (!mounted) return;
    setState(() => _selectedClientIds.clear());
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(_isSpanish
          ? 'Factura ${invoice.invoiceNumber} marcada como enviada manualmente.'
          : 'Invoice ${invoice.invoiceNumber} marked as sent manually.'),
    ));
  }

  bool _isInProgress(Invoice invoice) {
    final status = (invoice.deliveryStatus ?? '').toLowerCase();
    return status == 'sending' ||
        status == 'queued' ||
        status == 'in_progress' ||
        status == 'processing';
  }

  bool _hasDeliveryError(Invoice invoice) {
    final status = (invoice.deliveryStatus ?? '').toLowerCase();
    return (invoice.deliveryError ?? '').trim().isNotEmpty ||
        status == 'failed' ||
        status == 'error';
  }

  List<Invoice> _sendableInvoices(List<Invoice> invoices) => invoices
      .where((invoice) => !_isDelivered(invoice) && !_isInProgress(invoice))
      .toList(growable: false);

  String _formatAmount(List<Invoice> invoices) {
    final totals = <String, double>{};
    for (final invoice in invoices) {
      final currency = invoice.currency?.trim().toUpperCase();
      final code = currency == null || currency.isEmpty ? 'EUR' : currency;
      totals.update(
        code,
        (value) => value + (invoice.total?.toDouble() ?? 0),
        ifAbsent: () => invoice.total?.toDouble() ?? 0,
      );
    }
    return totals.entries.map((entry) {
      final symbol = entry.key == 'EUR' ? '€' : '${entry.key} ';
      return NumberFormat.currency(
        locale: _isSpanish ? 'es_ES' : 'en_US',
        symbol: symbol,
      ).format(entry.value);
    }).join(' + ');
  }

  Uri get _footerPreviewUri {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/footers/preview');
  }

  Future<String?> _loadDefaultFooterPreview() async {
    final footer = _emailFooter;
    if (!_attachFooter || footer == null) return null;
    final response = await AuthenticatedHttpClient.post(
      _footerPreviewUri,
      body: jsonEncode({
        'groupId': widget.groupId,
        'text': footer.text,
        'html': footer.html,
      }),
    ).timeout(const Duration(seconds: 8));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw StateError('Footer preview unavailable');
    }
    final decoded = jsonDecode(response.body);
    final html = decoded is Map
        ? (decoded['previewHtml'] ?? decoded['html'] ?? '').toString().trim()
        : '';
    if (html.isEmpty) throw StateError('Footer preview unavailable');
    return html;
  }

  Future<void> _previewInvoicePdf(Invoice invoice) async {
    try {
      final response = await InvoicesApi().previewPdf(invoice.id);
      final bytes = InvoiceEditorPdf.validatePdf(response);
      await pdf_launcher.launchPdfPreview(
        bytes,
        fileName: 'invoice-${invoice.invoiceNumber.replaceAll('/', '-')}.pdf',
      );
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(error.toString().replaceFirst('Exception: ', '')),
        ),
      );
    }
  }

  Future<void> _sendSelected() async {
    if (_sending || _preparingSend) return;
    setState(() {
      _preparingSend = true;
      _error = null;
    });
    try {
      await _reviewAndSendSelected();
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = _isSpanish
          ? 'No se pudo completar el proceso de envío. Revisa el historial antes de volver a enviar.'
          : 'The sending process could not be completed. Check the history before sending again.');
    } finally {
      if (mounted) setState(() => _preparingSend = false);
    }
  }

  Future<void> _reviewAndSendSelected() async {
    final groups = _groupedInvoices;
    final clientsById = {
      for (final client in widget.clients) client.id: client
    };
    final selected = _selectedClientIds
        .map((id) => MapEntry(
              id,
              _sendableInvoices(groups[id] ?? const <Invoice>[]),
            ))
        .where((entry) => entry.value.isNotEmpty)
        .where((entry) => clientsById[entry.key] != null)
        .toList(growable: false);
    if (selected.isEmpty) {
      setState(() => _error = _isSpanish
          ? 'No hay facturas disponibles para enviar en la selección. Actualiza y revisa los clientes seleccionados.'
          : 'There are no sendable invoices in this selection. Refresh and review the selected customers.');
      return;
    }
    final sender = _senderLabel;
    if (sender == null || _loadingAccount) {
      setState(() => _error = _isSpanish
          ? 'Configura el correo del negocio antes de enviar facturas.'
          : 'Configure the business email account before sending invoices.');
      return;
    }
    if (_loadingTemplates || _templateLoadFailed) {
      setState(() => _error = _isSpanish
          ? 'No se pudieron cargar los mensajes. Actualiza antes de enviar.'
          : 'Messages could not be loaded. Refresh before sending.');
      return;
    }
    if (_loadingFooter || _footerLoadFailed) {
      setState(() => _error = _isSpanish
          ? 'No se pudo comprobar el pie de correo. Actualiza antes de enviar.'
          : 'The email footer could not be checked. Refresh before sending.');
      return;
    }
    final attachFooter = _attachFooter && _emailFooter != null;
    var prepared = selected.map((entry) {
      final client = clientsById[entry.key]!;
      final invoices = entry.value;
      final message = _messageFor(client, invoices);
      return _PreparedInvoiceSend(
        clientId: entry.key,
        clientName: client.name,
        email: _clientEmail(client),
        invoices: invoices,
        message: message,
        request: MailSendRequest(
          groupId: widget.groupId,
          to: [_clientEmail(client)],
          subject: message.subject,
          textBody: message.text,
          htmlBody: message.html,
          templateId: message.templateId,
          invoiceIds: invoices.map((invoice) => invoice.id).toList(),
          attachInvoicePdf: true,
          applyDefaultFooter: attachFooter,
          footerId: attachFooter && !_emailFooter!.isSystemDefault
              ? _emailFooter!.id
              : null,
          locale: _documentLocale(invoices),
        ),
      );
    }).toList(growable: false);
    String? footerHtml;
    if (attachFooter) {
      try {
        footerHtml = await _loadDefaultFooterPreview();
      } catch (_) {
        if (!mounted) return;
        setState(() => _error = _isSpanish
            ? 'No se pudo mostrar el pie. Revisa el pie o actualiza antes de enviar.'
            : 'The footer could not be previewed. Check the footer or refresh before sending.');
        return;
      }
    }
    if (!mounted) return;
    final includedClientIds = await showDialog<Set<String>>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => _InvoiceSendReviewDialog(
        items: prepared,
        sender: sender,
        footerHtml: footerHtml,
        isSpanish: _isSpanish,
        onPreviewInvoice: _previewInvoicePdf,
      ),
    );
    if (includedClientIds == null || !mounted) return;
    prepared = prepared
        .where((item) => includedClientIds.contains(item.clientId))
        .toList(growable: false);
    if (prepared.isEmpty) return;

    // Revalidate the local snapshot immediately before handing each request
    // to the server. The send endpoint remains the final authority.
    prepared = prepared.where((item) {
      if (!_isValidEmail(item.email) || item.invoices.isEmpty) return false;
      if (item.invoices.length > 25) return false;
      return item.invoices.every(
        (invoice) => !_isDelivered(invoice) && !_isInProgress(invoice),
      );
    }).toList(growable: false);
    if (prepared.isEmpty) {
      setState(() {
        _error = _isSpanish
            ? 'Los envíos seleccionados ya no están disponibles. Actualiza la lista e inténtalo de nuevo.'
            : 'The selected emails are no longer available. Refresh the list and try again.';
      });
      return;
    }

    final operationProgressNotifier = _progressNotifier;
    var progress = _InvoiceSendBatchProgress(
      stage: _InvoiceSendStage.preparing,
      totalEmails: prepared.length,
      totalInvoices: prepared.fold(
        0,
        (sum, item) => sum + item.invoices.length,
      ),
      jobStatuses: {
        for (final item in prepared)
          item.clientId: _InvoiceSendJobStatus.queued,
      },
    );
    _publishSendProgress(progress, operationProgressNotifier);
    if (mounted) setState(() => _error = null);
    progress = progress.copyWith(stage: _InvoiceSendStage.validating);
    _publishSendProgress(progress, operationProgressNotifier);
    progress = progress.copyWith(stage: _InvoiceSendStage.attachments);
    _publishSendProgress(progress, operationProgressNotifier);
    progress = progress.copyWith(stage: _InvoiceSendStage.sending);
    _publishSendProgress(progress, operationProgressNotifier);

    var sentCount = 0;
    final failures = <String>[];
    final failedClientIds = <String>{};
    final successfulClientIds = <String>{};
    final mailDomain = context.read<MailDomain>();
    for (final item in prepared) {
      progress = progress.copyWith(
        jobStatuses: {
          ...progress.jobStatuses,
          item.clientId: _InvoiceSendJobStatus.preparing,
        },
      );
      _publishSendProgress(progress, operationProgressNotifier);
      if (!_isValidEmail(item.email)) {
        final error = _isSpanish ? 'correo no válido' : 'invalid email';
        failures.add('${item.clientName}: $error');
        failedClientIds.add(item.clientId);
        progress = _terminalProgress(
          progress,
          item.clientId,
          success: false,
          error: error,
        );
        _publishSendProgress(progress, operationProgressNotifier);
        continue;
      }
      if (item.request.invoiceIds.length > 25) {
        final error = _isSpanish ? 'demasiadas facturas' : 'too many invoices';
        failures.add('${item.clientName}: $error');
        failedClientIds.add(item.clientId);
        progress = _terminalProgress(
          progress,
          item.clientId,
          success: false,
          error: error,
        );
        _publishSendProgress(progress, operationProgressNotifier);
        continue;
      }
      progress = progress.copyWith(
        jobStatuses: {
          ...progress.jobStatuses,
          item.clientId: _InvoiceSendJobStatus.sending,
        },
      );
      _publishSendProgress(progress, operationProgressNotifier);
      try {
        await mailDomain.sendMessage(item.request);
        sentCount++;
        successfulClientIds.add(item.clientId);
        progress = _terminalProgress(
          progress,
          item.clientId,
          success: true,
        );
        _publishSendProgress(progress, operationProgressNotifier);
      } catch (error) {
        failures.add('${item.clientName}: $error');
        failedClientIds.add(item.clientId);
        progress = _terminalProgress(
          progress,
          item.clientId,
          success: false,
          error: error.toString(),
        );
        _publishSendProgress(progress, operationProgressNotifier);
      }
    }

    progress = progress.copyWith(
      stage: failures.isEmpty
          ? _InvoiceSendStage.completed
          : sentCount > 0
              ? _InvoiceSendStage.completedWithIssues
              : _InvoiceSendStage.failed,
    );
    _publishSendProgress(progress, operationProgressNotifier);

    String? refreshError;
    try {
      await widget.onRefresh();
    } catch (error) {
      refreshError = error.toString();
    }
    if (!mounted) return;
    setState(() {
      _selectedClientIds.clear();
      _localFailedClientIds
        ..removeAll(successfulClientIds)
        ..addAll(failedClientIds);
      if (failures.isNotEmpty) {
        _tab = 2;
        _page = 0;
        _error = failures.join('\n');
      } else if (refreshError != null) {
        _error = _isSpanish
            ? 'Los envíos terminaron, pero no se pudo actualizar la lista: $refreshError'
            : 'Sending finished, but the list could not be refreshed: $refreshError';
      }
    });
    ScaffoldMessenger.of(context).showSnackBar(SnackBar(
      content: Text(_isSpanish
          ? 'Envíos completados: $sentCount · Errores: ${failures.length}'
          : 'Emails sent: $sentCount · Errors: ${failures.length}'),
    ));
  }

  Future<void> _showSenderDetails() async {
    final sender = _senderLabel;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(_isSpanish ? 'Correo remitente' : 'Sender email'),
        content: sender == null
            ? Text(_accountError != null
                ? (_isSpanish
                    ? 'No se pudo cargar la configuración del remitente.'
                    : 'The sender configuration could not be loaded.')
                : (_isSpanish
                    ? 'El correo del negocio no está configurado correctamente.'
                    : 'The business email is not configured correctly.'))
            : SelectableText(sender),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(_isSpanish ? 'Cerrar' : 'Close'),
          ),
        ],
      ),
    );
  }

  Future<void> _showEmailPreview(
      GroupClient client, List<Invoice> invoices) async {
    final message = _messageFor(client, invoices);
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(_isSpanish ? 'Vista previa del correo' : 'Email preview'),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 560),
          child: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SelectableText(
                    '${_isSpanish ? 'Para' : 'To'}: ${_clientEmail(client)}'),
                const SizedBox(height: 4),
                SelectableText(
                    '${_isSpanish ? 'Asunto' : 'Subject'}: ${message.subject}'),
                const Divider(height: 24),
                if (message.html != null)
                  HtmlWidget(message.html!)
                else
                  SelectableText(message.text ?? ''),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: Text(_isSpanish ? 'Cerrar' : 'Close'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final groups = _groupedInvoices;
    final clientsById = {
      for (final client in widget.clients) client.id: client,
    };
    final pendingClientIds = groups.keys
        .where((id) => groups[id]!.any((invoice) => !_isDelivered(invoice)))
        .toSet();

    bool needsAttention(String id) {
      final invoices = groups[id]!
          .where((invoice) => !_isDelivered(invoice))
          .toList(growable: false);
      if (invoices.isEmpty) return false;
      final client = clientsById[id];
      final email = client == null ? '' : _clientEmail(client);
      return _localFailedClientIds.contains(id) ||
          invoices.any(_hasDeliveryError) ||
          !_isValidEmail(email) ||
          invoices.length > 25;
    }

    final attentionClientIds = groups.keys.where(needsAttention).toSet();
    final eligibleIds = groups.keys.where((id) {
      final client = clientsById[id];
      final pending = _sendableInvoices(groups[id]!).length;
      final visibleInTab =
          _tab == 0 || (_tab == 2 && attentionClientIds.contains(id));
      return visibleInTab &&
          pending > 0 &&
          pending <= 25 &&
          client != null &&
          _isValidEmail(_clientEmail(client));
    }).toSet();
    final visibleIds = groups.keys.where((id) {
      final invoices = groups[id]!;
      final client = clientsById[id];
      final searchable =
          '${client?.name ?? ''} ${client == null ? '' : _clientEmail(client)} ${invoices.map((invoice) => invoice.invoiceNumber).join(' ')}'
              .toLowerCase();
      if (!searchable.contains(_search.trim().toLowerCase())) return false;
      return switch (_tab) {
        0 => invoices.any((invoice) => !_isDelivered(invoice)),
        1 => invoices.any(_isDelivered),
        _ => attentionClientIds.contains(id),
      };
    }).toList(growable: false);
    final pageCount =
        visibleIds.isEmpty ? 1 : (visibleIds.length / _pageSize).ceil();
    final currentPage = _page.clamp(0, pageCount - 1).toInt();
    final pagedIds = visibleIds
        .skip(currentPage * _pageSize)
        .take(_pageSize)
        .toList(growable: false);
    final pageEligibleIds = pagedIds.where(eligibleIds.contains).toSet();
    final allVisibleEligibleIds =
        visibleIds.where(eligibleIds.contains).toSet();
    final selectedPageCount =
        pageEligibleIds.where(_selectedClientIds.contains).length;
    final allPageSelected = pageEligibleIds.isNotEmpty &&
        selectedPageCount == pageEligibleIds.length;
    final somePageSelected = selectedPageCount > 0 && !allPageSelected;
    final selectedCount = _selectedClientIds.where(eligibleIds.contains).length;
    final invoiceCount = _selectedClientIds
        .where(eligibleIds.contains)
        .fold<int>(
          0,
          (sum, id) =>
              sum + _sendableInvoices(groups[id] ?? const <Invoice>[]).length,
        );
    final pendingInvoices = groups.values
        .expand((items) => items)
        .where((invoice) => !_isDelivered(invoice))
        .length;

    void selectPage(bool selected) {
      setState(() {
        if (selected) {
          _selectedClientIds.addAll(pageEligibleIds);
        } else {
          _selectedClientIds.removeAll(pageEligibleIds);
        }
      });
    }

    Widget tabButton(int value, String label) {
      final selected = _tab == value;
      return InkWell(
        onTap: _sending ? null : () => _selectTab(value),
        borderRadius: BorderRadius.circular(4),
        child: Container(
          height: 36,
          padding: const EdgeInsets.symmetric(horizontal: 10),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            border: Border(
              bottom: BorderSide(
                color: selected ? cs.primary : Colors.transparent,
                width: 2,
              ),
            ),
          ),
          child: Text(
            label,
            style: t.bodySmall.copyWith(
              color: selected ? cs.primary : cs.onSurfaceVariant,
              fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
            ),
          ),
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 46,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 8, 2),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    _isSpanish ? 'Envíos de facturas' : 'Invoice sending',
                    style: t.titleLarge.copyWith(fontWeight: FontWeight.w800),
                  ),
                ),
                IconButton(
                  tooltip: l.refreshAction,
                  visualDensity: VisualDensity.compact,
                  onPressed: _sending
                      ? null
                      : () async {
                          await widget.onRefresh();
                          await Future.wait([
                            _loadTemplates(),
                            _loadMailAccount(),
                            _loadEmailFooter(),
                          ]);
                        },
                  icon: const Icon(Icons.refresh, size: 19),
                ),
                IconButton(
                  tooltip: _isSpanish
                      ? 'Configuración del remitente'
                      : 'Sender settings',
                  visualDensity: VisualDensity.compact,
                  onPressed: _showSenderDetails,
                  icon: const Icon(Icons.settings_outlined, size: 19),
                ),
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final width = (constraints.maxWidth - 16) / 3;
              return Wrap(
                spacing: 8,
                runSpacing: 6,
                children: [
                  SizedBox(
                    width: width,
                    child: _SummaryCard(
                      label: _isSpanish
                          ? 'Facturas pendientes'
                          : 'Pending invoices',
                      value: '$pendingInvoices',
                      icon: Icons.description_outlined,
                    ),
                  ),
                  SizedBox(
                    width: width,
                    child: _SummaryCard(
                      label: _isSpanish
                          ? 'Clientes pendientes'
                          : 'Pending customers',
                      value: '${pendingClientIds.length}',
                      icon: Icons.people_outline,
                    ),
                  ),
                  SizedBox(
                    width: width,
                    child: _SummaryCard(
                      label:
                          _isSpanish ? 'Requieren atención' : 'Needs attention',
                      value: '${attentionClientIds.length}',
                      icon: Icons.warning_amber_rounded,
                    ),
                  ),
                ],
              );
            },
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 0),
          child: Row(
            children: [
              Expanded(
                child: SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  child: Row(
                    children: [
                      tabButton(
                        0,
                        _isSpanish
                            ? 'Pendientes ($pendingInvoices)'
                            : 'Pending ($pendingInvoices)',
                      ),
                      tabButton(1, _isSpanish ? 'Historial' : 'History'),
                      tabButton(
                        2,
                        _isSpanish
                            ? 'Requieren atención (${attentionClientIds.length})'
                            : 'Needs attention (${attentionClientIds.length})',
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(width: 8),
              FilterChip(
                key: const ValueKey('invoice-send-attach-footer'),
                selected: _attachFooter && _emailFooter != null,
                onSelected: _sending || _loadingFooter || _footerLoadFailed
                    ? null
                    : (selected) {
                        if (_emailFooter == null) {
                          _openEmailFooterManager();
                          return;
                        }
                        setState(() => _attachFooter = selected);
                      },
                avatar: Icon(
                  Icons.attach_file_rounded,
                  size: 15,
                  color: _attachFooter && _emailFooter != null
                      ? cs.primary
                      : cs.onSurfaceVariant,
                ),
                label: Text(
                  _loadingFooter
                      ? (_isSpanish ? 'Pie…' : 'Footer…')
                      : _footerLoadFailed
                          ? (_isSpanish
                              ? 'Pie no disponible'
                              : 'Footer unavailable')
                          : _emailFooter == null
                              ? (_isSpanish ? 'Crear pie' : 'Create footer')
                              : _attachFooter
                                  ? (_isSpanish
                                      ? 'Pie adjunto'
                                      : 'Footer attached')
                                  : (_isSpanish
                                      ? 'Adjuntar pie'
                                      : 'Attach footer'),
                  style: t.caption.copyWith(fontWeight: FontWeight.w600),
                ),
                visualDensity: VisualDensity.compact,
                materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
              ),
              IconButton(
                key: const ValueKey('invoice-send-manage-footer'),
                tooltip: _emailFooter == null
                    ? (_isSpanish
                        ? 'Crear pie de correo'
                        : 'Create email footer')
                    : (_isSpanish
                        ? 'Ver o editar ${_emailFooter!.name}'
                        : 'View or edit ${_emailFooter!.name}'),
                visualDensity: VisualDensity.compact,
                onPressed: _sending || _loadingFooter || _footerLoadFailed
                    ? null
                    : _openEmailFooterManager,
                icon: const Icon(Icons.edit_note_rounded, size: 19),
              ),
              const SizedBox(width: 4),
              InkWell(
                onTap: _showSenderDetails,
                borderRadius: BorderRadius.circular(6),
                child: Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 6, vertical: 5),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        _senderLabel == null
                            ? Icons.warning_amber_rounded
                            : Icons.mail_outline,
                        size: 16,
                        color: _senderLabel == null
                            ? cs.error
                            : cs.onSurfaceVariant,
                      ),
                      const SizedBox(width: 5),
                      Text(
                        _loadingAccount
                            ? (_isSpanish ? 'Remitente…' : 'Sender…')
                            : _senderLabel == null
                                ? (_isSpanish
                                    ? 'Remitente sin configurar'
                                    : 'Sender not configured')
                                : (_isSpanish ? 'Remitente' : 'Sender'),
                        style: t.bodySmall.copyWith(
                          color: _senderLabel == null
                              ? cs.error
                              : cs.onSurfaceVariant,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 6, 16, 6),
          child: SizedBox(
            height: 38,
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    enabled: !_sending,
                    onChanged: (value) => setState(() {
                      _search = value;
                      _page = 0;
                    }),
                    style: t.bodySmall,
                    decoration: InputDecoration(
                      hintText: _isSpanish
                          ? 'Buscar cliente, correo o factura'
                          : 'Search customer, email or invoice',
                      prefixIcon: const Icon(Icons.search, size: 18),
                      isDense: true,
                      contentPadding:
                          const EdgeInsets.symmetric(horizontal: 10),
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                OutlinedButton.icon(
                  onPressed: _sending ? null : _selectDateRange,
                  icon: const Icon(Icons.calendar_month_outlined, size: 17),
                  label: Text(_selectedDateRangeLabel),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(0, 38),
                    padding: const EdgeInsets.symmetric(horizontal: 10),
                    visualDensity: VisualDensity.compact,
                  ),
                ),
                if (_startDate != null || _endDate != null)
                  IconButton(
                    tooltip: _isSpanish ? 'Quitar fecha' : 'Clear dates',
                    visualDensity: VisualDensity.compact,
                    onPressed: _sending
                        ? null
                        : () {
                            setState(() {
                              _startDate = null;
                              _endDate = null;
                              _page = 0;
                              _selectedClientIds.clear();
                            });
                            _loadTemplates();
                          },
                    icon: const Icon(Icons.close, size: 17),
                  ),
              ],
            ),
          ),
        ),
        if (_error != null)
          Container(
            margin: const EdgeInsets.fromLTRB(16, 0, 16, 5),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            color: cs.errorContainer,
            child: Text(
              _error!,
              style: t.bodySmall.copyWith(color: cs.onErrorContainer),
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
          ),
        if (_tab == 2)
          Container(
            margin: const EdgeInsets.fromLTRB(16, 0, 16, 5),
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
            color: cs.primary.withValues(alpha: .05),
            child: Text(
              _isSpanish
                  ? 'Corrige los avisos bloqueantes antes de seleccionar un cliente.'
                  : 'Resolve blocking warnings before selecting a customer.',
              style: t.caption.copyWith(color: cs.onSurfaceVariant),
            ),
          ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final wide = constraints.maxWidth >= 820;
              return Container(
                height: HexoraTableTokens.headingHeight,
                color: cs.primary.withValues(alpha: .045),
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Row(
                  children: [
                    if (_tab != 1)
                      SizedBox(
                        width: 88,
                        child: Row(
                          children: [
                            Tooltip(
                              message: _isSpanish
                                  ? 'Seleccionar clientes disponibles de esta página'
                                  : 'Select available customers on this page',
                              child: Checkbox(
                                key: const Key('invoice-sends-select-page'),
                                tristate: true,
                                value: allPageSelected
                                    ? true
                                    : somePageSelected
                                        ? null
                                        : false,
                                onChanged: pageEligibleIds.isEmpty
                                    ? null
                                    : (value) => selectPage(value == true),
                                visualDensity: VisualDensity.compact,
                              ),
                            ),
                            PopupMenuButton<String>(
                              tooltip: _isSpanish
                                  ? 'Opciones de selección'
                                  : 'Selection options',
                              padding: EdgeInsets.zero,
                              iconSize: 16,
                              constraints: const BoxConstraints(
                                minWidth: 32,
                                minHeight: 32,
                              ),
                              onSelected: (value) => setState(() {
                                if (value == 'page') {
                                  _selectedClientIds.addAll(pageEligibleIds);
                                } else if (value == 'all') {
                                  _selectedClientIds
                                      .addAll(allVisibleEligibleIds);
                                } else {
                                  _selectedClientIds
                                      .removeAll(allVisibleEligibleIds);
                                }
                              }),
                              itemBuilder: (_) => [
                                PopupMenuItem(
                                  value: 'page',
                                  child: Text(_isSpanish
                                      ? 'Seleccionar esta página'
                                      : 'Select this page'),
                                ),
                                PopupMenuItem(
                                  value: 'all',
                                  child: Text(_isSpanish
                                      ? 'Seleccionar todas las páginas'
                                      : 'Select all pages'),
                                ),
                                PopupMenuItem(
                                  value: 'clear',
                                  child: Text(_isSpanish
                                      ? 'Limpiar selección'
                                      : 'Clear selection'),
                                ),
                              ],
                            ),
                          ],
                        ),
                      )
                    else
                      const SizedBox(width: 40),
                    Expanded(
                      flex: 5,
                      child: Text(
                        _isSpanish
                            ? 'Cliente / Destinatario'
                            : 'Customer / Recipient',
                        style: t.caption.copyWith(fontWeight: FontWeight.w700),
                      ),
                    ),
                    if (wide) ...[
                      SizedBox(
                        width: 90,
                        child: Text(
                          _isSpanish ? 'Facturas' : 'Invoices',
                          style:
                              t.caption.copyWith(fontWeight: FontWeight.w700),
                        ),
                      ),
                      SizedBox(
                        width: 130,
                        child: Text(
                          _isSpanish ? 'Total' : 'Total',
                          textAlign: TextAlign.end,
                          style:
                              t.caption.copyWith(fontWeight: FontWeight.w700),
                        ),
                      ),
                      const SizedBox(width: 20),
                      SizedBox(
                        width: 150,
                        child: Text(
                          _isSpanish ? 'Estado' : 'Status',
                          style:
                              t.caption.copyWith(fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                    const SizedBox(width: 40),
                  ],
                ),
              );
            },
          ),
        ),
        Expanded(
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: 16),
            color: cs.primary.withValues(alpha: .025),
            child: _loadingTemplates
                ? const Center(child: CircularProgressIndicator())
                : visibleIds.isEmpty
                    ? Center(
                        child: Text(
                          _tab == 0
                              ? (_isSpanish
                                  ? 'No hay facturas pendientes en este periodo.'
                                  : 'No pending invoices in this date range.')
                              : (_isSpanish
                                  ? 'No hay envíos en esta sección.'
                                  : 'No emails in this section.'),
                        ),
                      )
                    : ListView.builder(
                        padding: EdgeInsets.zero,
                        itemCount: pagedIds.length,
                        itemBuilder: (context, index) {
                          final clientId = pagedIds[index];
                          final invoices = groups[clientId]!
                              .where((invoice) => switch (_tab) {
                                    0 => !_isDelivered(invoice),
                                    1 => _isDelivered(invoice),
                                    _ => !_isDelivered(invoice),
                                  })
                              .toList(growable: false);
                          final client = clientsById[clientId];
                          final name = client?.name ??
                              invoices.first.clientName ??
                              (_isSpanish ? 'Cliente' : 'Customer');
                          final email =
                              client == null ? '' : _clientEmail(client);
                          final emailValid = _isValidEmail(email);
                          final selectable =
                              eligibleIds.contains(clientId) && _tab != 1;
                          final selected = selectable &&
                              _selectedClientIds.contains(clientId);
                          final expanded = _expandedClients.contains(clientId);
                          final failed =
                              _localFailedClientIds.contains(clientId) ||
                                  invoices.any(_hasDeliveryError);
                          final inProgress = invoices.any((invoice) {
                            final status =
                                (invoice.deliveryStatus ?? '').toLowerCase();
                            return status == 'sending' ||
                                status == 'queued' ||
                                status == 'in_progress' ||
                                status == 'processing';
                          });
                          final confirmed = invoices.every((invoice) =>
                              (invoice.deliveryStatus ?? '').toLowerCase() ==
                              'confirmed_delivered');
                          var statusLabel = _tab == 1
                              ? (confirmed
                                  ? (_isSpanish
                                      ? 'Entrega confirmada'
                                      : 'Delivery confirmed')
                                  : (_isSpanish ? 'Enviado' : 'Sent'))
                              : !emailValid
                                  ? (_isSpanish ? 'Sin correo' : 'No email')
                                  : invoices.length > 25
                                      ? (_isSpanish
                                          ? 'Dividir envío'
                                          : 'Split sending')
                                      : inProgress
                                          ? (_isSpanish
                                              ? 'En proceso'
                                              : 'In progress')
                                          : failed
                                              ? (_isSpanish
                                                  ? 'Error de envío'
                                                  : 'Sending error')
                                              : (_isSpanish
                                                  ? 'Preparado'
                                                  : 'Ready');
                          var statusColor = _tab == 1
                              ? (confirmed
                                  ? Colors.green.shade700
                                  : cs.onSurfaceVariant)
                              : !emailValid || invoices.length > 25
                                  ? Colors.orange.shade800
                                  : failed
                                      ? cs.error
                                      : inProgress
                                          ? cs.onSurfaceVariant
                                          : Colors.green.shade700;
                          var statusIcon = _tab == 1
                              ? (confirmed
                                  ? Icons.verified_outlined
                                  : Icons.outbox_outlined)
                              : !emailValid || invoices.length > 25
                                  ? Icons.warning_amber_rounded
                                  : failed
                                      ? Icons.error_outline
                                      : Icons.check_circle_outline;
                          final batchStatus =
                              _sendProgress?.jobStatuses[clientId];
                          final rowIsActive =
                              batchStatus == _InvoiceSendJobStatus.preparing ||
                                  batchStatus == _InvoiceSendJobStatus.sending;
                          if (batchStatus != null && _tab != 1) {
                            switch (batchStatus) {
                              case _InvoiceSendJobStatus.queued:
                                statusLabel = _isSpanish ? 'En cola' : 'Queued';
                                statusColor = cs.onSurfaceVariant;
                                statusIcon = Icons.schedule_rounded;
                              case _InvoiceSendJobStatus.preparing:
                                statusLabel =
                                    _isSpanish ? 'Preparando' : 'Preparing';
                                statusColor = cs.primary;
                                statusIcon = Icons.attach_file_rounded;
                              case _InvoiceSendJobStatus.sending:
                                statusLabel =
                                    _isSpanish ? 'Enviando' : 'Sending';
                                statusColor = cs.primary;
                                statusIcon = Icons.outgoing_mail;
                              case _InvoiceSendJobStatus.sent:
                                statusLabel = _isSpanish ? 'Enviado' : 'Sent';
                                statusColor = Colors.green.shade700;
                                statusIcon = Icons.check_circle_outline;
                              case _InvoiceSendJobStatus.failed:
                                statusLabel = _isSpanish
                                    ? 'Error de envío'
                                    : 'Sending error';
                                statusColor = cs.error;
                                statusIcon = Icons.error_outline;
                            }
                          }
                          final template =
                              _tab == 1 ? null : _matchingTemplate(invoices);

                          return LayoutBuilder(
                            builder: (context, constraints) {
                              final wide = constraints.maxWidth >= 820;
                              return Column(
                                children: [
                                  HexoraListRow(
                                    selected: selected,
                                    minHeight: 54,
                                    verticalPadding: 2,
                                    onTap: () => setState(() {
                                      expanded
                                          ? _expandedClients.remove(clientId)
                                          : _expandedClients.add(clientId);
                                    }),
                                    child: Row(
                                      children: [
                                        if (_tab != 1)
                                          SizedBox(
                                            width: 88,
                                            child: Checkbox(
                                              value: selected,
                                              visualDensity:
                                                  VisualDensity.compact,
                                              onChanged: selectable && !_sending
                                                  ? (value) => setState(() {
                                                        value == true
                                                            ? _selectedClientIds
                                                                .add(clientId)
                                                            : _selectedClientIds
                                                                .remove(
                                                                    clientId);
                                                      })
                                                  : null,
                                            ),
                                          )
                                        else
                                          const SizedBox(width: 40),
                                        Expanded(
                                          flex: 5,
                                          child: Column(
                                            mainAxisSize: MainAxisSize.min,
                                            crossAxisAlignment:
                                                CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                name,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: t.bodyMedium.copyWith(
                                                  fontWeight: FontWeight.w700,
                                                ),
                                              ),
                                              const SizedBox(height: 1),
                                              Text(
                                                email.isEmpty
                                                    ? (_isSpanish
                                                        ? 'Sin correo electrónico'
                                                        : 'No email address')
                                                    : email,
                                                maxLines: 1,
                                                overflow: TextOverflow.ellipsis,
                                                style: t.caption.copyWith(
                                                  color: emailValid || _tab == 1
                                                      ? cs.onSurfaceVariant
                                                      : Colors.orange.shade800,
                                                ),
                                              ),
                                              if (!wide)
                                                Text(
                                                  key: ValueKey(
                                                      'invoice-send-status-$clientId'),
                                                  '${invoices.length} · ${_formatAmount(invoices)} · $statusLabel',
                                                  maxLines: 1,
                                                  overflow:
                                                      TextOverflow.ellipsis,
                                                  style: t.caption.copyWith(
                                                    color: statusColor,
                                                  ),
                                                ),
                                            ],
                                          ),
                                        ),
                                        if (wide) ...[
                                          SizedBox(
                                            width: 90,
                                            child: Text(
                                              '${invoices.length}',
                                              style: t.bodySmall,
                                            ),
                                          ),
                                          SizedBox(
                                            width: 130,
                                            child: Text(
                                              _formatAmount(invoices),
                                              textAlign: TextAlign.end,
                                              style: t.bodySmall.copyWith(
                                                fontWeight: FontWeight.w600,
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 20),
                                          SizedBox(
                                            width: 150,
                                            child: Row(
                                              children: [
                                                if (inProgress || rowIsActive)
                                                  SizedBox(
                                                    width: 14,
                                                    height: 14,
                                                    child:
                                                        CircularProgressIndicator(
                                                      strokeWidth: 2,
                                                      color: statusColor,
                                                    ),
                                                  )
                                                else
                                                  Icon(
                                                    statusIcon,
                                                    size: 15,
                                                    color: statusColor,
                                                  ),
                                                const SizedBox(width: 5),
                                                Expanded(
                                                  child: Text(
                                                    key: ValueKey(
                                                        'invoice-send-status-$clientId'),
                                                    statusLabel,
                                                    maxLines: 1,
                                                    overflow:
                                                        TextOverflow.ellipsis,
                                                    style: t.caption.copyWith(
                                                      color: statusColor,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                        ],
                                        IconButton(
                                          tooltip: expanded
                                              ? (_isSpanish
                                                  ? 'Ocultar facturas'
                                                  : 'Hide invoices')
                                              : (_isSpanish
                                                  ? 'Ver facturas'
                                                  : 'View invoices'),
                                          visualDensity: VisualDensity.compact,
                                          onPressed: () => setState(() {
                                            expanded
                                                ? _expandedClients
                                                    .remove(clientId)
                                                : _expandedClients
                                                    .add(clientId);
                                          }),
                                          icon: Icon(
                                            expanded
                                                ? Icons.expand_less
                                                : Icons.expand_more,
                                            size: 19,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                  if (expanded)
                                    Container(
                                      color: selected
                                          ? cs.primaryContainer
                                              .withValues(alpha: .16)
                                          : cs.surface.withValues(alpha: .72),
                                      padding: const EdgeInsets.fromLTRB(
                                          74, 7, 12, 9),
                                      child: Column(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.stretch,
                                        children: [
                                          if (_tab != 1)
                                            Row(
                                              children: [
                                                Expanded(
                                                  child: Text(
                                                    template == null
                                                        ? (_isSpanish
                                                            ? 'Mensaje estándar de Hexora · ${invoices.length == 1 ? 'una factura' : 'varias facturas'}'
                                                            : 'Standard Hexora message · ${invoices.length == 1 ? 'single invoice' : 'multiple invoices'}')
                                                        : '${template['name'] ?? ''} · ${template['category'] ?? ''}',
                                                    style: t.caption.copyWith(
                                                      color:
                                                          cs.onSurfaceVariant,
                                                      fontWeight:
                                                          FontWeight.w600,
                                                    ),
                                                  ),
                                                ),
                                                if (client != null)
                                                  TextButton.icon(
                                                    onPressed: () =>
                                                        _showEmailPreview(
                                                            client, invoices),
                                                    icon: const Icon(
                                                        Icons
                                                            .visibility_outlined,
                                                        size: 15),
                                                    label: Text(_isSpanish
                                                        ? 'Vista previa'
                                                        : 'Preview'),
                                                    style: TextButton.styleFrom(
                                                      visualDensity:
                                                          VisualDensity.compact,
                                                      padding: const EdgeInsets
                                                          .symmetric(
                                                          horizontal: 8),
                                                    ),
                                                  ),
                                                if (!emailValid &&
                                                    client != null)
                                                  TextButton.icon(
                                                    onPressed: _sending
                                                        ? null
                                                        : () =>
                                                            widget.onEditClient(
                                                                client),
                                                    icon: const Icon(
                                                        Icons.edit_outlined,
                                                        size: 15),
                                                    label: Text(_isSpanish
                                                        ? 'Corregir correo'
                                                        : 'Correct email'),
                                                    style: TextButton.styleFrom(
                                                      visualDensity:
                                                          VisualDensity.compact,
                                                    ),
                                                  ),
                                              ],
                                            ),
                                          for (final invoice in invoices)
                                            Container(
                                              constraints: const BoxConstraints(
                                                  minHeight: 30),
                                              decoration: BoxDecoration(
                                                border: Border(
                                                  top: BorderSide(
                                                    color: cs.outlineVariant
                                                        .withValues(alpha: .18),
                                                    width: .5,
                                                  ),
                                                ),
                                              ),
                                              child: LayoutBuilder(
                                                builder: (context, details) {
                                                  final date = DateFormat.yMd(
                                                          _isSpanish
                                                              ? 'es_ES'
                                                              : 'en_US')
                                                      .format((invoice.issueDate ??
                                                              invoice
                                                                  .issuedAtResolved ??
                                                              DateTime.now())
                                                          .toLocal());
                                                  return Row(
                                                    children: [
                                                      const Icon(
                                                        Icons
                                                            .description_outlined,
                                                        size: 15,
                                                      ),
                                                      const SizedBox(width: 7),
                                                      Expanded(
                                                        child:
                                                            details.maxWidth <
                                                                    560
                                                                ? Column(
                                                                    mainAxisSize:
                                                                        MainAxisSize
                                                                            .min,
                                                                    crossAxisAlignment:
                                                                        CrossAxisAlignment
                                                                            .start,
                                                                    children: [
                                                                      Text(
                                                                        invoice
                                                                            .invoiceNumber,
                                                                        style: t
                                                                            .bodySmall,
                                                                      ),
                                                                      Text(
                                                                        date,
                                                                        style: t
                                                                            .caption
                                                                            .copyWith(
                                                                          color:
                                                                              cs.onSurfaceVariant,
                                                                        ),
                                                                      ),
                                                                    ],
                                                                  )
                                                                : Text(
                                                                    invoice
                                                                        .invoiceNumber,
                                                                    style: t
                                                                        .bodySmall,
                                                                  ),
                                                      ),
                                                      if (details.maxWidth >=
                                                          560) ...[
                                                        Text(
                                                          date,
                                                          style: t.caption
                                                              .copyWith(
                                                            color: cs
                                                                .onSurfaceVariant,
                                                          ),
                                                        ),
                                                        const SizedBox(
                                                            width: 18),
                                                      ],
                                                      Text(
                                                        _formatAmount(
                                                            [invoice]),
                                                        textAlign:
                                                            TextAlign.end,
                                                        style: t.bodySmall,
                                                      ),
                                                      const SizedBox(width: 10),
                                                      const Icon(
                                                        Icons
                                                            .picture_as_pdf_outlined,
                                                        size: 15,
                                                      ),
                                                      if (details.maxWidth >=
                                                          560) ...[
                                                        const SizedBox(
                                                            width: 4),
                                                        Text('PDF',
                                                            style: t.caption),
                                                      ],
                                                      if (invoice.deliveryChannel ==
                                                          'manual')
                                                        Tooltip(
                                                          message: _isSpanish
                                                              ? 'Envío registrado manualmente'
                                                              : 'Send recorded manually',
                                                          child: const Padding(
                                                            padding:
                                                                EdgeInsets.only(left: 8),
                                                            child: Icon(
                                                              Icons.person_outline,
                                                              size: 16,
                                                            ),
                                                          ),
                                                        ),
                                                      if (_tab != 1 &&
                                                          !_isDelivered(invoice))
                                                        IconButton(
                                                          key: ValueKey(
                                                              'invoice-mark-manual-${invoice.id}'),
                                                          tooltip: _isSpanish
                                                              ? 'Marcar como enviada manualmente'
                                                              : 'Mark as sent manually',
                                                          visualDensity:
                                                              VisualDensity.compact,
                                                          onPressed: _sending ||
                                                                  _markingManualInvoiceIds
                                                                      .contains(invoice.id)
                                                              ? null
                                                              : () =>
                                                                  _markInvoiceSentManually(
                                                                      invoice),
                                                          icon: const Icon(
                                                            Icons.task_alt,
                                                            size: 18,
                                                          ),
                                                        ),
                                                    ],
                                                  );
                                                },
                                              ),
                                            ),
                                        ],
                                      ),
                                    ),
                                ],
                              );
                            },
                          );
                        },
                      ),
          ),
        ),
        SizedBox(
          height: 38,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                Text(
                  '${currentPage + 1} / $pageCount',
                  style: t.bodySmall,
                ),
                IconButton(
                  tooltip: _isSpanish ? 'Página anterior' : 'Previous page',
                  visualDensity: VisualDensity.compact,
                  onPressed: currentPage == 0
                      ? null
                      : () => setState(() => _page = currentPage - 1),
                  icon: const Icon(Icons.chevron_left, size: 18),
                ),
                IconButton(
                  tooltip: _isSpanish ? 'Página siguiente' : 'Next page',
                  visualDensity: VisualDensity.compact,
                  onPressed: currentPage >= pageCount - 1
                      ? null
                      : () => setState(() => _page = currentPage + 1),
                  icon: const Icon(Icons.chevron_right, size: 18),
                ),
              ],
            ),
          ),
        ),
        if (_tab != 1)
          SafeArea(
            top: false,
            child: AnimatedSwitcher(
              duration: const Duration(milliseconds: 250),
              child: _sendProgress != null
                  ? _InvoiceSendProgressPanel(
                      key: const ValueKey('invoice-send-progress-panel'),
                      progress: _sendProgress!,
                      isSpanish: _isSpanish,
                      onViewHistory: () {
                        _progressNotifier.value = null;
                        setState(() {
                          _tab = 1;
                          _page = 0;
                        });
                      },
                      onReviewErrors: () {
                        _progressNotifier.value = null;
                        setState(() {
                          _tab = 2;
                          _page = 0;
                        });
                      },
                    )
                  : Container(
                      key: const ValueKey('invoice-send-selection-bar'),
                      height: 50,
                      padding: const EdgeInsets.symmetric(horizontal: 16),
                      decoration: BoxDecoration(
                        color: cs.surface,
                        border: Border(
                          top: BorderSide(
                            color: cs.outlineVariant.withValues(alpha: .45),
                          ),
                        ),
                      ),
                      child: Row(
                        children: [
                          Expanded(
                            child: Text(
                              selectedCount == 0
                                  ? (_isSpanish
                                      ? 'Selecciona clientes para continuar'
                                      : 'Select customers to continue')
                                  : (_isSpanish
                                      ? '$selectedCount clientes · $invoiceCount facturas'
                                      : '$selectedCount customers · $invoiceCount invoices'),
                              style: t.bodySmall,
                            ),
                          ),
                          FilledButton.icon(
                            onPressed: _sending ||
                                    _preparingSend ||
                                    selectedCount == 0 ||
                                    _loadingAccount ||
                                    _senderAddress == null ||
                                    _loadingTemplates ||
                                    _templateLoadFailed
                                ? null
                                : _sendSelected,
                            icon: _preparingSend
                                ? const SizedBox(
                                    width: 17,
                                    height: 17,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2),
                                  )
                                : const Icon(Icons.send_outlined, size: 17),
                            label: Text(
                              _preparingSend
                                  ? (_isSpanish ? 'Preparando…' : 'Preparing…')
                                  : _tab == 2
                                      ? (_isSpanish
                                          ? 'Revisar reintento'
                                          : 'Review retry')
                                      : (_isSpanish
                                          ? 'Revisar envío'
                                          : 'Review sending'),
                            ),
                            style: FilledButton.styleFrom(
                              minimumSize: const Size(0, 34),
                              visualDensity: VisualDensity.compact,
                            ),
                          ),
                        ],
                      ),
                    ),
            ),
          ),
      ],
    );
  }
}

class _InvoiceSendProgressPanel extends StatelessWidget {
  const _InvoiceSendProgressPanel({
    super.key,
    required this.progress,
    required this.isSpanish,
    required this.onViewHistory,
    required this.onReviewErrors,
  });

  final _InvoiceSendBatchProgress progress;
  final bool isSpanish;
  final VoidCallback onViewHistory;
  final VoidCallback onReviewErrors;

  String get _title => switch (progress.stage) {
        _InvoiceSendStage.preparing =>
          isSpanish ? 'Preparando envíos' : 'Preparing emails',
        _InvoiceSendStage.validating =>
          isSpanish ? 'Validando destinatarios' : 'Validating recipients',
        _InvoiceSendStage.attachments => isSpanish
            ? 'Preparando documentos adjuntos'
            : 'Preparing attachments',
        _InvoiceSendStage.sending =>
          isSpanish ? 'Enviando facturas…' : 'Sending invoices…',
        _InvoiceSendStage.completed =>
          isSpanish ? 'Envío completado' : 'Sending completed',
        _InvoiceSendStage.completedWithIssues =>
          isSpanish ? 'Completado con incidencias' : 'Completed with issues',
        _InvoiceSendStage.failed =>
          isSpanish ? 'Error de envío' : 'Sending failed',
      };

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final completed = !progress.isActive;
    final hasErrors = progress.failedEmails > 0;
    final color = completed
        ? hasErrors
            ? Colors.orange.shade800
            : Colors.green.shade700
        : cs.primary;
    final percent = (progress.fraction * 100).round();
    final processedLabel = isSpanish
        ? '${progress.processedEmails} de ${progress.totalEmails} '
            '${progress.totalEmails == 1 ? 'correo procesado' : 'correos procesados'}'
        : '${progress.processedEmails} of ${progress.totalEmails} '
            '${progress.totalEmails == 1 ? 'email processed' : 'emails processed'}';
    final invoicesLabel = isSpanish
        ? '${progress.totalInvoices} ${progress.totalInvoices == 1 ? 'factura' : 'facturas'}'
        : '${progress.totalInvoices} ${progress.totalInvoices == 1 ? 'invoice' : 'invoices'}';

    return Container(
      width: double.infinity,
      constraints: BoxConstraints(minHeight: completed ? 66 : 100),
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 9),
      decoration: BoxDecoration(
        color: cs.surface,
        border: Border(
          top: BorderSide(color: cs.outlineVariant.withValues(alpha: .55)),
        ),
      ),
      child: completed
          ? Row(
              children: [
                Icon(
                  hasErrors
                      ? Icons.warning_amber_rounded
                      : Icons.check_circle_rounded,
                  color: color,
                  size: 24,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _title,
                        style: t.bodyMedium.copyWith(
                          fontWeight: FontWeight.w800,
                          color: color,
                        ),
                      ),
                      Text(
                        hasErrors
                            ? (isSpanish
                                ? '${progress.successfulEmails} ${progress.successfulEmails == 1 ? 'correo enviado' : 'correos enviados'} · ${progress.failedEmails} ${progress.failedEmails == 1 ? 'error' : 'errores'}'
                                : '${progress.successfulEmails} ${progress.successfulEmails == 1 ? 'email sent' : 'emails sent'} · ${progress.failedEmails} ${progress.failedEmails == 1 ? 'error' : 'errors'}')
                            : (isSpanish
                                ? '${progress.successfulEmails} ${progress.successfulEmails == 1 ? 'correo enviado' : 'correos enviados'} · ${progress.totalInvoices} ${progress.totalInvoices == 1 ? 'factura adjunta' : 'facturas adjuntas'}'
                                : '${progress.successfulEmails} ${progress.successfulEmails == 1 ? 'email sent' : 'emails sent'} · ${progress.totalInvoices} ${progress.totalInvoices == 1 ? 'invoice attached' : 'invoices attached'}'),
                        style: t.bodySmall,
                      ),
                    ],
                  ),
                ),
                TextButton.icon(
                  onPressed: hasErrors ? onReviewErrors : onViewHistory,
                  icon: Icon(
                    hasErrors
                        ? Icons.error_outline_rounded
                        : Icons.history_rounded,
                    size: 17,
                  ),
                  label: Text(hasErrors
                      ? (isSpanish ? 'Revisar errores' : 'Review errors')
                      : (isSpanish ? 'Ver historial' : 'View history')),
                ),
              ],
            )
          : Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    TweenAnimationBuilder<double>(
                      tween: Tween(begin: .86, end: 1),
                      duration: const Duration(milliseconds: 320),
                      curve: Curves.easeOutBack,
                      builder: (context, scale, child) =>
                          Transform.scale(scale: scale, child: child),
                      child: Icon(Icons.outgoing_mail, color: color, size: 22),
                    ),
                    const SizedBox(width: 9),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _title,
                            style: t.bodyMedium.copyWith(
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          Text(
                            '$processedLabel · $invoicesLabel',
                            style: t.caption.copyWith(
                              color: cs.onSurfaceVariant,
                            ),
                          ),
                        ],
                      ),
                    ),
                    if (progress.stage == _InvoiceSendStage.sending)
                      Text(
                        '$percent%',
                        style: t.bodyMedium.copyWith(
                          color: color,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                TweenAnimationBuilder<double>(
                  tween: Tween(begin: 0, end: progress.fraction),
                  duration: const Duration(milliseconds: 280),
                  curve: Curves.easeOutCubic,
                  builder: (context, value, _) => LinearProgressIndicator(
                    minHeight: 5,
                    value: progress.stage == _InvoiceSendStage.sending
                        ? value
                        : null,
                    color: color,
                    backgroundColor: cs.primary.withValues(alpha: .12),
                    borderRadius: BorderRadius.circular(99),
                  ),
                ),
                const SizedBox(height: 5),
                Row(
                  children: [
                    _ProgressMetric(
                      color: Colors.green.shade700,
                      label: isSpanish ? 'enviados' : 'sent',
                      value: progress.successfulEmails,
                    ),
                    const SizedBox(width: 14),
                    _ProgressMetric(
                      color: cs.onSurfaceVariant,
                      label: isSpanish ? 'pendientes' : 'pending',
                      value: progress.pendingEmails,
                    ),
                    const SizedBox(width: 14),
                    _ProgressMetric(
                      color: cs.error,
                      label: isSpanish ? 'errores' : 'errors',
                      value: progress.failedEmails,
                    ),
                  ],
                ),
              ],
            ),
    );
  }
}

class _ProgressMetric extends StatelessWidget {
  const _ProgressMetric({
    required this.color,
    required this.label,
    required this.value,
  });

  final Color color;
  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 6,
          height: 6,
          decoration: BoxDecoration(color: color, shape: BoxShape.circle),
        ),
        const SizedBox(width: 5),
        Text(
          '$value $label',
          style: t.caption.copyWith(color: color, fontWeight: FontWeight.w600),
        ),
      ],
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard(
      {required this.label, required this.value, required this.icon});
  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    return Card(
      margin: EdgeInsets.zero,
      elevation: 0,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
      child: SizedBox(
        height: 42,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10),
          child: Row(children: [
            Icon(icon, color: cs.primary, size: 18),
            const SizedBox(width: 8),
            Text(value,
                style: t.bodyMedium.copyWith(fontWeight: FontWeight.w800)),
            const SizedBox(width: 7),
            Expanded(
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
              ),
            ),
          ]),
        ),
      ),
    );
  }
}

class _InvoiceEmailFooter {
  const _InvoiceEmailFooter({
    required this.id,
    required this.name,
    required this.text,
    required this.html,
    required this.isSystemDefault,
  });

  factory _InvoiceEmailFooter.fromJson(Map<String, dynamic> json) {
    final id = (json['id'] ?? '').toString();
    return _InvoiceEmailFooter(
      id: id,
      name: (json['name'] ?? 'Email footer').toString(),
      text: json['text']?.toString(),
      html: json['html']?.toString(),
      isSystemDefault: json['isSystemDefault'] == true || id == 'system',
    );
  }

  final String id;
  final String name;
  final String? text;
  final String? html;
  final bool isSystemDefault;
}

class _InvoiceEmailFooterResult {
  const _InvoiceEmailFooterResult({
    required this.footer,
    required this.attached,
  });

  final _InvoiceEmailFooter? footer;
  final bool attached;
}

class _InvoiceEmailFooterDialog extends StatefulWidget {
  const _InvoiceEmailFooterDialog({
    required this.groupId,
    required this.initialFooter,
    required this.initiallyAttached,
    required this.isSpanish,
  });

  final String groupId;
  final _InvoiceEmailFooter? initialFooter;
  final bool initiallyAttached;
  final bool isSpanish;

  @override
  State<_InvoiceEmailFooterDialog> createState() =>
      _InvoiceEmailFooterDialogState();
}

class _InvoiceEmailFooterDialogState extends State<_InvoiceEmailFooterDialog> {
  late _InvoiceEmailFooter? _footer;
  late bool _attached;
  late bool _editing;
  late final TextEditingController _nameController;
  late final TextEditingController _textController;
  late final TextEditingController _htmlController;
  String? _previewHtml;
  String? _error;
  bool _loadingPreview = false;
  bool _saving = false;

  bool get _isSpanish => widget.isSpanish;

  String get _apiBase => ApiConstants.baseUrl.endsWith('/api')
      ? ApiConstants.baseUrl
      : '${ApiConstants.baseUrl}/api';

  @override
  void initState() {
    super.initState();
    _footer = widget.initialFooter;
    _attached = widget.initiallyAttached && _footer != null;
    _editing = _footer == null;
    final editableFooter = _footer?.isSystemDefault == false ? _footer : null;
    _nameController = TextEditingController(text: editableFooter?.name ?? '');
    _textController = TextEditingController(text: editableFooter?.text ?? '');
    _htmlController = TextEditingController(text: editableFooter?.html ?? '');
    if (_footer != null) _previewFooter(_footer!);
  }

  @override
  void dispose() {
    _nameController.dispose();
    _textController.dispose();
    _htmlController.dispose();
    super.dispose();
  }

  Future<void> _previewFooter(_InvoiceEmailFooter footer) async {
    setState(() {
      _loadingPreview = true;
      _error = null;
    });
    try {
      final response = await AuthenticatedHttpClient.post(
        Uri.parse('$_apiBase/mail/footers/preview'),
        body: jsonEncode({
          'groupId': widget.groupId,
          'text': footer.text,
          'html': footer.html,
        }),
      );
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
            response.body.isNotEmpty ? response.body : response.reasonPhrase);
      }
      final decoded = jsonDecode(response.body);
      if (!mounted) return;
      setState(() {
        _previewHtml = decoded is Map
            ? (decoded['previewHtml'] ?? decoded['html'])?.toString()
            : null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = error.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _loadingPreview = false);
    }
  }

  void _startEditing() {
    final footer = _footer;
    if (footer != null && !footer.isSystemDefault) {
      _nameController.text = footer.name;
      _textController.text = footer.text ?? '';
      _htmlController.text = footer.html ?? '';
    } else {
      _nameController.clear();
      _textController.clear();
      _htmlController.clear();
    }
    setState(() {
      _editing = true;
      _error = null;
    });
  }

  Future<void> _saveFooter() async {
    final name = _nameController.text.trim();
    final text = _textController.text.trim();
    final html = _htmlController.text.trim();
    if (name.isEmpty || (text.isEmpty && html.isEmpty)) {
      setState(() => _error = _isSpanish
          ? 'Escribe un nombre y el contenido del pie.'
          : 'Enter a name and footer content.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final canUpdate = _footer != null && !_footer!.isSystemDefault;
      final uri = canUpdate
          ? Uri.parse('$_apiBase/mail/footers/${_footer!.id}')
          : Uri.parse('$_apiBase/mail/footers');
      final body = jsonEncode({
        'groupId': widget.groupId,
        'name': name,
        'text': text.isEmpty ? null : text,
        'html': html.isEmpty ? null : html,
        'isDefault': true,
      });
      final response = canUpdate
          ? await AuthenticatedHttpClient.patch(uri, body: body)
          : await AuthenticatedHttpClient.post(uri, body: body);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(
            response.body.isNotEmpty ? response.body : response.reasonPhrase);
      }
      final decoded = jsonDecode(response.body);
      if (decoded is! Map) throw const FormatException('Invalid footer');
      final saved =
          _InvoiceEmailFooter.fromJson(Map<String, dynamic>.from(decoded));
      if (!mounted) return;
      setState(() {
        _footer = saved;
        _attached = true;
        _editing = false;
      });
      await _previewFooter(saved);
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = error.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  void _close() {
    Navigator.pop(
      context,
      _InvoiceEmailFooterResult(footer: _footer, attached: _attached),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final footer = _footer;
    return AlertDialog(
      title: Row(
        children: [
          const Icon(Icons.draw_outlined, size: 22),
          const SizedBox(width: 8),
          Expanded(
            child: Text(_isSpanish ? 'Pie de correo' : 'Email footer'),
          ),
          IconButton(
            tooltip: MaterialLocalizations.of(context).closeButtonLabel,
            onPressed: _saving ? null : _close,
            icon: const Icon(Icons.close_rounded),
          ),
        ],
      ),
      content: SizedBox(
        width: 680,
        child: SingleChildScrollView(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SwitchListTile.adaptive(
                key: const ValueKey('invoice-footer-attach-switch'),
                value: _attached,
                onChanged: footer == null
                    ? null
                    : (value) => setState(() => _attached = value),
                contentPadding: EdgeInsets.zero,
                secondary: const Icon(Icons.attach_file_rounded),
                title: Text(_isSpanish
                    ? 'Adjuntar este pie a los correos de facturas'
                    : 'Attach this footer to invoice emails'),
                subtitle: Text(_attached
                    ? (_isSpanish
                        ? 'Se añadirá al final de cada correo.'
                        : 'It will be added to the end of each email.')
                    : (_isSpanish
                        ? 'Los correos se enviarán sin pie.'
                        : 'Emails will be sent without a footer.')),
              ),
              const SizedBox(height: 8),
              if (_editing) ...[
                TextField(
                  controller: _nameController,
                  decoration: InputDecoration(
                    labelText: _isSpanish ? 'Nombre del pie' : 'Footer name',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _textController,
                  minLines: 3,
                  maxLines: 5,
                  decoration: InputDecoration(
                    labelText: _isSpanish ? 'Texto del pie' : 'Footer text',
                    helperText: _isSpanish
                        ? 'Se usa en correos de texto plano.'
                        : 'Used in plain-text emails.',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _htmlController,
                  minLines: 4,
                  maxLines: 8,
                  decoration: InputDecoration(
                    labelText: _isSpanish
                        ? 'HTML del pie (opcional)'
                        : 'Footer HTML (optional)',
                    helperText: _isSpanish
                        ? 'Si se añade, se usa en los correos con formato.'
                        : 'When provided, this is used in formatted emails.',
                  ),
                ),
              ] else ...[
                Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            footer?.name ??
                                (_isSpanish
                                    ? 'Sin pie configurado'
                                    : 'No footer configured'),
                            style: t.bodyMedium
                                .copyWith(fontWeight: FontWeight.w700),
                          ),
                          if (footer?.isSystemDefault == true)
                            Text(
                              _isSpanish
                                  ? 'Pie predeterminado del sistema'
                                  : 'System default footer',
                              style: t.bodySmall
                                  .copyWith(color: cs.onSurfaceVariant),
                            ),
                        ],
                      ),
                    ),
                    OutlinedButton.icon(
                      onPressed: _startEditing,
                      icon: Icon(
                        footer == null || footer.isSystemDefault
                            ? Icons.add_rounded
                            : Icons.edit_outlined,
                        size: 17,
                      ),
                      label: Text(footer == null || footer.isSystemDefault
                          ? (_isSpanish ? 'Crear pie' : 'Create footer')
                          : (_isSpanish ? 'Editar' : 'Edit')),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Container(
                  constraints:
                      const BoxConstraints(minHeight: 100, maxHeight: 280),
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest.withValues(alpha: .4),
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: _loadingPreview
                      ? const Center(child: CircularProgressIndicator())
                      : _previewHtml == null || _previewHtml!.trim().isEmpty
                          ? Center(
                              child: Text(
                                _isSpanish
                                    ? 'Crea un pie para verlo aquí.'
                                    : 'Create a footer to preview it here.',
                                style: t.bodySmall
                                    .copyWith(color: cs.onSurfaceVariant),
                              ),
                            )
                          : SingleChildScrollView(
                              child: HtmlWidget(_previewHtml!),
                            ),
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: 10),
                Text(_error!, style: t.bodySmall.copyWith(color: cs.error)),
              ],
            ],
          ),
        ),
      ),
      actions: [
        if (_editing && footer != null)
          TextButton(
            onPressed: _saving
                ? null
                : () => setState(() {
                      _editing = false;
                      _error = null;
                    }),
            child: Text(_isSpanish ? 'Cancelar edición' : 'Cancel editing'),
          ),
        if (_editing)
          FilledButton.icon(
            onPressed: _saving ? null : _saveFooter,
            icon: _saving
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.save_outlined, size: 17),
            label: Text(_isSpanish ? 'Guardar pie' : 'Save footer'),
          )
        else
          FilledButton(
            onPressed: _close,
            child: Text(_isSpanish ? 'Listo' : 'Done'),
          ),
      ],
    );
  }
}

enum _InvoiceSendStage {
  preparing,
  validating,
  attachments,
  sending,
  completed,
  completedWithIssues,
  failed,
}

enum _InvoiceSendJobStatus { queued, preparing, sending, sent, failed }

class _InvoiceSendBatchProgress {
  const _InvoiceSendBatchProgress({
    required this.stage,
    required this.totalEmails,
    required this.totalInvoices,
    this.processedEmails = 0,
    this.successfulEmails = 0,
    this.failedEmails = 0,
    this.jobStatuses = const {},
    this.errors = const {},
  });

  final _InvoiceSendStage stage;
  final int totalEmails;
  final int totalInvoices;
  final int processedEmails;
  final int successfulEmails;
  final int failedEmails;
  final Map<String, _InvoiceSendJobStatus> jobStatuses;
  final Map<String, String> errors;

  int get pendingEmails =>
      totalEmails > processedEmails ? totalEmails - processedEmails : 0;
  double get fraction => totalEmails == 0 ? 0 : processedEmails / totalEmails;
  bool get isActive => switch (stage) {
        _InvoiceSendStage.preparing ||
        _InvoiceSendStage.validating ||
        _InvoiceSendStage.attachments ||
        _InvoiceSendStage.sending =>
          true,
        _ => false,
      };

  _InvoiceSendBatchProgress copyWith({
    _InvoiceSendStage? stage,
    int? processedEmails,
    int? successfulEmails,
    int? failedEmails,
    Map<String, _InvoiceSendJobStatus>? jobStatuses,
    Map<String, String>? errors,
  }) =>
      _InvoiceSendBatchProgress(
        stage: stage ?? this.stage,
        totalEmails: totalEmails,
        totalInvoices: totalInvoices,
        processedEmails: processedEmails ?? this.processedEmails,
        successfulEmails: successfulEmails ?? this.successfulEmails,
        failedEmails: failedEmails ?? this.failedEmails,
        jobStatuses: jobStatuses ?? this.jobStatuses,
        errors: errors ?? this.errors,
      );
}

class _InvoiceSendMessage {
  const _InvoiceSendMessage({
    required this.name,
    required this.subject,
    required this.text,
    required this.html,
    required this.templateId,
  });

  final String name;
  final String subject;
  final String? text;
  final String? html;
  final String? templateId;
}

class _PreparedInvoiceSend {
  const _PreparedInvoiceSend({
    required this.clientId,
    required this.clientName,
    required this.email,
    required this.invoices,
    required this.message,
    required this.request,
  });

  final String clientId;
  final String clientName;
  final String email;
  final List<Invoice> invoices;
  final _InvoiceSendMessage message;
  final MailSendRequest request;
}

enum _ReviewFilter { all, single, multiple, attention }

/// Maximum width of the review dialog when the batch has a single email.
const double kInvoiceSendReviewSingleMaxWidth = 900;

/// Dialog content width from which several emails show the customer list
/// beside the preview instead of switching between them.
const double kInvoiceSendReviewSplitMinWidth = 820;

class _InvoiceSendReviewDialog extends StatefulWidget {
  const _InvoiceSendReviewDialog({
    required this.items,
    required this.sender,
    required this.footerHtml,
    required this.isSpanish,
    required this.onPreviewInvoice,
  });

  final List<_PreparedInvoiceSend> items;
  final String sender;
  final String? footerHtml;
  final bool isSpanish;
  final Future<void> Function(Invoice invoice) onPreviewInvoice;

  @override
  State<_InvoiceSendReviewDialog> createState() =>
      _InvoiceSendReviewDialogState();
}

class _InvoiceSendReviewDialogState extends State<_InvoiceSendReviewDialog> {
  late final Set<String> _includedIds;
  String? _selectedId;
  String _search = '';
  _ReviewFilter _filter = _ReviewFilter.all;
  bool _mobilePreview = false;
  bool _signatureExpanded = false;

  /// Whether the last layout showed the list beside the preview.
  bool _splitLayout = true;
  final ScrollController _previewScrollController = ScrollController();

  bool get _isSpanish => widget.isSpanish;

  @override
  void initState() {
    super.initState();
    _includedIds = widget.items
        .where((item) => _blockingReason(item) == null)
        .map((item) => item.clientId)
        .toSet();
    _selectedId = widget.items.firstOrNull?.clientId;
  }

  @override
  void dispose() {
    _previewScrollController.dispose();
    super.dispose();
  }

  void _selectPreview(String clientId) {
    setState(() {
      _selectedId = clientId;
      if (!_splitLayout) _mobilePreview = true;
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (_previewScrollController.hasClients) {
        _previewScrollController.jumpTo(0);
      }
    });
  }

  bool _isValidEmail(String value) =>
      RegExp(r'^[^\s@,]+@[^\s@,]+\.[^\s@,]+$').hasMatch(value.trim());

  String? _blockingReason(_PreparedInvoiceSend item) {
    if (!_isValidEmail(item.email)) {
      return _isSpanish ? 'Correo no válido' : 'Invalid email';
    }
    if (item.invoices.isEmpty) {
      return _isSpanish ? 'Sin archivos adjuntos' : 'No attachments';
    }
    if (item.invoices.length > 25) {
      return _isSpanish ? 'Requiere dividir el envío' : 'Sending must be split';
    }
    if (item.message.templateId == null) {
      return null; // The standard-message fallback is valid.
    }
    return null;
  }

  bool _matchesFilter(_PreparedInvoiceSend item) => switch (_filter) {
        _ReviewFilter.all => true,
        _ReviewFilter.single => item.invoices.length == 1,
        _ReviewFilter.multiple => item.invoices.length > 1,
        _ReviewFilter.attention => _blockingReason(item) != null,
      };

  List<_PreparedInvoiceSend> get _visibleItems {
    final query = _search.trim().toLowerCase();
    return widget.items.where((item) {
      if (!_matchesFilter(item)) return false;
      if (query.isEmpty) return true;
      final searchable = <String>[
        item.clientName,
        item.email,
        ...item.invoices.map((invoice) => invoice.invoiceNumber),
      ].join(' ').toLowerCase();
      return searchable.contains(query);
    }).toList(growable: false);
  }

  _PreparedInvoiceSend? get _selectedItem {
    for (final item in widget.items) {
      if (item.clientId == _selectedId) return item;
    }
    return widget.items.firstOrNull;
  }

  int get _includedInvoiceCount => widget.items
      .where((item) => _includedIds.contains(item.clientId))
      .fold(0, (sum, item) => sum + item.invoices.length);

  int get _attentionCount =>
      widget.items.where((item) => _blockingReason(item) != null).length;

  /// One prepared email gets a compact single-preview dialog; two or more
  /// keep the customer list beside the preview. Decided from the original
  /// batch, so excluding or filtering customers never changes the layout.
  bool get _singleEmail => widget.items.length == 1;

  Widget _header(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final title = _singleEmail
        ? (_isSpanish ? 'Revisar envío' : 'Review email')
        : (_isSpanish ? 'Revisar envíos' : 'Review sending');
    return Container(
      height: 52,
      padding: const EdgeInsets.fromLTRB(18, 4, 8, 4),
      decoration: BoxDecoration(
        color: cs.surface,
        border: Border(bottom: BorderSide(color: cs.outlineVariant)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              title,
              key: const ValueKey('invoice-send-review-title'),
              style: t.titleLarge.copyWith(fontWeight: FontWeight.w800),
              overflow: TextOverflow.ellipsis,
            ),
          ),
          IconButton(
            tooltip: MaterialLocalizations.of(context).closeButtonLabel,
            onPressed: () => Navigator.pop(context),
            icon: const Icon(Icons.close_rounded),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final media = MediaQuery.sizeOf(context);
    final narrow = media.width < 600;
    final inset = narrow
        ? const EdgeInsets.symmetric(horizontal: 8, vertical: 12)
        : const EdgeInsets.all(24);

    if (_singleEmail) {
      // Compact and centred: as wide as the email needs (up to 900 px) and
      // only as tall as its content, within the viewport.
      return Dialog(
        key: const ValueKey('invoice-send-review-single'),
        insetPadding: inset,
        backgroundColor: Theme.of(context).scaffoldBackgroundColor,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
        clipBehavior: Clip.antiAlias,
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxWidth: kInvoiceSendReviewSingleMaxWidth,
            maxHeight: media.height - inset.vertical,
          ),
          child: SizedBox(
            width: kInvoiceSendReviewSingleMaxWidth,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                _header(context),
                Flexible(child: _previewPanel(context)),
                _footer(context),
              ],
            ),
          ),
        ),
      );
    }

    return Dialog(
      key: const ValueKey('invoice-send-review-multiple'),
      insetPadding: narrow ? inset : const EdgeInsets.all(16),
      backgroundColor: Theme.of(context).scaffoldBackgroundColor,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
      clipBehavior: Clip.antiAlias,
      child: SizedBox(
        width: narrow ? media.width : media.width * .88,
        height: narrow ? media.height : media.height * .88,
        child: Column(
          children: [
            _header(context),
            _summaryBar(context),
            Expanded(
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final wide =
                      constraints.maxWidth >= kInvoiceSendReviewSplitMinWidth;
                  _splitLayout = wide;
                  if (!wide) {
                    return _mobilePreview
                        ? _previewPanel(context, showBack: true)
                        : _customerPanel(context);
                  }
                  return Row(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Expanded(
                        key: const ValueKey('invoice-send-review-list-panel'),
                        flex: 3,
                        child: _customerPanel(context),
                      ),
                      VerticalDivider(
                        width: 1,
                        thickness: 1,
                        color: cs.outlineVariant,
                      ),
                      Expanded(
                        key:
                            const ValueKey('invoice-send-review-preview-panel'),
                        flex: 7,
                        child: _previewPanel(context),
                      ),
                    ],
                  );
                },
              ),
            ),
            _footer(context),
          ],
        ),
      ),
    );
  }

  Widget _summaryBar(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final values = <(IconData, String)>[
      (
        Icons.mail_outline_rounded,
        _isSpanish
            ? _includedIds.length == 1
                ? '1 correo preparado'
                : '${_includedIds.length} correos preparados'
            : _includedIds.length == 1
                ? '1 email prepared'
                : '${_includedIds.length} emails prepared'
      ),
      (
        Icons.picture_as_pdf_outlined,
        _isSpanish
            ? _includedInvoiceCount == 1
                ? '1 factura adjunta'
                : '$_includedInvoiceCount facturas adjuntas'
            : _includedInvoiceCount == 1
                ? '1 invoice attached'
                : '$_includedInvoiceCount invoices attached'
      ),
      if (_attentionCount > 0)
        (
          Icons.warning_amber_rounded,
          _isSpanish
              ? '$_attentionCount requieren atención'
              : '$_attentionCount need attention'
        ),
    ];
    return Container(
      width: double.infinity,
      color: cs.primary.withValues(alpha: .055),
      padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 7),
      child: Wrap(
        spacing: 22,
        runSpacing: 6,
        children: values
            .map((value) => Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(value.$1, size: 16, color: cs.primary),
                    const SizedBox(width: 6),
                    Text(value.$2, style: t.bodySmall),
                  ],
                ))
            .toList(growable: false),
      ),
    );
  }

  Widget _filterBar(BuildContext context) {
    final t = AppTypography.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
      child: Row(
        children: [
          Expanded(
            child: SizedBox(
              height: 38,
              child: TextField(
                key: const ValueKey('invoice-send-review-search'),
                onChanged: (value) => setState(() => _search = value),
                style: t.bodySmall,
                decoration: InputDecoration(
                  hintText: _isSpanish
                      ? 'Buscar cliente, correo o factura'
                      : 'Search customer, email or invoice',
                  prefixIcon: const Icon(Icons.search_rounded, size: 18),
                  isDense: true,
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          PopupMenuButton<_ReviewFilter>(
            key: const ValueKey('invoice-send-review-filter'),
            tooltip: _isSpanish ? 'Filtrar envíos' : 'Filter emails',
            icon: Icon(Icons.filter_list_rounded,
                color: _filter == _ReviewFilter.all
                    ? null
                    : Theme.of(context).colorScheme.primary),
            onSelected: (value) => setState(() => _filter = value),
            itemBuilder: (_) => _ReviewFilter.values
                .map((value) => CheckedPopupMenuItem(
                    value: value,
                    checked: value == _filter,
                    child: Text(_filterLabel(value), style: t.bodySmall)))
                .toList(),
          ),
        ],
      ),
    );
  }

  String _filterLabel(_ReviewFilter filter) => switch (filter) {
        _ReviewFilter.all => _isSpanish ? 'Todos los envíos' : 'All emails',
        _ReviewFilter.single => _isSpanish ? 'Factura única' : 'Single invoice',
        _ReviewFilter.multiple =>
          _isSpanish ? 'Facturas múltiples' : 'Multiple invoices',
        _ReviewFilter.attention =>
          _isSpanish ? 'Requieren atención' : 'Need attention',
      };

  Widget _customerPanel(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final visible = _visibleItems;
    return ColoredBox(
      color: cs.primary.withValues(alpha: .025),
      child: Column(
        children: [
          _filterBar(context),
          Container(
            height: 32,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            alignment: Alignment.centerLeft,
            color: cs.primary.withValues(alpha: .04),
            child: Text(
              _isSpanish ? 'Cliente / Destinatario' : 'Customer / Recipient',
              style: t.caption.copyWith(fontWeight: FontWeight.w700),
            ),
          ),
          Expanded(
            child: visible.isEmpty
                ? Center(
                    child: Text(
                      _isSpanish
                          ? 'No hay envíos que coincidan.'
                          : 'No emails match these filters.',
                      style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
                    ),
                  )
                : ListView.separated(
                    itemCount: visible.length,
                    separatorBuilder: (_, __) => Divider(
                      height: 1,
                      color: cs.outlineVariant.withValues(alpha: .55),
                    ),
                    itemBuilder: (context, index) {
                      final item = visible[index];
                      final selected = item.clientId == _selectedId;
                      final included = _includedIds.contains(item.clientId);
                      final warning = _blockingReason(item);
                      return InkWell(
                        key: ValueKey('invoice-send-review-${item.clientId}'),
                        onTap: () => _selectPreview(item.clientId),
                        child: Container(
                          height: 52,
                          color: selected
                              ? cs.primary.withValues(alpha: .09)
                              : Colors.transparent,
                          padding: const EdgeInsets.only(right: 10),
                          child: Row(
                            children: [
                              Checkbox(
                                key: ValueKey(
                                    'invoice-send-include-${item.clientId}'),
                                value: included,
                                onChanged: warning != null
                                    ? null
                                    : (value) => setState(() {
                                          if (value == true) {
                                            _includedIds.add(item.clientId);
                                          } else {
                                            _includedIds.remove(item.clientId);
                                          }
                                        }),
                                visualDensity: VisualDensity.compact,
                              ),
                              Expanded(
                                child: Column(
                                  mainAxisAlignment: MainAxisAlignment.center,
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      item.clientName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: t.bodySmall.copyWith(
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                    Text(
                                      item.email,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: t.caption.copyWith(
                                        color: cs.onSurfaceVariant,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              Text(
                                '${item.invoices.length} PDF',
                                style: t.caption,
                              ),
                              const SizedBox(width: 8),
                              Icon(
                                warning == null
                                    ? Icons.check_circle_outline_rounded
                                    : Icons.warning_amber_rounded,
                                size: 17,
                                color: warning == null
                                    ? Colors.green.shade700
                                    : cs.error,
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }

  /// The one email preview, used by the single-email dialog, the split
  /// layout and the narrow list/preview switch alike.
  Widget _previewPanel(BuildContext context, {bool showBack = false}) {
    final item = _selectedItem;
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    if (item == null) return const SizedBox.shrink();
    final footer = widget.footerHtml?.trim();
    final showFooter = footer != null &&
        footer.isNotEmpty &&
        !(item.message.html?.contains(footer) ?? false);
    final blocking = _blockingReason(item);
    final ready = blocking == null;
    final readyColor = ready ? Colors.green.shade700 : cs.error;
    final muted = t.bodySmall.copyWith(color: cs.onSurfaceVariant);
    Map<String, String>? imageStyles(dynamic element) =>
        element.localName == 'img'
            ? {'max-width': '100%', 'height': 'auto'}
            : null;

    Widget metaRow(String key, String label, Widget value) => Padding(
          key: ValueKey('invoice-send-meta-$key'),
          padding: const EdgeInsets.symmetric(vertical: 3),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(width: 76, child: Text(label, style: muted)),
              Expanded(child: value),
            ],
          ),
        );

    final readiness = Container(
      key: const ValueKey('invoice-send-readiness'),
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: readyColor.withValues(alpha: .1),
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(mainAxisSize: MainAxisSize.min, children: [
        Icon(
          ready
              ? Icons.check_circle_outline_rounded
              : Icons.warning_amber_rounded,
          size: 14,
          color: readyColor,
        ),
        const SizedBox(width: 4),
        Text(
          blocking ?? (_isSpanish ? 'Listo para enviar' : 'Ready to send'),
          style: t.caption.copyWith(
            color: readyColor,
            fontWeight: FontWeight.w600,
          ),
        ),
      ]),
    );

    Widget? navigation;
    if (!_singleEmail && !showBack) {
      final index = widget.items.indexOf(item);
      navigation = Row(mainAxisSize: MainAxisSize.min, children: [
        IconButton(
          key: const ValueKey('invoice-send-review-previous'),
          tooltip: _isSpanish ? 'Anterior' : 'Previous',
          visualDensity: VisualDensity.compact,
          onPressed: index > 0
              ? () => _selectPreview(widget.items[index - 1].clientId)
              : null,
          icon: const Icon(Icons.chevron_left_rounded),
        ),
        Text('${index + 1} / ${widget.items.length}', style: t.caption),
        IconButton(
          key: const ValueKey('invoice-send-review-next'),
          tooltip: _isSpanish ? 'Siguiente' : 'Next',
          visualDensity: VisualDensity.compact,
          onPressed: index < widget.items.length - 1
              ? () => _selectPreview(widget.items[index + 1].clientId)
              : null,
          icon: const Icon(Icons.chevron_right_rounded),
        ),
      ]);
    }

    return ColoredBox(
      color: cs.surface,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (showBack || navigation != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(6, 4, 6, 0),
              child: Row(children: [
                if (showBack)
                  TextButton.icon(
                    onPressed: () => setState(() => _mobilePreview = false),
                    icon: const Icon(Icons.arrow_back_rounded, size: 18),
                    label: Text(
                        _isSpanish ? 'Volver a los envíos' : 'Back to emails'),
                  ),
                const Spacer(),
                if (navigation != null) navigation,
              ]),
            ),
          Flexible(
            child: SingleChildScrollView(
              key: ValueKey('invoice-send-preview-${item.clientId}'),
              controller: _previewScrollController,
              padding: const EdgeInsets.fromLTRB(20, 14, 20, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Subject first, with the readiness next to it.
                  Wrap(
                    spacing: 12,
                    runSpacing: 6,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      SelectableText(
                        item.message.subject,
                        key: const ValueKey('invoice-send-subject'),
                        style: t.bodyLarge.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      readiness,
                    ],
                  ),
                  const SizedBox(height: 10),
                  metaRow(
                    'from',
                    _isSpanish ? 'De' : 'From',
                    SelectableText(widget.sender, style: t.bodySmall),
                  ),
                  metaRow(
                    'to',
                    _isSpanish ? 'Para' : 'To',
                    SelectableText(
                      '${item.clientName} <${item.email}>',
                      style: t.bodySmall,
                    ),
                  ),
                  metaRow(
                    'template',
                    _isSpanish ? 'Plantilla' : 'Template',
                    Row(children: [
                      Icon(Icons.auto_awesome_outlined,
                          size: 14, color: cs.primary),
                      const SizedBox(width: 4),
                      Flexible(
                        child: Text(item.message.name, style: t.bodySmall),
                      ),
                    ]),
                  ),
                  const SizedBox(height: 12),
                  // Attachments stay above the message.
                  for (final invoice in item.invoices)
                    Container(
                      key: ValueKey('invoice-send-attachment-${invoice.id}'),
                      height: 36,
                      margin: const EdgeInsets.only(bottom: 4),
                      padding: const EdgeInsets.only(left: 10),
                      decoration: BoxDecoration(
                        color: cs.primary.withValues(alpha: .04),
                        borderRadius: BorderRadius.circular(6),
                      ),
                      child: Row(
                        children: [
                          Icon(Icons.picture_as_pdf_outlined,
                              size: 16, color: cs.primary),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              invoice.invoiceNumber.trim().isEmpty
                                  ? '${invoice.id}.pdf'
                                  : invoice.invoiceNumber,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: t.bodySmall,
                            ),
                          ),
                          IconButton(
                            tooltip: _isSpanish
                                ? 'Vista previa del PDF'
                                : 'Preview PDF',
                            onPressed: () => widget.onPreviewInvoice(invoice),
                            visualDensity: VisualDensity.compact,
                            icon:
                                const Icon(Icons.open_in_new_rounded, size: 16),
                          ),
                        ],
                      ),
                    ),
                  const SizedBox(height: 8),
                  Divider(height: 1, color: cs.outlineVariant),
                  const SizedBox(height: 14),
                  item.message.html != null
                      ? HtmlWidget(
                          item.message.html!,
                          customStylesBuilder: imageStyles,
                        )
                      : SelectableText(item.message.text ?? ''),
                  // Collapsing only affects this preview; the signature is
                  // always added to the outgoing email.
                  if (showFooter) ...[
                    const SizedBox(height: 12),
                    Theme(
                      data: Theme.of(context)
                          .copyWith(dividerColor: Colors.transparent),
                      child: ExpansionTile(
                        key: const ValueKey('invoice-send-business-signature'),
                        initiallyExpanded: _signatureExpanded,
                        onExpansionChanged: (value) =>
                            setState(() => _signatureExpanded = value),
                        dense: true,
                        tilePadding: EdgeInsets.zero,
                        childrenPadding:
                            const EdgeInsets.only(left: 4, bottom: 8),
                        leading: Icon(Icons.draw_outlined,
                            size: 18, color: cs.onSurfaceVariant),
                        title: Text(
                          _isSpanish
                              ? 'Firma del negocio'
                              : 'Business signature',
                          style: t.bodySmall,
                        ),
                        subtitle: Text(
                          _isSpanish
                              ? 'Se incluirá automáticamente'
                              : 'Included automatically',
                          style: t.caption.copyWith(color: cs.onSurfaceVariant),
                        ),
                        children: [
                          HtmlWidget(footer, customStylesBuilder: imageStyles),
                        ],
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _footer(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final count = _includedIds.length;
    final sendLabel = _singleEmail
        ? (_isSpanish ? 'Enviar correo' : 'Send email')
        : _isSpanish
            ? count == 1
                ? 'Enviar 1 correo'
                : 'Enviar $count correos'
            : count == 1
                ? 'Send 1 email'
                : 'Send $count emails';
    final totalsLabel = _isSpanish
        ? '${count == 1 ? '1 correo' : '$count correos'} · '
            '${_includedInvoiceCount == 1 ? '1 factura' : '$_includedInvoiceCount facturas'}'
        : '${count == 1 ? '1 email' : '$count emails'} · '
            '${_includedInvoiceCount == 1 ? '1 invoice' : '$_includedInvoiceCount invoices'}';
    return Container(
      width: double.infinity,
      constraints: const BoxConstraints(minHeight: 56),
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      decoration: BoxDecoration(
        color: cs.surface,
        border: Border(top: BorderSide(color: cs.outlineVariant)),
      ),
      child: Wrap(
        alignment: WrapAlignment.spaceBetween,
        crossAxisAlignment: WrapCrossAlignment.center,
        runSpacing: 6,
        spacing: 12,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 8),
            child: Text(
              totalsLabel,
              key: const ValueKey('invoice-send-review-totals'),
              style: t.bodySmall.copyWith(fontWeight: FontWeight.w600),
            ),
          ),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              TextButton(
                onPressed: () => Navigator.pop(context),
                child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
              ),
              const SizedBox(width: 6),
              FilledButton.icon(
                key: const ValueKey('invoice-send-review-confirm'),
                onPressed: count == 0
                    ? null
                    : () =>
                        Navigator.pop(context, Set<String>.from(_includedIds)),
                icon: const Icon(Icons.send_rounded, size: 17),
                label: Text(sendLabel),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
