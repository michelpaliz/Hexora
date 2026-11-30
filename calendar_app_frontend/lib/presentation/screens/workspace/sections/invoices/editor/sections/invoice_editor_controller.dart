import 'dart:async';
import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:flutter/services.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/models/invoice/invoice_block_payload.dart';
import 'package:hexora/models/invoice/invoice_concept_utils.dart';
import 'package:hexora/models/invoice/invoice_line.dart';
import 'package:hexora/services/invoicing/invoice_api.dart';
import 'package:hexora/services/invoicing/business_billing_settings_api.dart';
import 'package:hexora/services/auth/token/authenticated_http_client.dart';
import 'package:hexora/services/invoicing/invoice_lines_api.dart' as line_ev;
import 'package:hexora/services/invoicing/invoice_lines_ocr_flow.dart';
import 'package:hexora/services/invoicing/invoice_lines_ocr_models.dart';
import 'package:hexora/services/invoicing/invoice_lines_ocr_service.dart';
import 'package:hexora/services/shared/content_disposition.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/sections/invoice_editor_pdf.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/json_import_service.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/shared/prompt_clipboard_helper.dart';
import 'package:hexora/presentation/shared/widgets/feedback/snack_helper.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_form_sheet/invoice_blocks_editor.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_form_sheet/invoice_lines_editor.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/file_download_launcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/pdf_preview/pdf_preview_launcher.dart'
    as pdf_launcher;
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';
import 'package:pointer_interceptor/pointer_interceptor.dart';
import 'package:url_launcher/url_launcher.dart';

part 'controller/invoice_editor_controller_draft_flow.dart';
part 'controller/invoice_editor_controller_evidence_flow.dart';
part 'controller/invoice_editor_controller_draft_file_ops.dart';
part 'controller/invoice_editor_controller_json_import_flow.dart';

class InvoiceEditorController extends ChangeNotifier {
  bool _disposed = false;
  final Group group;
  final List<GroupClient> clients;
  final String? initialClientId;
  final Invoice? initialInvoice;

  InvoiceEditorController({
    required this.group,
    required List<GroupClient> clients,
    this.initialClientId,
    Invoice? initialInvoice,
  })  : clients = List<GroupClient>.unmodifiable(
          clients.where((client) =>
              client.groupId == group.id &&
              (client.supportsInvoices ||
                  client.id == initialInvoice?.clientId)),
        ),
        initialInvoice = initialInvoice?.groupId == group.id
            ? initialInvoice
            : null {
    _bindOcrFlow();
    if (this.initialInvoice != null) {
      _applyInitialInvoice(this.initialInvoice!);
    } else if (this.clients.isNotEmpty) {
      final existing = this.clients
          .firstWhere(
            (c) => c.id == initialClientId,
            orElse: () => this.clients.first,
          )
          .id;
      _clientId = existing;
    }
    _refreshClientStats();
  }

  // --- form/state ---
  final formKey = GlobalKey<FormState>();

  final invoiceDate = ValueNotifier<DateTime?>(DateTime.now());
  final dueDate = ValueNotifier<DateTime?>(null);

  final currency = TextEditingController(text: 'EUR');
  final notes = TextEditingController();
  final pdfUrl = TextEditingController();
  final discountAmountCtrl = TextEditingController();
  final discountPercentCtrl = TextEditingController();

  final List<LineDraft> lines = <LineDraft>[LineDraft(position: 1)];
  final List<InvoiceBlockDraft> blocks = <InvoiceBlockDraft>[
    InvoiceBlockDraft.item()
  ];

  String? _clientId;
  bool _saving = false;
  bool _issuing = false;
  bool _previewedPdf = false;
  bool _previewing = false;
  Uint8List? _previewPdfBytes;
  bool _confirmSaveDraft = false;
  int _currentStepIndex = 0;
  bool _useBlocks = true;
  bool _deletingDraft = false;
  Invoice? _savedInvoice;
  List<Invoice> _pendingDrafts = const [];
  int _issuedThisMonthCount = 0;
  int _clientIssuedCount = 0;
  num _clientIssuedTotal = 0;
  List<Invoice> _clientCurrentInvoices = [];
  int _pendingDraftsCount = 0;
  int _clientDraftCount = 0;
  List<Invoice> _clientPastInvoices = [];
  bool _loadingClientStats = false;
  int _clientStatsRequestRevision = 0;
  bool _useDiscountPercent = false;
  String? _editingDraftId;
  bool _editingDraftMode = false;
  bool _draftDirty = false;
  bool _draftSaveFailed = false;
  Map<String, dynamic>? _draftPaymentPayload;
  bool _draftPaymentPayloadInvalid = false;
  String? _issuedChangeReason;
  String? _documentLanguage;
  bool _usesBusinessDefaultLanguage = true;
  BusinessBillingSettings? _billingSettings;
  List<Map<String, dynamic>> _issuedHistory = const [];
  Map<String, dynamic> _issuedClientSnapshot = const {};
  Map<String, dynamic> _issuedIssuerSnapshot = const {};
  int _dataRevision = 0;
  Uint8List? _lastOcrImageBytes;
  String? _lastOcrImageName;
  Uint8List? _jsonImportFileBytes;
  String? _jsonImportFileName;
  bool _importingJsonLines = false;
  bool _loadingJsonPromptTemplate = false;
  String? _jsonImportError;
  InvoiceLinesOcrFlowState _ocrState = InvoiceLinesOcrFlowState.initial();
  late final InvoiceLinesOcrFlowController _ocrFlow;
  StreamSubscription<InvoiceLinesOcrFlowState>? _ocrSub;

