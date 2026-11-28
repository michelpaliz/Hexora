import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_widget_from_html/flutter_widget_from_html.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/config/api_constants.dart';
import 'package:hexora/services/mail/domain/mail_domain.dart';
import 'package:hexora/services/mail/models/mail_requests.dart';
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
  List<Map<String, dynamic>> _templates = const [];
  Map<String, dynamic>? _mailAccount;
  final Set<String> _selectedClientIds = <String>{};
  final Set<String> _localFailedClientIds = <String>{};
  bool _loadingTemplates = true;
  bool _templateLoadFailed = false;
  bool _loadingAccount = true;
  bool _sending = false;
  String? _error;
  String? _accountError;
  DateTime? _startDate;
  DateTime? _endDate;
  int _tab = 0;
  int _page = 0;
  static const int _pageSize = 20;
  int _templateLoadGeneration = 0;
  int _accountLoadGeneration = 0;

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
      _startDate = DateTime(range.start.year, range.start.month, range.start.day);
      _endDate = DateTime(range.end.year, range.end.month, range.end.day);
      _page = 0;
      _selectedClientIds.clear();
    });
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
    context.read<MailDomain>().setGroupScope(widget.groupId);
    _loadTemplates();
    _loadMailAccount();
  }

  @override
  void didUpdateWidget(covariant InvoiceSendsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.groupId == widget.groupId) return;
    context.read<MailDomain>().setGroupScope(widget.groupId);
    _selectedClientIds.clear();
    _localFailedClientIds.clear();
    _templates = const [];
    _mailAccount = null;
    _accountError = null;
    _startDate = null;
    _endDate = null;
    _tab = 0;
    _loadTemplates();
    _loadMailAccount();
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
        throw Exception(response.body.isNotEmpty
            ? response.body
            : response.reasonPhrase);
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

  Uri get _templatesUri {
    final base = ApiConstants.baseUrl.endsWith('/api')
        ? ApiConstants.baseUrl
        : '${ApiConstants.baseUrl}/api';
    return Uri.parse('$base/mail/templates')
        .replace(queryParameters: {'groupId': widget.groupId});
  }

  Future<void> _loadTemplates() async {
    final generation = ++_templateLoadGeneration;
    setState(() {
      _loadingTemplates = true;
      _templateLoadFailed = false;
      _error = null;
    });
    try {
      final response = await AuthenticatedHttpClient.get(_templatesUri);
      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw Exception(response.body.isNotEmpty
            ? response.body
            : response.reasonPhrase);
      }
      final decoded = jsonDecode(response.body);
      final rows = decoded is Map ? decoded['items'] : decoded;
      if (!mounted || generation != _templateLoadGeneration) return;
      setState(() {
        _templates = rows is List
            ? rows
                .whereType<Map>()
                .map((row) => row.cast<String, dynamic>())
                .toList(growable: false)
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

  String _categoryForCount(int count) =>
      'invoice_${count == 1 ? 'single' : 'multiple'}';

  Set<String> _documentLocales(List<Invoice> invoices) => invoices
        .map((invoice) => invoice.documentLanguage?.trim().toLowerCase())
        .where((language) => language == 'en' || language == 'es')
        .cast<String>()
        .toSet();

  String _documentLocale(List<Invoice> invoices) {
    final languages = _documentLocales(invoices);
    return languages.length == 1 ? languages.first : (_isSpanish ? 'es' : 'en');
  }

  Map<String, dynamic>? _matchingTemplate(List<Invoice> invoices) {
    final category = _categoryForCount(invoices.length);
    final locales = _documentLocales(invoices);
    if (locales.length == 1) {
      final locale = locales.first;
      for (final template in _templates) {
        if (template['category']?.toString() == category &&
            template['locale']?.toString() == locale &&
            template['isDefault'] == true) {
          return template;
        }
      }
    }
    for (final template in _templates) {
      final templateLocale = template['locale']?.toString().trim() ?? '';
      if (template['category']?.toString() == category &&
          templateLocale.isEmpty && template['isDefault'] == true) {
        return template;
      }
    }
    return null;
  }

  Map<String, String> _templateVars(GroupClient client, List<Invoice> invoices) => {
        'clientName': client.name,
        'invoiceNumbers': invoices.map((invoice) => invoice.invoiceNumber).join(', '),
        'invoiceCount': invoices.length.toString(),
      };

  String _renderMessage(String value, Map<String, String> vars) =>
      value.replaceAllMapped(RegExp(r'{{\s*([A-Za-z0-9_]+)\s*}}'), (match) =>
          vars[match.group(1)] ?? match.group(0)!);

  ({String name, String subject, String? text, String? html, String? templateId})
      _messageFor(GroupClient client, List<Invoice> invoices) {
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
    return (
      name: templateName.isEmpty
          ? (_isSpanish ? 'Mensaje estándar de factura' : 'Standard invoice message')
          : templateName,
      subject: _renderMessage(rawSubject.isEmpty ? fallbackSubject : rawSubject, vars),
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

  String _emailStatus(GroupClient? client, String email, {required bool history}) {
    if (client == null) {
      return _isSpanish
          ? (history ? 'Cliente no vinculado' : 'No se puede enviar: cliente no vinculado')
          : (history ? 'Customer not linked' : 'Cannot send: customer is not linked');
    }
    if (email.isEmpty) {
      return _isSpanish
          ? (history ? 'Correo electrónico no configurado' : 'No se puede enviar: falta el correo electrónico')
          : (history ? 'Email not configured' : 'Cannot send: email address missing');
    }
    if (!_isValidEmail(email)) {
      return _isSpanish
          ? (history ? 'Correo electrónico no válido: $email' : 'No se puede enviar: correo no válido ($email)')
          : (history ? 'Invalid email address: $email' : 'Cannot send: invalid email address ($email)');
    }
    return email;
  }

  bool _isValidEmail(String value) =>
      RegExp(r'^[^\s@,]+@[^\s@,]+\.[^\s@,]+$').hasMatch(value.trim());

  bool _isDelivered(Invoice invoice) {
    final status = (invoice.deliveryStatus ?? '').toLowerCase();
    return status == 'sent' || status == 'delivered' || status == 'confirmed_delivered';
  }

  bool _hasDeliveryError(Invoice invoice) {
    final status = (invoice.deliveryStatus ?? '').toLowerCase();
    return (invoice.deliveryError ?? '').trim().isNotEmpty ||
        status == 'failed' || status == 'error';
  }

  List<Invoice> _sendableInvoices(List<Invoice> invoices) => invoices
      .where((invoice) => !_isDelivered(invoice))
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

  Future<void> _sendSelected() async {
    final groups = _groupedInvoices;
    final clientsById = {for (final client in widget.clients) client.id: client};
    final selected = _selectedClientIds
        .map((id) => MapEntry(
              id,
              _sendableInvoices(groups[id] ?? const <Invoice>[]),
            ))
        .where((entry) => entry.value.isNotEmpty)
        .where((entry) => clientsById[entry.key] != null)
        .toList(growable: false);
    if (selected.isEmpty) return;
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
    final prepared = selected.map((entry) {
      final client = clientsById[entry.key]!;
      final invoices = entry.value;
      final message = _messageFor(client, invoices);
      return (
        clientId: entry.key,
        clientName: client.name,
        email: _clientEmail(client),
        invoiceNumbers: invoices.map((invoice) => invoice.invoiceNumber).join(', '),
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
          applyDefaultFooter: true,
          locale: _documentLocale(invoices),
        ),
      );
    }).toList(growable: false);
    final confirmation = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(_isSpanish ? 'Revisar envíos' : 'Review sending'),
        content: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 600),
          child: SingleChildScrollView(
            child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(_isSpanish
                  ? 'Se enviará un correo por cliente. Revisa los destinatarios y las facturas adjuntas:'
                  : 'One email will be sent per customer. Review the recipients and attached invoices:'),
              const SizedBox(height: 6),
              SelectableText('${_isSpanish ? 'Remitente' : 'From'}: $sender'),
              const SizedBox(height: 6),
              Text(
                '${_isSpanish ? 'Periodo de emisión' : 'Issue date range'}: $_selectedDateRangeLabel',
                style: Theme.of(dialogContext).textTheme.bodySmall,
              ),
              const SizedBox(height: 12),
              ...prepared.map((item) {
                final message = item.message;
                return Card(
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.clientName,
                            style: Theme.of(dialogContext).textTheme.titleMedium),
                        SelectableText('${_isSpanish ? 'Para' : 'To'}: ${item.email}'),
                        Text('${_isSpanish ? 'Facturas adjuntas' : 'Attached invoices'}: '
                            '${item.invoiceNumbers} · PDF'),
                        const SizedBox(height: 8),
                        Text('${_isSpanish ? 'Mensaje' : 'Message'}: ${message.name}'),
                        SelectableText('${_isSpanish ? 'Asunto' : 'Subject'}: ${message.subject}'),
                        const SizedBox(height: 8),
                        if (message.html != null)
                          HtmlWidget(message.html!)
                        else
                          SelectableText(message.text ?? ''),
                      ],
                    ),
                  ),
                );
              }),
              const SizedBox(height: 8),
              Text(_isSpanish
                  ? 'Si existe, el pie de correo predeterminado del negocio se añadirá al enviar.'
                  : 'The business default email footer will be added when configured.'),
            ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: Text(_isSpanish ? 'Cancelar' : 'Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, true),
            child: Text(_isSpanish ? 'Confirmar envío' : 'Confirm send'),
          ),
        ],
      ),
    );
    if (confirmation != true || !mounted) return;

    setState(() {
      _sending = true;
      _error = null;
    });
    var sentCount = 0;
    final failures = <String>[];
    final failedClientIds = <String>{};
    final successfulClientIds = <String>{};
    final mailDomain = context.read<MailDomain>();
    for (final item in prepared) {
      if (!_isValidEmail(item.email)) {
        failures.add('${item.clientName}: ${_isSpanish ? 'correo no válido' : 'invalid email'}');
        failedClientIds.add(item.clientId);
        continue;
      }
      if (item.request.invoiceIds.length > 25) {
        failures.add('${item.clientName}: ${_isSpanish ? 'demasiadas facturas' : 'too many invoices'}');
        failedClientIds.add(item.clientId);
        continue;
      }
      try {
        await mailDomain.sendMessage(item.request);
        sentCount++;
        successfulClientIds.add(item.clientId);
      } catch (error) {
        failures.add('${item.clientName}: $error');
        failedClientIds.add(item.clientId);
      }
    }

    String? refreshError;
    try {
      await widget.onRefresh();
    } catch (error) {
      refreshError = error.toString();
    }
    if (!mounted) return;
    setState(() {
      _sending = false;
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

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final groups = _groupedInvoices;
    final clientsById = {for (final client in widget.clients) client.id: client};
    final pendingIds = groups.keys.toSet();
    final pendingClientIds = groups.keys.where((id) =>
        groups[id]!.any((invoice) => !_isDelivered(invoice))).toSet();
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
    final eligibleIds = pendingIds.where((id) {
      final client = clientsById[id];
      final pending = _sendableInvoices(groups[id]!).length;
      final canUseCurrentTab =
          _tab == 0 || (_tab == 2 && attentionClientIds.contains(id));
      return pending > 0 && pending <= 25 && client != null &&
          canUseCurrentTab &&
          _isValidEmail(_clientEmail(client));
    }).toSet();
    final selectedCount = _selectedClientIds
        .where(eligibleIds.contains)
        .length;
    final invoiceCount = _selectedClientIds
        .where(eligibleIds.contains)
        .fold<int>(0, (sum, id) => sum +
            _sendableInvoices(groups[id] ?? const <Invoice>[]).length);
    final visibleIds = groups.keys.where((id) {
      final invoices = groups[id]!;
      return switch (_tab) {
        0 => invoices.any((invoice) => !_isDelivered(invoice)),
        1 => invoices.any(_isDelivered),
        _ => attentionClientIds.contains(id),
      };
    }).toList(growable: false);
    final pageCount = visibleIds.isEmpty
        ? 1
        : (visibleIds.length / _pageSize).ceil();
    final currentPage = _page.clamp(0, pageCount - 1).toInt();
    final pagedIds = visibleIds
        .skip(currentPage * _pageSize)
        .take(_pageSize)
        .toList(growable: false);
    final pendingInvoices = groups.values
        .expand((items) => items)
        .where((invoice) => !_isDelivered(invoice))
        .length;
    final clientsWithEmail = pendingClientIds.where((id) =>
        _isValidEmail(_clientEmail(clientsById[id] ??
            GroupClient(id: id, name: '', isActive: false)))).length;

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 16, 18, 10),
          child: Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(_isSpanish ? 'Envíos de facturas' : 'Invoice sending',
                        style: t.titleLarge.copyWith(fontWeight: FontWeight.w800)),
                    const SizedBox(height: 4),
                    Text(_isSpanish
                    ? '$pendingInvoices facturas pendientes · $clientsWithEmail clientes con correo'
                        : '$pendingInvoices pending invoices · $clientsWithEmail customers with email'),
                  ],
                ),
              ),
              IconButton(
                tooltip: l.refreshAction,
                onPressed: _sending ? null : () async {
                  await widget.onRefresh();
                  await Future.wait([_loadTemplates(), _loadMailAccount()]);
                },
                icon: const Icon(Icons.refresh),
              ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 18),
          child: LayoutBuilder(builder: (context, constraints) {
            final cardWidth = constraints.maxWidth < 680
                ? constraints.maxWidth
                : (constraints.maxWidth - 20) / 3;
            return Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                SizedBox(width: cardWidth, child: _SummaryCard(label: _isSpanish ? 'Facturas pendientes' : 'Pending invoices', value: '$pendingInvoices', icon: Icons.description_outlined)),
                SizedBox(width: cardWidth, child: _SummaryCard(label: _isSpanish ? 'Clientes pendientes' : 'Pending customers', value: '${pendingClientIds.length}', icon: Icons.people_outline)),
                SizedBox(width: cardWidth, child: _SummaryCard(label: _isSpanish ? 'Envío manual' : 'Manual review', value: _isSpanish ? 'Activo' : 'On', icon: Icons.fact_check_outlined)),
              ],
            );
          }),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 4, 18, 0),
          child: Align(
            alignment: Alignment.centerLeft,
            child: Text(
              _loadingAccount
                  ? (_isSpanish ? 'Cargando correo remitente…' : 'Loading sender email…')
                  : _accountError != null
                      ? (_isSpanish
                          ? 'No se pudo cargar el remitente: $_accountError'
                          : 'Could not load sender: $_accountError')
                      : _senderLabel == null
                      ? (_isSpanish ? 'Remitente: correo del negocio no configurado' : 'Sender: business email not configured')
                      : '${_isSpanish ? 'Remitente' : 'Sender'}: $_senderLabel',
              style: t.bodyMedium.copyWith(
                color: _senderLabel == null ? cs.error : cs.onSurfaceVariant,
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 10, 18, 0),
          child: Wrap(
            spacing: 8,
            runSpacing: 8,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              OutlinedButton.icon(
                onPressed: _sending ? null : _selectDateRange,
                icon: const Icon(Icons.calendar_month_outlined),
                label: Text(_selectedDateRangeLabel),
              ),
              if (_startDate != null || _endDate != null)
                TextButton.icon(
                  onPressed: _sending
                      ? null
                      : () => setState(() {
                            _startDate = null;
                            _endDate = null;
                            _page = 0;
                            _selectedClientIds.clear();
                          }),
                  icon: const Icon(Icons.clear),
                  label: Text(_isSpanish ? 'Quitar fecha' : 'Clear dates'),
                ),
            ],
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(18, 14, 18, 8),
          child: Wrap(spacing: 8, runSpacing: 8, crossAxisAlignment: WrapCrossAlignment.center, children: [
            Text(
              _isSpanish ? 'Selecciona los clientes:' : 'Select customers:',
              style: t.bodyMedium.copyWith(fontWeight: FontWeight.w600),
            ),
            ChoiceChip(label: Text(_isSpanish ? 'Pendientes ($pendingInvoices)' : 'Pending ($pendingInvoices)'), selected: _tab == 0, onSelected: (_) => _selectTab(0)),
            ChoiceChip(label: Text(_isSpanish ? 'Historial' : 'History'), selected: _tab == 1, onSelected: (_) => _selectTab(1)),
            ChoiceChip(
              label: Text(_isSpanish
                  ? 'Requieren atención (${attentionClientIds.length})'
                  : 'Needs attention (${attentionClientIds.length})'),
              selected: _tab == 2,
              onSelected: (_) => _selectTab(2),
            ),
            if (_tab != 1) TextButton.icon(
              onPressed: eligibleIds.isEmpty ? null : () => setState(() {
                final available = eligibleIds;
                final clearSelection = _selectedClientIds.containsAll(available);
                _selectedClientIds
                  ..clear()
                  ..addAll(clearSelection ? <String>{} : available);
              }),
              icon: const Icon(Icons.select_all),
              label: Text(_isSpanish ? 'Seleccionar disponibles' : 'Select available'),
            ),
          ]),
        ),
        if (_error != null)
          Container(
            width: double.infinity,
            margin: const EdgeInsets.symmetric(horizontal: 18, vertical: 4),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: cs.errorContainer, borderRadius: BorderRadius.circular(8)),
            child: Text(_error!, style: TextStyle(color: cs.onErrorContainer)),
          ),
        if (_tab == 2)
          Container(
            width: double.infinity,
            margin: const EdgeInsets.symmetric(horizontal: 18, vertical: 4),
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: cs.secondaryContainer,
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              _isSpanish
                  ? 'Aquí aparecen los envíos fallidos y los clientes que necesitan un correo válido o dividir el envío. Corrige los datos y vuelve a intentarlo.'
                  : 'Failed sends and customers requiring a valid email or a smaller batch appear here. Correct the data and try again.',
              style: TextStyle(color: cs.onSecondaryContainer),
            ),
          ),
        Expanded(
          child: _loadingTemplates
              ? const Center(child: CircularProgressIndicator())
              : visibleIds.isEmpty
                  ? Center(child: Text(_tab == 0
                      ? (_isSpanish ? 'No hay facturas pendientes en este periodo.' : 'No pending invoices in this date range.')
                      : (_isSpanish ? 'No hay envíos en esta sección.' : 'No emails in this section.')))
                  : ListView.separated(
                      padding: const EdgeInsets.fromLTRB(18, 4, 18, 24),
                      itemCount: pagedIds.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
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
                        final name = client?.name ?? invoices.first.clientName ?? (_isSpanish ? 'Cliente' : 'Customer');
                        final email = client == null ? '' : _clientEmail(client);
                        final emailValid = _isValidEmail(email);
                        final emailBlocked = _tab != 1 && !emailValid;
                        final message = client == null
                            ? null
                            : _messageFor(client, invoices);
                        final selectable = eligibleIds.contains(clientId);
                        return Card(
                          margin: EdgeInsets.zero,
                          color: emailBlocked
                              ? cs.errorContainer.withValues(alpha: 0.35)
                              : null,
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(12),
                            side: BorderSide(
                              color: emailBlocked ? cs.error : cs.outlineVariant,
                              width: emailBlocked ? 1.5 : 1,
                            ),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Row(children: [
                                if (_tab != 1)
                                  Checkbox(value: _selectedClientIds.contains(clientId), onChanged: selectable ? (value) => setState(() { value == true ? _selectedClientIds.add(clientId) : _selectedClientIds.remove(clientId); }) : null),
                                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                                  Text(name, style: t.titleMedium.copyWith(fontWeight: FontWeight.w800)),
                                  const SizedBox(height: 2),
                                  Text(
                                    _emailStatus(client, email, history: _tab == 1),
                                    style: TextStyle(
                                      color: emailBlocked ? cs.error : cs.onSurfaceVariant,
                                      fontWeight: emailBlocked ? FontWeight.w700 : null,
                                    ),
                                  ),
                                  if (!emailValid && client != null)
                                    Align(
                                      alignment: Alignment.centerLeft,
                                      child: TextButton.icon(
                                        onPressed: _sending
                                            ? null
                                            : () => widget.onEditClient(client),
                                        icon: const Icon(Icons.edit_outlined, size: 16),
                                        label: Text(_isSpanish
                                            ? 'Añadir o corregir correo'
                                            : 'Add or correct email'),
                                      ),
                                    ),
                                ])),
                                Text(_formatAmount(invoices), style: t.titleMedium.copyWith(fontWeight: FontWeight.w800)),
                              ]),
                              Padding(
                                padding: EdgeInsets.only(left: _tab != 1 ? 48 : 0, top: 8),
                                child: Row(children: [
                                  Icon(Icons.description_outlined, size: 17, color: cs.onSurfaceVariant),
                                  const SizedBox(width: 6),
                                  Text('${invoices.length} ${_isSpanish ? (invoices.length == 1 ? 'factura' : 'facturas') : (invoices.length == 1 ? 'invoice' : 'invoices')}'),
                                  const SizedBox(width: 14),
                                  Icon(Icons.mail_outline, size: 16, color: cs.secondary),
                                  const SizedBox(width: 5),
                                  Expanded(child: Text(message == null
                                      ? (_isSpanish ? 'Vincula un cliente para preparar el mensaje' : 'Link a customer to prepare the message')
                                      : '${message.name} · ${_isSpanish ? 'Asunto' : 'Subject'}: ${message.subject}',
                                    style: TextStyle(color: message == null ? cs.error : cs.secondary),
                                    overflow: TextOverflow.ellipsis,
                                  )),
                                ]),
                              ),
                              if (invoices.length > 25)
                                Padding(
                                  padding: const EdgeInsets.only(left: 48, top: 6),
                                  child: Text(
                                    _isSpanish
                                        ? 'Selecciona un máximo de 25 facturas por envío.'
                                        : 'A maximum of 25 invoices can be sent at once.',
                                    style: TextStyle(color: cs.error),
                                  ),
                                ),
                              if (_localFailedClientIds.contains(clientId))
                                Padding(
                                  padding: const EdgeInsets.only(left: 48, top: 6),
                                  child: Text(
                                    _isSpanish
                                        ? 'El último intento no se completó. Revisa los datos y vuelve a intentarlo.'
                                        : 'The last attempt did not complete. Review the details and try again.',
                                    style: TextStyle(color: cs.error),
                                  ),
                                ),
                              if (invoices.isNotEmpty) ...[
                                const Divider(height: 18),
                                ...invoices.map((invoice) => Padding(
                                  padding: const EdgeInsets.only(left: 48, bottom: 5),
                                  child: Column(children: [
                                    Row(children: [
                                      Expanded(child: Text('${_isSpanish ? 'Factura' : 'Invoice'} ${invoice.invoiceNumber}')),
                                      Text(NumberFormat.currency(locale: _isSpanish ? 'es_ES' : 'en_US', symbol: invoice.currency ?? '€').format(invoice.total ?? 0)),
                                      const SizedBox(width: 10),
                                      const Icon(Icons.picture_as_pdf_outlined, size: 16),
                                      const SizedBox(width: 4),
                                      const Text('PDF'),
                                    ]),
                                    if (_hasDeliveryError(invoice))
                                      Align(
                                        alignment: Alignment.centerLeft,
                                        child: Text(
                                          invoice.deliveryError?.trim().isNotEmpty == true
                                              ? invoice.deliveryError!.trim()
                                              : (_isSpanish ? 'Error de envío' : 'Sending error'),
                                          style: TextStyle(color: cs.error),
                                        ),
                                      ),
                                    if (_tab == 1 && invoice.sentAt != null)
                                      Align(
                                        alignment: Alignment.centerLeft,
                                        child: Text(
                                          '${_isSpanish ? 'Enviada' : 'Sent'} ${DateFormat.yMMMd(_isSpanish ? 'es_ES' : 'en_US').add_Hm().format(invoice.sentAt!.toLocal())}'
                                          '${(invoice.deliveryChannel ?? '').trim().isEmpty ? '' : ' · ${invoice.deliveryChannel}'}',
                                          style: TextStyle(color: cs.onSurfaceVariant),
                                        ),
                                      ),
                                  ]),
                                )),
                              ],
                            ]),
                          ),
                        );
                      },
                    ),
        ),
        if (visibleIds.length > _pageSize)
          Padding(
            padding: const EdgeInsets.fromLTRB(18, 4, 18, 8),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                IconButton(
                  tooltip: _isSpanish ? 'Página anterior' : 'Previous page',
                  onPressed: currentPage == 0
                      ? null
                      : () => setState(() => _page = currentPage - 1),
                  icon: const Icon(Icons.chevron_left),
                ),
                Text('${currentPage + 1} / $pageCount'),
                IconButton(
                  tooltip: _isSpanish ? 'Página siguiente' : 'Next page',
                  onPressed: currentPage >= pageCount - 1
                      ? null
                      : () => setState(() => _page = currentPage + 1),
                  icon: const Icon(Icons.chevron_right),
                ),
              ],
            ),
          ),
        if (_tab != 1)
          SafeArea(
            top: false,
            child: Container(
              padding: const EdgeInsets.fromLTRB(18, 10, 18, 14),
              decoration: BoxDecoration(color: cs.surface, border: Border(top: BorderSide(color: cs.outlineVariant))),
              child: Wrap(
                spacing: 12,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                alignment: WrapAlignment.spaceBetween,
                children: [
                Text(_isSpanish
                    ? '$selectedCount correos · $invoiceCount facturas seleccionadas'
                    : '$selectedCount emails · $invoiceCount invoices selected'),
                FilledButton.icon(
                  onPressed: _sending || selectedCount == 0 ||
                          _loadingAccount || _senderAddress == null ||
                          _loadingTemplates || _templateLoadFailed
                      ? null
                      : _sendSelected,
                  icon: _sending ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2)) : const Icon(Icons.send_outlined),
                  label: Text(_sending
                      ? (_isSpanish ? 'Enviando...' : 'Sending...')
                      : _tab == 2
                          ? (_isSpanish ? 'Revisar reintento' : 'Review retry')
                          : (_isSpanish ? 'Revisar envío' : 'Review sending')),
                ),
              ]),
            ),
          ),
      ],
    );
  }
}

class _SummaryCard extends StatelessWidget {
  const _SummaryCard({required this.label, required this.value, required this.icon});
  final String label;
  final String value;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    return Card(
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.all(12),
          child: Row(children: [
            Icon(icon, color: cs.primary),
            const SizedBox(width: 10),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(value, style: t.titleMedium.copyWith(fontWeight: FontWeight.w800)),
              Text(label, maxLines: 1, overflow: TextOverflow.ellipsis, style: t.bodySmall.copyWith(color: cs.onSurfaceVariant)),
            ])),
          ]),
        ),
      );
  }
}