  // --- apis ---
  final _invoicesApi = InvoicesApi();
  final _linesApi = line_ev.InvoiceLinesApi();
  final _billingSettingsApi = BusinessBillingSettingsApi();

  // --- getters ---
  String? get clientId => _clientId;
  bool get saving => _saving;
  bool get issuing => _issuing;
  bool get previewedPdf => _previewedPdf;
  bool get previewing => _previewing;
  Uint8List? get previewPdfBytes => _previewPdfBytes;
  bool get confirmSaveDraft => _confirmSaveDraft;
  int get currentStepIndex => _currentStepIndex;
  Invoice? get savedInvoice => _savedInvoice;
  int get issuedThisMonthCount => _issuedThisMonthCount;
  int get clientIssuedCount => _clientIssuedCount;
  num get clientIssuedTotal => _clientIssuedTotal;
  int get pendingDraftsCount => _pendingDraftsCount;
  int get clientDraftCount => _clientDraftCount;
  List<Invoice> get clientPastInvoices => _clientPastInvoices;
  List<Invoice> get clientCurrentInvoices => _clientCurrentInvoices;
  List<Invoice> get pendingDrafts => _pendingDrafts;
  bool get loadingClientStats => _loadingClientStats;
  bool get useBlocks => _useBlocks;
  bool get deletingDraft => _deletingDraft;
  String? get editingDraftId => _editingDraftId;
  bool get editingDraft => _editingDraftMode;
  bool get editingIssued {
    final status = (_savedInvoice?.status ?? initialInvoice?.status ?? '')
        .trim()
        .toLowerCase();
    return status.contains('issue');
  }

  bool get isFinalSettlement =>
      editingIssued &&
      (_savedInvoice?.invoiceType ?? initialInvoice?.invoiceType ?? '')
              .trim()
              .toLowerCase() ==
          'final' &&
      (_savedInvoice?.finalSettlement ?? initialInvoice?.finalSettlement) !=
          null;
  bool get financialFieldsReadOnly => isFinalSettlement;
  List<Map<String, dynamic>> get issuedHistory => _issuedHistory;
  Map<String, dynamic> get issuedClientSnapshot => _issuedClientSnapshot;
  Map<String, dynamic> get issuedIssuerSnapshot => _issuedIssuerSnapshot;
  int get dataRevision => _dataRevision;
  bool get draftDirty => _draftDirty;
  bool get draftSaveFailed => _draftSaveFailed;
  String? get documentLanguage => _documentLanguage;
  bool get usesBusinessDefaultLanguage => _usesBusinessDefaultLanguage;
  String? get businessDefaultInvoiceLanguage =>
      _billingSettings?.defaultInvoiceLanguage;
  Invoice get paymentEditorInvoice => _paymentEditorInvoice();
  bool get hasLastOcrImagePreview => _lastOcrImageBytes != null;
  Uint8List? get jsonImportFileBytes => _jsonImportFileBytes;
  String? get jsonImportFileName => _jsonImportFileName;
  bool get importingJsonLines => _importingJsonLines;
  bool get loadingJsonPromptTemplate => _loadingJsonPromptTemplate;
  String? get jsonImportError => _jsonImportError;
  InvoiceLinesOcrFlowState get ocrState => _ocrState;
  bool get extractingLinesFromImage =>
      _ocrState.stage == OcrExtractionStage.extracting;
  bool get canApplyExtractedLines => _ocrState.extractedLines.isNotEmpty;

  void updateOcrExtractedLineField(
    int index, {
    String? description,
    double? quantity,
    double? unitPrice,
    double? taxRate,
  }) {
    final patch = <String, dynamic>{};
    if (description != null) patch['description'] = description;
    if (quantity != null) patch['quantity'] = quantity;
    if (unitPrice != null) patch['unitPrice'] = unitPrice;
    if (taxRate != null) patch['taxRate'] = taxRate;
    if (patch.isEmpty) return;
    _ocrFlow.updateExtractedLine(index, patch);
  }

  void removeOcrExtractedLine(int index) => _ocrFlow.removeExtractedLine(index);
  void addOcrExtractedLine() => _ocrFlow.addExtractedLine();

  String get previewInvoiceNumber {
    if (!editingIssued) return 'BORRADOR';
    final invoice = _savedInvoice ?? initialInvoice;
    return invoice?.displayNumber(draftLabel: 'BORRADOR') ?? 'BORRADOR';
  }

  bool get hasLines => lines.isNotEmpty;

  bool get hasBillableEntries {
    if (_useBlocks) {
      return blocks.any((block) => block.hasBillableContent);
    }
    return lines.any(_isBillableLineDraft);
  }

  bool get useDiscountPercent => _useDiscountPercent;
  bool get discountReadOnly {
    return financialFieldsReadOnly;
  }

  num? _parseAmountValue(String raw) {
    final normalized = raw.trim().replaceAll(',', '.');
    if (normalized.isEmpty) return null;
    return num.tryParse(normalized);
  }

  num get rawSubtotal {
    if (editingIssued && !_draftDirty && _savedInvoice?.subtotal != null) {
      return _savedInvoice!.subtotal!;
    }
    return _useBlocks
        ? blocks.fold<num>(0, (sum, block) {
            if (!block.isBillableLine) return sum;
            final qty = block.qty ?? 1;
            final price = block.unitPrice ?? 0;
            return sum + (qty * price);
          })
        : lines.fold<num>(0, (sum, line) {
            final qty = line.quantity ?? 1;
            final price = line.unitPrice ?? 0;
            return sum + (qty * price);
          });
  }

  num get rawTax {
    if (editingIssued && !_draftDirty && _savedInvoice?.taxTotal != null) {
      return _savedInvoice!.taxTotal!;
    }
    return _useBlocks
        ? blocks.fold<num>(0, (sum, block) {
            if (!block.isBillableLine) return sum;
            final qty = block.qty ?? 1;
            final price = block.unitPrice ?? 0;
            final taxRate = block.taxRate ?? 21;
            final subtotal = qty * price;
            return sum + (subtotal * (taxRate / 100));
          })
        : lines.fold<num>(0, (sum, line) {
            final qty = line.quantity ?? 1;
            final price = line.unitPrice ?? 0;
            final taxRate = line.taxRate ?? 21;
            final subtotal = qty * price;
            return sum + (subtotal * (taxRate / 100));
          });
  }

  num? get discountAmountValue {
    final v = _parseAmountValue(discountAmountCtrl.text);
    if (v == null || v.isNaN || v.isInfinite) return null;
    return v;
  }

  num? get discountPercentValue {
    final v = _parseAmountValue(discountPercentCtrl.text);
    if (v == null || v.isNaN || v.isInfinite) return null;
    return v;
  }

  num get effectiveDiscountAmount {
    final subtotal = rawSubtotal;
    if (subtotal <= 0) return 0;
    final amount = discountAmountValue;
    final percent = discountPercentValue;
    if (amount != null && amount > 0) {
      return amount.clamp(0, subtotal);
    }
    if (percent != null && percent > 0) {
      final boundedPercent = percent.clamp(0, 100);
      return (subtotal * boundedPercent) / 100;
    }
    return 0;
  }

  num get subtotalAfterDiscount {
    final subtotal = rawSubtotal;
    final discounted = subtotal - effectiveDiscountAmount;
    return discounted < 0 ? 0 : discounted;
  }

  num get taxAfterDiscount {
    final subtotal = rawSubtotal;
    final tax = rawTax;
    if (subtotal <= 0 || tax <= 0) return 0;
    final ratio = subtotalAfterDiscount / subtotal;
    return tax * ratio;
  }

  num get total {
    if (editingIssued && !_draftDirty && _savedInvoice?.total != null) {
      return _savedInvoice!.total!;
    }
    return subtotalAfterDiscount + taxAfterDiscount;
  }

  bool get canPreviewDraft {
    final hasClient = _clientId != null;
    final inv = invoiceDate.value;
    final due = dueDate.value;
    final datesComplete = inv != null;
    final invalidDates = inv != null && due != null && due.isBefore(inv);
    final hasSavedDraft = _savedInvoice != null;
    return hasClient &&
        datesComplete &&
        !invalidDates &&
        hasBillableEntries &&
        hasSavedDraft;
  }

  String _safeErrorMessage(
    BuildContext context,
    Object error, {
    String? fallback,
  }) {
    final l = AppLocalizations.of(context)!;
    final raw = error.toString().trim();
    final msg = raw.startsWith('Exception: ')
        ? raw.substring('Exception: '.length).trim()
        : raw;
    final normalized = msg.toLowerCase();
    final technical = <String>[
      'socketexception',
      'clientexception',
      'httpexception',
      'handshakeexception',
      'oserror',
      'formatexception',
    ];
    if (msg.isEmpty || technical.any(normalized.contains)) {
      return fallback ?? l.somethingWentWrong;
    }
    return msg;
  }

  void _bindOcrFlow() {
    _ocrFlow = InvoiceLinesOcrFlowController(
      service: InvoiceLinesOcrService(),
    );
    _ocrSub = _ocrFlow.stream.listen((next) {
      _ocrState = next;
      notifyListeners();
    });
  }

  List<InvoiceLine> _draftLinesForInvoice(String invoiceId) {
    if (_useBlocks) {
      final billable = blocks.where((b) => b.hasBillableContent).toList();
      return List<InvoiceLine>.generate(billable.length, (index) {
        final block = billable[index];
        String desc;
        if (block.isChecklist) {
          final title = block.title.text.trim();
          final items = block.checklistItems
              .map((item) => item.text.text.trim())
              .where((text) => text.isNotEmpty)
              .toList();
          if (items.isEmpty) {
            desc = title;
          } else {
            final lines = <String>[];
            if (title.isNotEmpty) {
              lines.add(title);
            }
            lines.addAll(items.map((item) => '- $item'));
            desc = lines.join('\n');
          }
        } else if (block.isSection) {
          desc = block.title.text.trim();
        } else {
          desc = block.description.text.trim();
          if (desc.isEmpty) {
            final firstConcept = block.conceptItemsCtrl.text
                .split(RegExp(r'[,;\n]'))
                .map((item) => item.trim())
                .firstWhere((item) => item.isNotEmpty, orElse: () => '');
            desc = firstConcept.isNotEmpty
                ? firstConcept
                : block.conceptTitleCtrl.text.trim();
          }
        }
        return InvoiceLine(
          id: '',
          invoiceId: invoiceId,
          position: index + 1,
          description: desc,
          quantity: block.qty ?? 1,
          unit: block.unitCtrl.text.trim().isEmpty ? null : block.unitCtrl.text.trim(),
          unitLabel: block.unitCtrl.text.trim().isEmpty ? null : block.unitCtrl.text.trim(),
          unitPrice: block.unitPrice ?? 0,
          discountRate: block.discountRate ?? 0,
          taxRate: block.taxRate ?? 0,
          sku: block.sku.text.trim().isEmpty ? null : block.sku.text.trim(),
          conceptItems: block.conceptItems,
          conceptTitle: block.conceptTitle,
          serviceDate: block.serviceDate,
          isCompositeConcept: block.isCompositeConcept,
        );
      });
    }
    return _billableLineDrafts()
        .map(
          (d) => d.toLine().copyWith(
                id: '',
                invoiceId: invoiceId,
              ),
        )
        .toList(growable: false);
  }

  bool _isBillableLineDraft(LineDraft line) {
    final hasConcept = line.description.text.trim().isNotEmpty ||
        line.conceptTitle?.trim().isNotEmpty == true ||
        (line.conceptItems?.any((item) => item.trim().isNotEmpty) ?? false);
    return hasConcept && (line.unitPrice ?? 0) > 0;
  }

  List<LineDraft> _billableLineDrafts() {
    return lines.where(_isBillableLineDraft).toList(growable: false);
  }

  // --- UI hooks ---
  void notifyUi() {
    // Any form change makes the saved draft stale (there is no update API).
    _draftDirty = true;
    _draftSaveFailed = false;
    if (!editingIssued) _savedInvoice = null;
    _previewedPdf = false;
    _previewPdfBytes = null;
    _confirmSaveDraft = false;
    notifyListeners();
  }

  void setDraftPaymentPayload(Map<String, dynamic>? payload) {
    _draftPaymentPayloadInvalid = payload == null;
    if (payload != null) {
      _draftPaymentPayload = Map<String, dynamic>.from(payload);
    }
    _draftDirty = true;
    _draftSaveFailed = false;
    _previewedPdf = false;
    _previewPdfBytes = null;
  }

  Map<String, dynamic> buildDraftPaymentPayload(BuildContext context) {
    if (_draftPaymentPayloadInvalid) {
      final isEs = AppLocalizations.of(context)!
          .localeName
          .toLowerCase()
          .startsWith('es');
      throw Exception(isEs
          ? 'Revisa el estado de pago antes de guardar.'
          : 'Review the payment status before saving.');
    }
    return Map<String, dynamic>.from(_draftPaymentPayload ??
        {
          'paymentStatus': _normalizePaymentStatus(
            _savedInvoice?.paymentStatus ?? initialInvoice?.paymentStatus,
          ),
        });
  }

  Future<Invoice> _applyDraftPayment(
    Invoice invoice,
    Map<String, dynamic> payload,
  ) async {
    final updated = await _invoicesApi.updatePayment(invoice.id, payload);
    _draftPaymentPayload = null;
    _draftPaymentPayloadInvalid = false;
    return updated.copyWith(
      // The payment endpoint is authoritative for payment fields, not editor
      // content. Preserve the freshly saved lines/blocks to avoid replacing
      // the editor state with a partial/stale payment response.
      lines: invoice.lines,
      blocks: invoice.blocks,
    );
  }

  Invoice _paymentEditorInvoice() {
    final payload = _draftPaymentPayload;
    final status = payload?['paymentStatus']?.toString() ??
        _savedInvoice?.paymentStatus ??
        initialInvoice?.paymentStatus ??
        'unpaid';
    final amount = _payloadNum(payload?['paidAmount']) ??
        (payload == null
            ? (_savedInvoice?.paidAmount ?? initialInvoice?.paidAmount)
            : null);
    final paidAt = _payloadDate(payload?['paidAt']) ??
        (payload == null
            ? (_savedInvoice?.paidAt ?? initialInvoice?.paidAt)
            : null);
    final method = payload?['paymentMethod']?.toString() ??
        (payload == null
            ? (_savedInvoice?.paymentMethod ?? initialInvoice?.paymentMethod)
            : null);

    return Invoice(
      id: _savedInvoice?.id ?? initialInvoice?.id ?? '',
      invoiceNumber: editingIssued ? previewInvoiceNumber : '',
      groupId: group.id,
      clientId: _clientId ?? '',
      currency: currency.text.trim().isEmpty ? 'EUR' : currency.text.trim(),
      issueDate: invoiceDate.value,
      total: total,
      paymentStatus: _normalizePaymentStatus(status),
      paidAmount: amount,
      paidAt: paidAt,
      paymentMethod: _normalizePaymentMethod(method) ?? 'transfer',
    );
  }

  String _normalizePaymentStatus(String? value) {
    final raw = (value ?? '').trim().toLowerCase();
    if (raw == 'paid' || raw == 'partial' || raw == 'unpaid') return raw;
    return 'unpaid';
  }

  String? _normalizePaymentMethod(String? value) {
    final raw = (value ?? '').trim().toLowerCase();
    const methods = {'transfer', 'cash', 'card', 'cheque', 'other'};
    return methods.contains(raw) ? raw : null;
  }

  num? _payloadNum(Object? value) {
    if (value is num) return value;
    if (value is String) return num.tryParse(value.replaceAll(',', '.'));
    return null;
  }

  DateTime? _payloadDate(Object? value) {
    if (value is DateTime) return value;
    if (value is String && value.trim().isNotEmpty) {
      return DateTime.tryParse(value) ??
          DateFormat('yyyy-MM-dd').tryParse(value, true);
    }
    return null;
  }

  void setUseBlocks(bool value) {
    if (_useBlocks == value) return;
    _useBlocks = value;
    notifyUi();
  }

  void setClientId(String? v) {
    _clientId = v;
    if (editingIssued && v != null) {
      final selected = clients.cast<GroupClient?>().firstWhere(
            (client) => client?.id == v,
            orElse: () => null,
          );
      final billing = selected?.billing?.toJson();
      if (billing != null) {
        _issuedClientSnapshot = Map<String, dynamic>.from(billing);
      }
    }
    _draftDirty = true;
    _draftSaveFailed = false;
    if (!editingIssued) _savedInvoice = null;
    _previewedPdf = false;
    _previewPdfBytes = null;
    _confirmSaveDraft = false;
    _refreshClientStats();
    notifyListeners();
  }

  void setConfirmSaveDraft(bool value) {
    if (_confirmSaveDraft == value) return;
    _confirmSaveDraft = value;
    notifyListeners();
  }

  void setCurrentStepIndex(int value) {
    if (_currentStepIndex == value) return;
    _currentStepIndex = value.clamp(0, 99);
    notifyListeners();
  }

  void releasePreviewSurface() {
    if (_previewPdfBytes == null) return;
    _previewPdfBytes = null;
    notifyListeners();
  }

  Future<BusinessBillingSettings> _loadBillingSettings() async {
    final cached = _billingSettings;
    if (cached != null) return cached;
    BusinessBillingSettings loaded;
    try {
      loaded = await _billingSettingsApi.load(group.id);
    } on BusinessBillingSettingsApiException catch (error) {
      // Older deployments do not expose billing settings yet. Invoice creation
      // must remain available there; use the app language until the optional
      // settings endpoint becomes available.
      if (error.statusCode != 404) rethrow;
      final localeLanguage = AuthenticatedHttpClient.preferredLanguageCode;
      loaded = BusinessBillingSettings(
        groupId: group.id,
        defaultInvoiceLanguage: localeLanguage == 'en' ? 'en' : 'es',
        requiresInitialConfiguration: false,
        canEdit: false,
      );
      debugPrint(
        '[InvoiceDraft] Billing settings are unavailable (404); '
        'using ${loaded.defaultInvoiceLanguage} as the invoice language.',
      );
    }
    _billingSettings = loaded;
    return loaded;
  }

  Future<String> _ensureInvoiceLanguage(BuildContext context) async {
    final current = _documentLanguage;
    if (current != null && (current == 'es' || current == 'en')) {
      return current;
    }

    var settings = await _loadBillingSettings();
    var language = settings.defaultInvoiceLanguage;
    if (settings.requiresInitialConfiguration) {
      if (!settings.canEdit) {
        throw Exception(
          Localizations.localeOf(context).languageCode == 'es'
              ? 'Un administrador debe configurar el idioma de facturación de la empresa.'
              : 'A business administrator must configure the invoice language.',
        );
      }
      language = await _showInitialInvoiceLanguageDialog(context);
      settings = await _billingSettingsApi.save(group.id, language);
      _billingSettings = settings;
    }
    _documentLanguage = language ?? 'es';
    _usesBusinessDefaultLanguage = true;
    return _documentLanguage!;
  }

  Future<void> prepareInvoiceLanguageOptions(BuildContext context) async {
    await _ensureInvoiceLanguage(context);
  }

  Future<String> _showInitialInvoiceLanguageDialog(BuildContext context) async {
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    var selected = AuthenticatedHttpClient.preferredLanguageCode;
    final result = await showHexoraDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) => StatefulBuilder(
        builder: (context, setDialogState) => AlertDialog(
          title: Text(isEs ? 'Idioma de facturación' : 'Invoice language'),
          content: SizedBox(
            width: 460,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(isEs
                    ? 'Selecciona el idioma predeterminado en el que deseas emitir las facturas de tu empresa.'
                    : 'Select the default language used to issue your business invoices.'),
                const SizedBox(height: 16),
                RadioListTile<String>(
                  value: 'es',
                  groupValue: selected,
                  title: const Text('Español (ES)'),
                  onChanged: (value) => setDialogState(() => selected = value!),
                ),
                RadioListTile<String>(
                  value: 'en',
                  groupValue: selected,
                  title: const Text('English (EN)'),
                  onChanged: (value) => setDialogState(() => selected = value!),
                ),
                const SizedBox(height: 8),
                Text(
                  isEs
                      ? 'Esta preferencia se guardará para futuras facturas. Podrás modificarla en cualquier momento desde Ajustes → Facturación.'
                      : 'This preference will be saved for future invoices. You can change it at any time in Settings → Billing.',
                  style: TextStyle(
                      color: Theme.of(context).colorScheme.onSurfaceVariant),
                ),
              ],
            ),
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(selected),
              child: Text(isEs ? 'Guardar y continuar' : 'Save and continue'),
            ),
          ],
        ),
      ),
    );
    return result ?? selected;
  }

  Future<void> changeDocumentLanguage(
    BuildContext context,
    String selection,
  ) async {
    if (editingIssued) return;
    final settings = await _loadBillingSettings();
    final resolved = selection == 'default'
        ? settings.defaultInvoiceLanguage ??
            await _ensureInvoiceLanguage(context)
        : selection;
    if (resolved != 'es' && resolved != 'en') return;
    _documentLanguage = resolved;
    _usesBusinessDefaultLanguage = selection == 'default';
    _draftDirty = true;
    _previewedPdf = false;
    _previewPdfBytes = null;
    notifyListeners();

    if (formKey.currentState?.validate() == true &&
        hasBillableEntries &&
        _clientId != null) {
      await saveDraft(context);
      final invoice = _savedInvoice;
      if (invoice != null) {
        final response = await _invoicesApi.previewPdf(invoice.id);
        _previewPdfBytes = InvoiceEditorPdf.validatePdf(response);
        _previewedPdf = true;
        notifyListeners();
      }
    }
  }

  @override
  void dispose() {
    _disposed = true;
    invoiceDate.dispose();
    dueDate.dispose();
    currency.dispose();
    notes.dispose();
    pdfUrl.dispose();
    discountAmountCtrl.dispose();
    discountPercentCtrl.dispose();
    for (final l in lines) {
      l.dispose();
    }
    for (final b in blocks) {
      b.dispose();
    }
    if (_ocrSub != null) {
      unawaited(_ocrSub!.cancel());
    }
    unawaited(_ocrFlow.dispose());
    super.dispose();
  }

  @override
  void notifyListeners() {
    if (_disposed) return;
    super.notifyListeners();
  }

  void _applyInitialInvoice(Invoice invoice) {
    _savedInvoice = invoice;
    _documentLanguage = invoice.documentLanguage;
    _usesBusinessDefaultLanguage = false;
    _editingDraftId = invoice.id.trim().isEmpty ? null : invoice.id.trim();
    final status = (invoice.status ?? '').trim().toLowerCase();
    _editingDraftMode = _editingDraftId != null && !status.contains('issue');
    _clientId = invoice.clientId.isNotEmpty ? invoice.clientId : _clientId;
    if (invoice.currency != null && invoice.currency!.trim().isNotEmpty) {
      currency.text = invoice.currency!.trim();
    }
    notes.text = invoice.notes?.trim() ?? '';
    final initialDiscountAmount = invoice.discountAmount;
    final initialDiscountPercent = invoice.discountPercent;
    if (initialDiscountAmount != null && initialDiscountAmount > 0) {
      discountAmountCtrl.text = initialDiscountAmount.toString();
      discountPercentCtrl.clear();
      _useDiscountPercent = false;
    } else if (initialDiscountPercent != null && initialDiscountPercent > 0) {
      discountPercentCtrl.text = initialDiscountPercent.toString();
      discountAmountCtrl.clear();
      _useDiscountPercent = true;
    } else {
      discountAmountCtrl.clear();
      discountPercentCtrl.clear();
    }
    if (invoice.pdfUrl != null) {
      pdfUrl.text = invoice.pdfUrl!.trim();
    }
    _draftPaymentPayload = null;
    _draftPaymentPayloadInvalid = false;
    _issuedClientSnapshot = Map<String, dynamic>.from(
      invoice.clientSnapshot?.toJson() ?? const {},
    );
    _issuedIssuerSnapshot = Map<String, dynamic>.from(
      invoice.issuerSnapshot?.toJson() ?? const {},
    );
    invoiceDate.value =
        invoice.issueDate ?? invoice.registeredAt ?? invoiceDate.value;

    final hasUsableBlocks = invoice.blocks.any(_blockHasBillableContent);
    final hasUsableLines = invoice.lines.any(
        (line) => line.description.trim().isNotEmpty && (line.unitPrice) > 0);
    _useBlocks = hasUsableBlocks || hasUsableLines;
    _resetDraftLines();
    _resetDraftBlocks();
    if (hasUsableBlocks) {
      final drafts = invoiceBlocksForEditor(invoice.blocks)
          .map(_draftFromBlock)
          .whereType<InvoiceBlockDraft>();
      blocks.addAll(drafts);
      if (blocks.isEmpty) {
        blocks.add(InvoiceBlockDraft.item());
      }
    } else if (hasUsableLines) {
      final sorted = [...invoice.lines]
        ..sort((a, b) => a.position.compareTo(b.position));
      blocks.addAll(sorted.map(_blockDraftFromLine));
      if (blocks.isEmpty) {
        blocks.add(InvoiceBlockDraft.item());
      }
    } else {
      final sorted = [...invoice.lines]
        ..sort((a, b) => a.position.compareTo(b.position));
      for (final line in sorted) {
        lines.add(_draftFromLine(line));
      }
      if (lines.isEmpty) {
        lines.add(LineDraft(position: 1));
      }
    }
    if (_editingDraftId != null) {
      _currentStepIndex = 2;
    }
    if (status.contains('issue')) {
      unawaited(refreshIssuedHistory());
    }
  }

  void setIssuedBillingSnapshots({
    required Map<String, dynamic> client,
    required Map<String, dynamic> issuer,
  }) {
    _issuedClientSnapshot = Map<String, dynamic>.from(client);
    _issuedIssuerSnapshot = Map<String, dynamic>.from(issuer);
    notifyUi();
  }

  Future<void> refreshIssuedHistory() async {
    final id = (_savedInvoice?.id ?? initialInvoice?.id ?? '').trim();
    if (id.isEmpty || !editingIssued) return;
    try {
      final payload = await _invoicesApi.getHistory(id);
      final raw = payload['history'];
      _issuedHistory = raw is List
          ? raw
              .whereType<Map>()
              .map((item) => Map<String, dynamic>.from(item))
              .toList(growable: false)
          : const [];
      notifyListeners();
    } catch (_) {
      // History failure must not block invoice editing.
    }
  }

  void setDiscountModePercent(bool value) {
    if (_useDiscountPercent == value) return;
    _useDiscountPercent = value;
    if (value) {
      discountAmountCtrl.clear();
    } else {
      discountPercentCtrl.clear();
    }
    notifyUi();
  }

  void setDiscountAmountText(String value) {
    if (discountReadOnly) return;
    if (_useDiscountPercent) return;
    notifyUi();
  }

  void setDiscountPercentText(String value) {
    if (discountReadOnly) return;
    if (!_useDiscountPercent) return;
    notifyUi();
  }

  Map<String, dynamic> buildDiscountPayload() {
    final amount = discountAmountValue;
    final percent = discountPercentValue;
    if (amount != null && amount > 0) {
      return {'discountAmount': amount};
    }
    if (percent != null && percent > 0) {
      return {'discountPercent': percent.clamp(0, 100)};
    }
    return const {
      'discountAmount': 0,
      'discountPercent': 0,
    };
  }

  bool _blockHasBillableContent(InvoiceBlock block) {
    final type = block.type.trim().toLowerCase();
    final isBillable = block.isBillable ??
        InvoiceBlockDraft.defaultBillableForType(block.type);
    if (!isBillable) return false;
    if (type == InvoiceBlockType.item) {
      return (block.description ?? '').trim().isNotEmpty &&
          (block.unitPrice ?? 0) > 0 &&
          (block.qty ?? 0) >= 0;
    }
    if (type == InvoiceBlockType.section) {
      return (block.title ?? '').trim().isNotEmpty &&
          (block.unitPrice ?? 0) > 0 &&
          (block.qty ?? 0) >= 0;
    }
    if (type == InvoiceBlockType.checklist) {
      final title = (block.title ?? '').trim();
      final firstItem = (block.items ?? const <InvoiceChecklistItem>[])
          .map((item) => item.text.trim())
          .firstWhere((text) => text.isNotEmpty, orElse: () => '');
      return (title.isNotEmpty || firstItem.isNotEmpty) &&
          (block.unitPrice ?? 0) > 0 &&
          (block.qty ?? 0) >= 0;
    }
    return false;
  }

  void _resetDraftLines() {
    for (final l in lines) {
      l.dispose();
    }
    lines.clear();
  }

  void _resetDraftBlocks() {
    for (final b in blocks) {
      b.dispose();
    }
    blocks.clear();
  }

  String _optionalDetailText(
    String? description, {
    String? conceptTitle,
    List<String>? conceptItems,
  }) {
    final detail = (description ?? '').trim();
    if (detail.isEmpty) return '';
    final title = (conceptTitle ?? '').trim();
    if (title.isNotEmpty && detail.toLowerCase() == title.toLowerCase()) {
      return '';
    }
    final items = (conceptItems ?? const <String>[])
        .map((item) => item.trim())
        .where((item) => item.isNotEmpty)
        .toList(growable: false);
    if (items.length == 1 &&
        detail.toLowerCase() == items.first.toLowerCase()) {
      return '';
    }
    return detail;
  }

  LineDraft _draftFromLine(InvoiceLine line) {
    final draft = LineDraft(
      position: line.position,
      id: line.id,
      evidenceBlobName: line.evidenceBlobName,
      sku: line.sku,
      conceptItems: line.conceptItems,
      conceptTitle: line.conceptTitle,
      serviceDate: line.serviceDate,
      unit: line.unit,
      unitLabel: line.unitLabel,
      isCompositeConcept: line.isCompositeConcept,
      parseMethod: line.parseMethod,
    );
    draft.description.text = _optionalDetailText(
      line.description,
      conceptTitle: line.conceptTitle,
      conceptItems: line.conceptItems,
    );
    draft.quantityCtrl.text = line.quantity.toString();
    draft.unitPriceCtrl.text = line.unitPrice.toString();
    draft.discountRateCtrl.text = line.discountRate.toString();
    draft.taxRateCtrl.text = line.taxRate.toString();
    return draft;
  }

  InvoiceBlockDraft _blockDraftFromLine(InvoiceLine line) {
    return InvoiceBlockDraft(
      type: InvoiceBlockType.item,
      sku: line.sku,
      conceptItems: line.conceptItems,
      conceptTitle: line.conceptTitle,
      serviceDate: line.serviceDate,
      isCompositeConcept: line.isCompositeConcept,
      description: _optionalDetailText(
        line.description,
        conceptTitle: line.conceptTitle,
        conceptItems: line.conceptItems,
      ),
      qty: line.quantity.toString(),
      unit: line.unitLabel ?? line.unit,
      unitPrice: line.unitPrice.toString(),
      discountRate: line.discountRate.toString(),
      taxRate: line.taxRate.toString(),
      isBillable: true,
    );
  }

  InvoiceBlockDraft _draftFromBlock(InvoiceBlock block) {
    final draft = InvoiceBlockDraft(
      type: block.type,
      sku: block.sku,
      conceptItems: block.conceptItems,
      conceptTitle: block.conceptTitle,
      serviceDate: block.serviceDate,
      serviceDateCleared: block.serviceDateCleared,
      isCompositeConcept: block.isCompositeConcept,
      description: _optionalDetailText(
        block.description,
        conceptTitle: block.conceptTitle,
        conceptItems: block.conceptItems,
      ),
      qty: block.qty?.toString(),
      unit: block.unit,
      unitPrice: block.unitPrice?.toString(),
      discountRate: block.discountRate?.toString(),
      taxRate: block.taxRate?.toString(),
      level: block.level?.toString(),
      isBillable: block.isBillable ??
          InvoiceBlockDraft.defaultBillableForType(block.type),
      title: block.title,
      dateValue: block.value,
      text: block.text,
      checklistItems: block.items
          ?.map((item) => InvoiceChecklistItemDraft(
                initialText: item.text,
                checked: item.checked,
              ))
          .toList(),
    );
    if (draft.type == InvoiceBlockType.checklist &&
        draft.checklistItems.isEmpty) {
      draft.checklistItems.add(InvoiceChecklistItemDraft());
    }
    return draft;
  }

  // --- actions ---
  Future<void> pickDate(
    BuildContext context,
    ValueNotifier<DateTime?> target, {
    DateTime? firstAllowedDate,
  }) async {
    final now = DateTime.now();
    final defaultFirstDate = DateTime(now.year - 1);
    final lastDate = DateTime(now.year + 2);
    final normalizedAllowedDate = firstAllowedDate == null
        ? null
        : DateTime(
            firstAllowedDate.year,
            firstAllowedDate.month,
            firstAllowedDate.day,
          );
    final requestedFirstDate = normalizedAllowedDate != null &&
            normalizedAllowedDate.isAfter(defaultFirstDate)
        ? normalizedAllowedDate
        : defaultFirstDate;
    final firstDate =
        requestedFirstDate.isAfter(lastDate) ? lastDate : requestedFirstDate;
    final candidate = target.value ?? normalizedAllowedDate ?? now;
    final initialDate = candidate.isBefore(firstDate)
        ? firstDate
        : candidate.isAfter(lastDate)
            ? lastDate
            : candidate;
    final selected = await showDatePicker(
      context: context,
      initialDate: initialDate,
      firstDate: firstDate,
      lastDate: lastDate,
    );
    if (selected != null) {
      target.value = selected;
      _draftDirty = true;
      _draftSaveFailed = false;
      if (!editingIssued) _savedInvoice = null;
      notifyListeners();
    }
  }

  Future<void> _refreshClientStats() async {
    final requestRevision = ++_clientStatsRequestRevision;
    final requestedClientId = _clientId;
    _loadingClientStats = true;
    _issuedThisMonthCount = 0;
    _clientIssuedCount = 0;
    _clientIssuedTotal = 0;
    _clientCurrentInvoices = const [];
    _clientDraftCount = 0;
    _clientPastInvoices = const [];
    notifyListeners();
    try {
      final now = DateTime.now();
      final results = await Future.wait([
        _invoicesApi.listByGroup(group.id, status: 'issued'),
        _invoicesApi.listByGroup(group.id, status: 'draft'),
      ]);
      if (_disposed ||
          requestRevision != _clientStatsRequestRevision ||
          requestedClientId != _clientId) {
        return;
      }
      final issued = results[0];
      final drafts = results[1];

      // The group list endpoint intentionally returns compact invoice
      // summaries and omits line/block descriptions. Hydrate the selected
      // client's records from the detail endpoint so the history can show
      // the actual saved concepts without changing the list API contract.
      final issuedForClient = requestedClientId == null
          ? const <Invoice>[]
          : issued
              .where((invoice) => invoice.clientId == requestedClientId)
              .toList(growable: false);
      final detailedIssued = await Future.wait(
        issuedForClient.map(_loadInvoiceDetails),
      );
      if (_disposed ||
          requestRevision != _clientStatsRequestRevision ||
          requestedClientId != _clientId) {
        return;
      }
      final detailedById = <String, Invoice>{
        for (final invoice in detailedIssued)
          if (invoice != null && invoice.id.trim().isNotEmpty)
            invoice.id: invoice,
      };
      final hydratedIssued = issued
          .map((invoice) => detailedById[invoice.id] ?? invoice)
          .toList(growable: false);

      _pendingDraftsCount = drafts.length;
      _pendingDrafts = drafts;
      if (requestedClientId != null) {
        DateTime? invoiceDate(Invoice invoice) =>
            invoice.issueDate ?? invoice.issuedAt ?? invoice.registeredAt;

        final clientIssued = hydratedIssued.where((inv) {
          return inv.clientId == requestedClientId;
        }).toList();
        _clientIssuedCount = clientIssued.length;
        _clientIssuedTotal = clientIssued.fold<num>(
          0,
          (sum, inv) => sum + (inv.total ?? 0),
        );

        _issuedThisMonthCount = clientIssued.where((inv) {
          if (inv.clientId != requestedClientId) return false;
          final d = invoiceDate(inv);
          if (d == null) return false;
          return d.year == now.year && d.month == now.month;
        }).length;

        _clientCurrentInvoices = clientIssued.where((inv) {
          final d = invoiceDate(inv);
          if (d == null) return false;
          return d.year == now.year && d.month == now.month;
        }).toList()
          ..sort((a, b) {
            final da = invoiceDate(a);
            final db = invoiceDate(b);
            if (da == null && db == null) return 0;
            if (da == null) return 1;
            if (db == null) return -1;
            return db.compareTo(da);
          });

        _clientDraftCount = drafts.where((inv) {
          if (inv.clientId != requestedClientId) return false;
          final d = invoiceDate(inv);
          if (d == null) return false;
          return d.year == now.year && d.month == now.month;
        }).length;

        _clientPastInvoices = clientIssued.where((inv) {
          if (inv.clientId != requestedClientId) return false;
          final d = invoiceDate(inv);
          if (d == null) return true;
          return !(d.year == now.year && d.month == now.month);
        }).toList()
          ..sort((a, b) {
            final da = invoiceDate(a);
            final db = invoiceDate(b);
            if (da == null && db == null) return 0;
            if (da == null) return 1;
            if (db == null) return -1;
            return db.compareTo(da);
          });
      }
    } catch (_) {
      // Keep the selected client's cleared state instead of showing stale
      // values from the previously selected client.
    } finally {
      if (!_disposed && requestRevision == _clientStatsRequestRevision) {
        _loadingClientStats = false;
        notifyListeners();
      }
    }
  }

  Future<Invoice?> _loadInvoiceDetails(Invoice invoice) async {
    if (invoice.id.trim().isEmpty ||
        invoice.lines.isNotEmpty ||
        invoice.blocks.isNotEmpty ||
        invoice.conceptSummaries.isNotEmpty) {
      return invoice;
    }
    try {
      return await _invoicesApi.getById(invoice.id);
    } catch (_) {
      return invoice;
    }
  }

  Future<Uint8List> fetchHistoricalPdf(String invoiceId) async {
    final r = await _invoicesApi.previewPdf(invoiceId);
    return InvoiceEditorPdf.validatePdf(r);
  }
}
