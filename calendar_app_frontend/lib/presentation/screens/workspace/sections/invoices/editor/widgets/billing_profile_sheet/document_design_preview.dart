import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/dialogs/hexora_dialog_route.dart';
import 'package:hexora/presentation/shared/widgets/documents/pdf_inline_preview.dart';
import 'package:hexora/services/invoicing/billing_profile_api.dart';
import 'package:intl/intl.dart';

/// Document kinds the design preview can show.
enum DocumentPreviewKind { invoice, receipt, quotation }

/// Business details shown as the issuer of the sample document. Empty values
/// fall back to neutral sample text so the preview never looks blank.
class DocumentPreviewIssuer {
  const DocumentPreviewIssuer({
    this.legalName = '',
    this.taxId = '',
    this.addressLines = const [],
    this.email = '',
    this.iban = '',
    this.logoUrl,
    this.currency = 'EUR',
    this.vatRate = 21,
    this.language,
  });

  final String legalName;
  final String taxId;
  final List<String> addressLines;
  final String email;
  final String iban;
  final String? logoUrl;
  final String currency;
  final num vatRate;

  /// Document language from the billing profile; only `es` and `en` change
  /// the sample's labels, anything else follows the app language.
  final String? language;
}

/// Parses a `#RRGGBB` accent color, or returns null when it is not valid.
Color? parseDocumentAccent(String raw) {
  final normalized = raw.trim().toUpperCase();
  if (!RegExp(r'^#[0-9A-F]{6}$').hasMatch(normalized)) return null;
  return Color(int.parse('FF${normalized.substring(1)}', radix: 16));
}

const _fallbackAccent = Color(0xFF2F7D2C);

/// ISO 216 A4 proportion (height / width).
const double kA4AspectRatio = 297 / 210;

/// Live preview of the document design with sample data, rendered locally so
/// that no document is created, stored or numbered. Updates are debounced
/// while the user edits the accent color or switches layout.
class DocumentDesignPreview extends StatefulWidget {
  const DocumentDesignPreview({
    super.key,
    this.groupId = '',
    this.previewApi,
    required this.colorController,
    required this.layoutController,
    this.fontController,
    this.sizeController,
    this.issuer = const DocumentPreviewIssuer(),
    this.maxPageHeight,
    this.showExpandAction = true,
    this.initialKind = DocumentPreviewKind.invoice,
    this.debounce = const Duration(milliseconds: 180),
  });

  final TextEditingController colorController;
  final TextEditingController layoutController;
  final TextEditingController? fontController;
  final TextEditingController? sizeController;
  final String groupId;
  final BillingProfileApi? previewApi;
  final DocumentPreviewIssuer issuer;

  /// Upper bound for the rendered page height; the width follows from A4.
  final double? maxPageHeight;
  final bool showExpandAction;
  final DocumentPreviewKind initialKind;
  final Duration debounce;

  @override
  State<DocumentDesignPreview> createState() => _DocumentDesignPreviewState();
}

class _DocumentDesignPreviewState extends State<DocumentDesignPreview> {
  late DocumentPreviewKind _kind = widget.initialKind;
  late String _layout = widget.layoutController.text;
  late Color _accent =
      parseDocumentAccent(widget.colorController.text) ?? _fallbackAccent;
  Timer? _debounce;
  Timer? _pdfDebounce;
  bool _pending = false;
  bool _pdfLoading = false;
  Uint8List? _invoicePdf;
  int? _pdfErrorStatus;
  int _pdfRequestId = 0;

  @override
  void initState() {
    super.initState();
    widget.colorController.addListener(_scheduleUpdate);
    widget.layoutController.addListener(_scheduleUpdate);
    widget.fontController?.addListener(_scheduleUpdate);
    widget.sizeController?.addListener(_scheduleUpdate);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _schedulePdfPreview();
    });
  }

  @override
  void didUpdateWidget(covariant DocumentDesignPreview oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.colorController != widget.colorController) {
      oldWidget.colorController.removeListener(_scheduleUpdate);
      widget.colorController.addListener(_scheduleUpdate);
    }
    if (oldWidget.layoutController != widget.layoutController) {
      oldWidget.layoutController.removeListener(_scheduleUpdate);
      widget.layoutController.addListener(_scheduleUpdate);
    }
    if (oldWidget.fontController != widget.fontController) {
      oldWidget.fontController?.removeListener(_scheduleUpdate);
      widget.fontController?.addListener(_scheduleUpdate);
    }
    if (oldWidget.sizeController != widget.sizeController) {
      oldWidget.sizeController?.removeListener(_scheduleUpdate);
      widget.sizeController?.addListener(_scheduleUpdate);
    }
    if (oldWidget.groupId != widget.groupId ||
        oldWidget.previewApi != widget.previewApi ||
        oldWidget.issuer.language != widget.issuer.language) {
      _schedulePdfPreview();
    }
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _pdfDebounce?.cancel();
    widget.colorController.removeListener(_scheduleUpdate);
    widget.layoutController.removeListener(_scheduleUpdate);
    widget.fontController?.removeListener(_scheduleUpdate);
    widget.sizeController?.removeListener(_scheduleUpdate);
    super.dispose();
  }

  void _scheduleUpdate() {
    _debounce?.cancel();
    if (!_pending && mounted) setState(() => _pending = true);
    _debounce = Timer(widget.debounce, _applyUpdate);
    _schedulePdfPreview();
  }

  bool get _hasValidPdfInput =>
      widget.groupId.trim().isNotEmpty &&
      widget.previewApi != null &&
      parseDocumentAccent(widget.colorController.text) != null;

  void _schedulePdfPreview() {
    _pdfDebounce?.cancel();
    ++_pdfRequestId;
    final canLoad = _kind == DocumentPreviewKind.invoice && _hasValidPdfInput;
    if (mounted) {
      setState(() {
        _invoicePdf = null;
        _pdfLoading = canLoad;
        _pdfErrorStatus = null;
      });
    }
    if (!canLoad) return;
    _pdfDebounce =
        Timer(const Duration(milliseconds: 450), _loadInvoicePreview);
  }

  Future<void> _loadInvoicePreview() async {
    if (_kind != DocumentPreviewKind.invoice || !_hasValidPdfInput) return;
    final requestId = ++_pdfRequestId;
    setState(() {
      _pdfLoading = true;
      _invoicePdf = null;
      _pdfErrorStatus = null;
    });
    try {
      final bytes = await widget.previewApi!.previewInvoiceDesign(
        groupId: widget.groupId,
        layout: widget.layoutController.text,
        fontFamily: widget.fontController?.text ?? 'Inter',
        fontScale: double.tryParse(widget.sizeController?.text ?? '1') ?? 1,
        accentColor: widget.colorController.text.trim().toUpperCase(),
        language: _spanish(context, widget.issuer) ? 'es' : 'en',
      );
      if (!mounted || requestId != _pdfRequestId) return;
      setState(() {
        _invoicePdf = bytes;
        _pdfLoading = false;
      });
    } catch (error) {
      if (!mounted || requestId != _pdfRequestId) return;
      setState(() {
        _invoicePdf = null;
        _pdfLoading = false;
        _pdfErrorStatus =
            error is BillingProfilePreviewException ? error.statusCode : null;
      });
    }
  }

  void _applyUpdate() {
    if (!mounted) return;
    setState(() {
      _pending = false;
      _layout = widget.layoutController.text;
      // An incomplete HEX value keeps the last valid accent instead of
      // flashing the default color while the user types.
      _accent = parseDocumentAccent(widget.colorController.text) ?? _accent;
    });
  }

  Future<void> _openFullScreen() {
    return showHexoraDialog<void>(
      context: context,
      builder: (_) => _FullScreenDocumentPreview(
        invoicePdf: _invoicePdf,
        colorController: widget.colorController,
        layoutController: widget.layoutController,
        fontController: widget.fontController,
        sizeController: widget.sizeController,
        issuer: widget.issuer,
        initialKind: _kind,
      ),
    );
  }

  void _selectKind(DocumentPreviewKind kind) {
    setState(() {
      _kind = kind;
      if (kind != DocumentPreviewKind.invoice) _pdfLoading = false;
    });
    if (kind == DocumentPreviewKind.invoice) {
      _schedulePdfPreview();
    } else {
      _pdfDebounce?.cancel();
      ++_pdfRequestId;
    }
  }

  @override
  Widget build(BuildContext context) {
    final es = _spanish(context, widget.issuer);
    final cs = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    return Column(
      key: const ValueKey('document-design-preview'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                es ? 'Vista previa' : 'Preview',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style:
                    textTheme.labelLarge?.copyWith(fontWeight: FontWeight.w700),
              ),
            ),
            if (_pending)
              Padding(
                padding: const EdgeInsets.only(right: 8),
                child: SizedBox(
                  key: const ValueKey('document-preview-updating'),
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(
                    strokeWidth: 2,
                    color: cs.primary,
                  ),
                ),
              ),
            if (widget.showExpandAction)
              IconButton(
                key: const ValueKey('document-preview-expand'),
                tooltip: es ? 'Ver a pantalla completa' : 'Open full screen',
                visualDensity: VisualDensity.compact,
                onPressed: _openFullScreen,
                icon: const Icon(Icons.open_in_full_rounded, size: 18),
              ),
          ],
        ),
        const SizedBox(height: 6),
        DocumentKindTabs(
          value: _kind,
          spanish: es,
          onChanged: _selectKind,
        ),
        const SizedBox(height: 10),
        if (_kind == DocumentPreviewKind.invoice)
          _InvoicePdfDesignPreview(
            bytes: _invoicePdf,
            loading: _pdfLoading,
            errorStatus: _pdfErrorStatus,
            validInput: _hasValidPdfInput,
            spanish: es,
            height: widget.maxPageHeight ?? 560,
            onRetry: _loadInvoicePreview,
          )
        else
          DocumentPreviewCanvas(
            maxPageHeight: widget.maxPageHeight,
            child: DocumentSamplePage(
              kind: _kind,
              layout: _layout,
              fontFamily: widget.fontController?.text ?? 'Inter',
              fontScale: double.tryParse(widget.sizeController?.text ?? '1') ?? 1,
              accent: _accent,
              issuer: widget.issuer,
              spanish: es,
            ),
          ),
        const SizedBox(height: 6),
        Text(
          es
              ? _kind == DocumentPreviewKind.invoice
                  ? 'PDF real con datos de ejemplo. Los datos del emisor se actualizan después de guardar.'
                  : 'Vista orientativa con datos de ejemplo. Abre un documento para ver su PDF exacto.'
              : _kind == DocumentPreviewKind.invoice
                  ? 'Actual PDF with sample data. Issuer details update after saving.'
                  : 'Illustrative sample data. Open a document to see its exact PDF.',
          textAlign: TextAlign.center,
          style: textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
        ),
      ],
    );
  }
}

bool _spanish(BuildContext context, DocumentPreviewIssuer issuer) {
  final lang = (issuer.language ?? '').trim().toLowerCase();
  if (lang == 'es') return true;
  if (lang == 'en') return false;
  return Localizations.localeOf(context).languageCode == 'es';
}

class _InvoicePdfDesignPreview extends StatelessWidget {
  const _InvoicePdfDesignPreview({
    required this.bytes,
    required this.loading,
    required this.errorStatus,
    required this.validInput,
    required this.spanish,
    required this.height,
    required this.onRetry,
  });

  final Uint8List? bytes;
  final bool loading;
  final int? errorStatus;
  final bool validInput;
  final bool spanish;
  final double height;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    if (bytes != null) {
      return PdfInlinePreview(
        key: const ValueKey('invoice-design-pdf-preview'),
        bytes: bytes!,
        height: height,
        showToolbar: false,
      );
    }
    final cs = Theme.of(context).colorScheme;
    final message = !validInput
        ? (spanish
            ? 'Introduce un color válido para ver el PDF.'
            : 'Enter a valid colour to preview the PDF.')
        : errorStatus == 401
            ? (spanish
                ? 'Tu sesión ha caducado. Vuelve a iniciar sesión para ver el PDF.'
                : 'Your session has expired. Sign in again to view the PDF.')
            : errorStatus == 403
                ? (spanish
                    ? 'No tienes permiso para ver esta vista previa.'
                    : 'You do not have permission to view this preview.')
                : null;
    return Container(
      key: const ValueKey('invoice-design-pdf-placeholder'),
      height: 180,
      alignment: Alignment.center,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: cs.outlineVariant),
      ),
      child: loading
          ? const CircularProgressIndicator()
          : message != null
              ? Text(message, textAlign: TextAlign.center)
              : TextButton.icon(
                  onPressed: onRetry,
                  icon: const Icon(Icons.refresh_rounded),
                  label: Text(spanish
                      ? 'No se pudo cargar el PDF. Reintentar'
                      : 'Could not load the PDF. Retry'),
                ),
    );
  }
}

/// Factura / Recibo / Presupuesto selector with equal-width segments.
class DocumentKindTabs extends StatelessWidget {
  const DocumentKindTabs({
    super.key,
    required this.value,
    required this.onChanged,
    required this.spanish,
  });

  final DocumentPreviewKind value;
  final ValueChanged<DocumentPreviewKind> onChanged;
  final bool spanish;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final selectedFill =
        Color.alphaBlend(cs.primary.withValues(alpha: 0.10), cs.surface);
    return Container(
      padding: const EdgeInsets.all(3),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.7)),
      ),
      child: Row(
        children: [
          for (final kind in DocumentPreviewKind.values)
            Expanded(
              child: Semantics(
                selected: kind == value,
                button: true,
                child: InkWell(
                  key: ValueKey('document-preview-tab-${kind.name}'),
                  borderRadius: BorderRadius.circular(8),
                  onTap: () => onChanged(kind),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    height: 34,
                    alignment: Alignment.center,
                    padding: const EdgeInsets.symmetric(horizontal: 4),
                    decoration: BoxDecoration(
                      color: kind == value ? selectedFill : Colors.transparent,
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      documentKindLabel(kind, spanish: spanish),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: textTheme.labelMedium?.copyWith(
                        fontWeight:
                            kind == value ? FontWeight.w700 : FontWeight.w500,
                        color: kind == value ? cs.primary : cs.onSurfaceVariant,
                      ),
                    ),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

String documentKindLabel(DocumentPreviewKind kind, {required bool spanish}) {
  switch (kind) {
    case DocumentPreviewKind.invoice:
      return spanish ? 'Factura' : 'Invoice';
    case DocumentPreviewKind.receipt:
      return spanish ? 'Recibo' : 'Receipt';
    case DocumentPreviewKind.quotation:
      return spanish ? 'Presupuesto' : 'Quotation';
  }
}

/// Sizes an A4 page to the available width (and optional height) without
/// stretching it, then scales the fixed-size page to fit.
class DocumentPreviewCanvas extends StatelessWidget {
  const DocumentPreviewCanvas({
    super.key,
    required this.child,
    this.maxPageHeight,
  });

  final Widget child;
  final double? maxPageHeight;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return LayoutBuilder(
      builder: (context, constraints) {
        var width = constraints.maxWidth;
        final heightLimit = [
          if (maxPageHeight != null) maxPageHeight!,
          if (constraints.maxHeight.isFinite) constraints.maxHeight,
        ];
        for (final limit in heightLimit) {
          if (width * kA4AspectRatio > limit) width = limit / kA4AspectRatio;
        }
        return Center(
          child: SizedBox(
            key: const ValueKey('document-preview-page'),
            width: width,
            child: AspectRatio(
              aspectRatio: 1 / kA4AspectRatio,
              child: DecoratedBox(
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(4),
                  border: Border.all(
                      color: cs.outlineVariant.withValues(alpha: 0.8)),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.06),
                      blurRadius: 12,
                      offset: const Offset(0, 4),
                    ),
                  ],
                ),
                // The page is laid out at its natural A4 size in points and
                // scaled down as a whole, so nothing is cropped.
                child: FittedBox(
                  fit: BoxFit.contain,
                  child: SizedBox(
                    width: DocumentSamplePage.pageWidth,
                    height: DocumentSamplePage.pageHeight,
                    child: child,
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _FullScreenDocumentPreview extends StatefulWidget {
  const _FullScreenDocumentPreview({
    required this.invoicePdf,
    required this.colorController,
    required this.layoutController,
    this.fontController,
    this.sizeController,
    required this.issuer,
    required this.initialKind,
  });

  final TextEditingController colorController;
  final Uint8List? invoicePdf;
  final TextEditingController layoutController;
  final TextEditingController? fontController;
  final TextEditingController? sizeController;
  final DocumentPreviewIssuer issuer;
  final DocumentPreviewKind initialKind;

  @override
  State<_FullScreenDocumentPreview> createState() =>
      _FullScreenDocumentPreviewState();
}

class _FullScreenDocumentPreviewState
    extends State<_FullScreenDocumentPreview> {
  late DocumentPreviewKind _kind = widget.initialKind;

  @override
  Widget build(BuildContext context) {
    final es = _spanish(context, widget.issuer);
    final cs = Theme.of(context).colorScheme;
    final accent =
        parseDocumentAccent(widget.colorController.text) ?? _fallbackAccent;
    return Dialog.fullscreen(
      key: const ValueKey('document-preview-fullscreen'),
      backgroundColor:
          Color.alphaBlend(cs.primary.withValues(alpha: 0.05), cs.surface),
      child: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      es ? 'Vista previa del documento' : 'Document preview',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context)
                          .textTheme
                          .titleMedium
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  IconButton(
                    key: const ValueKey('document-preview-close'),
                    tooltip: MaterialLocalizations.of(context).closeButtonLabel,
                    onPressed: () => Navigator.of(context).pop(),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 420),
                  child: DocumentKindTabs(
                    value: _kind,
                    spanish: es,
                    onChanged: (kind) => setState(() => _kind = kind),
                  ),
                ),
              ),
              const SizedBox(height: 12),
              Expanded(
                child: _kind == DocumentPreviewKind.invoice &&
                        widget.invoicePdf != null
                    ? LayoutBuilder(
                        builder: (context, constraints) => PdfInlinePreview(
                          bytes: widget.invoicePdf!,
                          height: constraints.maxHeight,
                        ),
                      )
                    : InteractiveViewer(
                        maxScale: 4,
                        child: DocumentPreviewCanvas(
                          child: DocumentSamplePage(
                            kind: _kind,
                            layout: widget.layoutController.text,
        fontFamily: widget.fontController?.text ?? 'Inter',
        fontScale: double.tryParse(widget.sizeController?.text ?? '1') ?? 1,
                            accent: accent,
                            issuer: widget.issuer,
                            spanish: es,
                          ),
                        ),
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Line {
  const _Line(this.es, this.en, this.qty, this.price);
  final String es;
  final String en;
  final num qty;
  final num price;
  num get amount => qty * price;
}

const _sampleLines = [
  _Line('Mantenimiento mensual', 'Monthly maintenance', 1, 120),
  _Line('Revisión técnica in situ', 'On-site technical review', 2, 45),
  _Line('Material y repuestos', 'Materials and spare parts', 1, 38.5),
];

/// One A4 page of sample content in the selected design, laid out in PDF
/// points (595 × 842). Only for display: it never feeds real documents.
class DocumentSamplePage extends StatelessWidget {
  const DocumentSamplePage({
    super.key,
    required this.kind,
    required this.layout,
    this.fontFamily = 'Inter',
    this.fontScale = 1,
    required this.accent,
    required this.issuer,
    required this.spanish,
  });

  static const double pageWidth = 595;
  static const double pageHeight = 842;

  final DocumentPreviewKind kind;
  final String layout;
  final String fontFamily;
  final double fontScale;
  final Color accent;
  final DocumentPreviewIssuer issuer;
  final bool spanish;

  bool get _compact => layout == 'compact';
  bool get _modern => layout == 'modern';

  static const _ink = Color(0xFF1F2933);
  static const _muted = Color(0xFF616E7C);
  static const _rule = Color(0xFFE4E7EB);

  String _t(String es, String en) => spanish ? es : en;

  @override
  Widget build(BuildContext context) {
    final base = (_compact ? 8.5 : 9.5) * fontScale;
    final margin = _compact ? 28.0 : 40.0;
    final gap = _compact ? 12.0 : 20.0;
    final onAccent =
        ThemeData.estimateBrightnessForColor(accent) == Brightness.dark
            ? Colors.white
            : _ink;
    final format = NumberFormat.currency(
      locale: spanish ? 'es_ES' : 'en_GB',
      name: issuer.currency.trim().isEmpty ? 'EUR' : issuer.currency.trim(),
      symbol: NumberFormat.simpleCurrency(
        name: issuer.currency.trim().isEmpty ? 'EUR' : issuer.currency.trim(),
      ).currencySymbol,
    );
    final subtotal =
        _sampleLines.fold<num>(0, (sum, line) => sum + line.amount);
    final vatRate = issuer.vatRate.isFinite ? issuer.vatRate : 21;
    final vat = subtotal * vatRate / 100;
    final total = subtotal + vat;

    final style = TextStyle(
      fontFamily: fontFamily,
      fontSize: base,
      color: _ink,
      height: 1.35,
    );

    // Fixed document rendering: ignore the reader's UI text scale so the
    // scaled A4 page keeps the layout the PDF would have.
    return MediaQuery.withNoTextScaling(
      child: DefaultTextStyle(
        style: style,
        child: ColoredBox(
          color: Colors.white,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (_modern)
                _modernHeader(base, margin, onAccent)
              else
                Padding(
                  padding: EdgeInsets.fromLTRB(margin, margin, margin, 0),
                  child: _compact ? _compactHeader(base) : _plainHeader(base),
                ),
              Expanded(
                child: Padding(
                  padding: EdgeInsets.fromLTRB(
                      margin, _modern ? gap : gap * 0.8, margin, margin * .7),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      _parties(base),
                      SizedBox(height: gap),
                      _table(base, format, onAccent),
                      SizedBox(height: gap * 0.8),
                      Align(
                        alignment: Alignment.centerRight,
                        child: _totals(base, format, subtotal, vat, total,
                            vatRate, onAccent),
                      ),
                      const Spacer(),
                      _footer(base),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  String get _title => documentKindLabel(kind, spanish: spanish).toUpperCase();

  String get _number {
    switch (kind) {
      case DocumentPreviewKind.invoice:
        return _t('EJEMPLO-F-0001', 'SAMPLE-INV-0001');
      case DocumentPreviewKind.receipt:
        return _t('EJEMPLO-R-0001', 'SAMPLE-RCP-0001');
      case DocumentPreviewKind.quotation:
        return _t('EJEMPLO-P-0001', 'SAMPLE-QUO-0001');
    }
  }

  List<(String, String)> get _meta {
    switch (kind) {
      case DocumentPreviewKind.invoice:
        return [
          (_t('Fecha', 'Date'), '15/01/2026'),
          (_t('Vencimiento', 'Due date'), '14/02/2026'),
        ];
      case DocumentPreviewKind.receipt:
        return [
          (_t('Fecha de pago', 'Payment date'), '15/01/2026'),
          (
            _t('Forma de pago', 'Payment method'),
            _t('Transferencia', 'Transfer')
          ),
        ];
      case DocumentPreviewKind.quotation:
        return [
          (_t('Fecha', 'Date'), '15/01/2026'),
          (_t('Válido hasta', 'Valid until'), '14/02/2026'),
        ];
    }
  }

  Widget _logo(double height, {Color? onBand}) {
    final url = (issuer.logoUrl ?? '').trim();
    final placeholder = Container(
      key: const ValueKey('document-preview-logo-placeholder'),
      height: height,
      width: height * 2.2,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: (onBand ?? accent).withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(6),
      ),
      child: Text(
        _t('TU LOGO', 'YOUR LOGO'),
        style: TextStyle(
          fontSize: height * 0.26,
          fontWeight: FontWeight.w800,
          letterSpacing: 1,
          color: onBand ?? accent,
        ),
      ),
    );
    if (url.isEmpty) return placeholder;
    return ConstrainedBox(
      constraints: BoxConstraints(maxHeight: height, maxWidth: height * 3),
      child: Image.network(
        url,
        key: const ValueKey('document-preview-logo'),
        fit: BoxFit.contain,
        loadingBuilder: (_, child, progress) => progress == null
            ? child
            : SizedBox(
                height: height,
                width: height * 2.2,
                child: const Center(
                  child: SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 1.5),
                  ),
                ),
              ),
        errorBuilder: (_, __, ___) => placeholder,
      ),
    );
  }

  Widget _titleBlock(double base, {Color? color, bool alignEnd = true}) {
    final c = color ?? accent;
    return Column(
      crossAxisAlignment:
          alignEnd ? CrossAxisAlignment.end : CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text(
          _title,
          style: TextStyle(
            fontSize: _compact ? base * 1.9 : base * 2.3,
            fontWeight: FontWeight.w800,
            letterSpacing: 1.2,
            color: c,
            height: 1.1,
          ),
        ),
        SizedBox(height: base * 0.4),
        Text(_number,
            style: TextStyle(
                fontWeight: FontWeight.w700,
                color: color ?? _ink,
                fontSize: base)),
        for (final (label, value) in _meta)
          Text('$label: $value',
              style: TextStyle(
                  color: color?.withValues(alpha: 0.85) ?? _muted,
                  fontSize: base * 0.92)),
      ],
    );
  }

  Widget _plainHeader(double base) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _logo(_compact ? 34 : 46),
            const Spacer(),
            _titleBlock(base),
          ],
        ),
        SizedBox(height: _compact ? 8 : 14),
        Container(height: _compact ? 1.2 : 2, color: accent),
      ],
    );
  }

  Widget _compactHeader(double base) {
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(crossAxisAlignment: CrossAxisAlignment.center, children: [
        _logo(30),
        const SizedBox(width: 8),
        Expanded(child: Text(
          issuer.legalName.trim().isEmpty ? _t('Tu empresa S.L.', 'Your Company Ltd.') : issuer.legalName,
          style: TextStyle(fontWeight: FontWeight.w700, fontSize: base),
        )),
        const SizedBox(width: 16),
        Flexible(child: Column(crossAxisAlignment: CrossAxisAlignment.end, children: [
          Text(_title, style: TextStyle(color: accent, fontSize: base * 1.8,
            fontWeight: FontWeight.w800, letterSpacing: .6)),
          Text(_number, style: const TextStyle(fontWeight: FontWeight.w700)),
          Wrap(spacing: 8, runSpacing: 2, alignment: WrapAlignment.end, children: [
            for (final (label, value) in _meta)
              Text('$label: $value', style: TextStyle(color: _muted, fontSize: base * .9)),
          ]),
        ])),
      ]),
      const SizedBox(height: 8),
      Container(height: 1.5, color: accent),
    ]);
  }

  Widget _modernHeader(double base, double margin, Color onAccent) {
    return Container(
      margin: EdgeInsets.fromLTRB(margin, margin * .7, margin, 0),
      decoration: BoxDecoration(color: accent, borderRadius: BorderRadius.circular(10)),
      padding: const EdgeInsets.all(18),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.center,
        children: [
          Container(
            padding: const EdgeInsets.all(6),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(8),
            ),
            child: _logo(40),
          ),
          const SizedBox(width: 12),
          Expanded(child: Text(
            issuer.legalName.trim().isEmpty ? _t('Tu empresa S.L.', 'Your Company Ltd.') : issuer.legalName,
            style: TextStyle(color: onAccent, fontWeight: FontWeight.w700, fontSize: base),
          )),
          const SizedBox(width: 20),
          Flexible(child: _titleBlock(base, color: onAccent)),
        ],
      ),
    );
  }

  Widget _parties(double base) {
    final issuerName = issuer.legalName.trim().isEmpty
        ? _t('Tu empresa S.L.', 'Your Company Ltd.')
        : issuer.legalName.trim();
    final issuerLines = [
      if (issuer.taxId.trim().isNotEmpty)
        '${_t('NIF', 'Tax ID')}: ${issuer.taxId.trim()}'
      else
        '${_t('NIF', 'Tax ID')}: B00000000',
      ...(issuer.addressLines.where((l) => l.trim().isNotEmpty).isEmpty
          ? [_t('Calle Mayor 1, 28001 Madrid', '1 High Street, London')]
          : issuer.addressLines.where((l) => l.trim().isNotEmpty)),
      if (issuer.email.trim().isNotEmpty) issuer.email.trim(),
    ];
    final customerLines = [
      '${_t('NIF', 'Tax ID')}: 12345678Z',
      _t('Avda. de la Constitución 25, 41001 Sevilla',
          '25 Market Road, Manchester'),
      _t('cliente@ejemplo.com', 'client@example.com'),
    ];
    final customerLabel = kind == DocumentPreviewKind.receipt
        ? _t('Recibido de', 'Received from')
        : _t('Cliente', 'Customer');
    Widget party(String label, String name, List<String> lines) {
      final box = Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label.toUpperCase(),
              style: TextStyle(
                  fontSize: base * 0.8,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.8,
                  color: accent)),
          SizedBox(height: base * 0.35),
          Text(name,
              maxLines: _modern ? null : 1,
              overflow: _modern ? TextOverflow.visible : TextOverflow.ellipsis,
              style: const TextStyle(fontWeight: FontWeight.w700)),
          for (final line in lines)
            Text(line,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: const TextStyle(color: _muted)),
        ],
      );
      if (_compact) {
        return Container(
          padding: const EdgeInsets.symmetric(vertical: 7),
          decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: _rule))),
          child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
            SizedBox(width: 78, child: Text(label.toUpperCase(), style: TextStyle(
              color: accent, fontSize: base * .8, fontWeight: FontWeight.w800))),
            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
              Text(name, style: const TextStyle(fontWeight: FontWeight.w700)),
              Wrap(spacing: 12, runSpacing: 2, children: [
                for (final line in lines) Text(line, style: TextStyle(color: _muted, fontSize: base * .92)),
              ]),
            ])),
          ]),
        );
      }
      return Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: _modern ? accent.withValues(alpha: 0.06) : null,
          border: _modern ? null : Border.all(color: _rule),
          borderRadius: BorderRadius.circular(6),
        ),
        child: box,
      );
    }

    if (_compact) {
      return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
        party(_t('Emisor', 'From'), issuerName, issuerLines),
        party(customerLabel, _t('Cliente Ejemplo S.L.', 'Sample Client Ltd.'), customerLines),
      ]);
    }

    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: party(_t('Emisor', 'From'), issuerName, issuerLines)),
          SizedBox(width: _compact ? 14 : 16),
          Expanded(
            child: party(
                customerLabel,
                _t('Cliente Ejemplo S.L.', 'Sample Client Ltd.'),
                customerLines),
          ),
        ],
      ),
    );
  }

  Widget _table(double base, NumberFormat format, Color onAccent) {
    final headStyle = TextStyle(
      fontSize: base * 0.85,
      fontWeight: FontWeight.w800,
      letterSpacing: 0.4,
      color: _modern ? onAccent : _ink,
    );
    final rowPad = EdgeInsets.symmetric(
        vertical: _compact ? 4 : 7, horizontal: _modern ? 8 : 4);
    Widget row(List<String> cells, {TextStyle? style, int index = -1}) {
      final zebra = _compact && index.isOdd;
      return Container(
        padding: rowPad,
        decoration: BoxDecoration(
          color: zebra ? accent.withValues(alpha: 0.05) : null,
          border: index >= 0 && !_compact
              ? const Border(bottom: BorderSide(color: _rule))
              : null,
        ),
        child: Row(
          children: [
            Expanded(
                flex: 6,
                child: Text(cells[0],
                    style: style,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis)),
            for (final (i, cell) in cells.skip(1).indexed)
              Expanded(
                flex: i == 0 ? 2 : 3,
                child: Text(cell, style: style, textAlign: TextAlign.right),
              ),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          decoration: BoxDecoration(
            color: _modern ? accent : _compact ? const Color(0xFFEEF1F4) : null,
            borderRadius: _modern ? BorderRadius.circular(4) : null,
            border: _modern
                ? null
                : Border(bottom: BorderSide(color: accent, width: 1.5)),
          ),
          child: row([
            _t('Concepto', 'Description'),
            _t('Cant.', 'Qty'),
            _t('Precio', 'Price'),
            _t('Importe', 'Amount'),
          ], style: headStyle),
        ),
        for (final (i, line) in _sampleLines.indexed)
          row([
            spanish ? line.es : line.en,
            '${line.qty}',
            format.format(line.price),
            format.format(line.amount),
          ], index: i),
      ],
    );
  }

  Widget _totals(double base, NumberFormat format, num subtotal, num vat,
      num total, num vatRate, Color onAccent) {
    final totalLabel = kind == DocumentPreviewKind.receipt
        ? _t('Total pagado', 'Total paid')
        : 'Total';
    final rate = vatRate == vatRate.roundToDouble()
        ? vatRate.toInt().toString()
        : vatRate.toString();
    Widget line(String label, String value, {bool strong = false}) {
      final emphasise = strong && _modern;
      return Container(
        padding: EdgeInsets.symmetric(
            vertical: _compact ? 3 : 5, horizontal: emphasise ? 8 : 0),
        decoration: BoxDecoration(
          color: emphasise ? accent : null,
          borderRadius: emphasise ? BorderRadius.circular(4) : null,
          border: strong && !_modern
              ? Border(top: BorderSide(color: accent, width: 1.5))
              : null,
        ),
        child: Row(
          children: [
            Expanded(
              child: Text(label,
                  style: TextStyle(
                    fontWeight: strong ? FontWeight.w800 : FontWeight.w500,
                    color: emphasise ? onAccent : (strong ? _ink : _muted),
                  )),
            ),
            Text(value,
                style: TextStyle(
                  fontWeight: strong ? FontWeight.w800 : FontWeight.w600,
                  fontSize: strong ? base * 1.15 : base,
                  color: emphasise ? onAccent : (strong ? accent : _ink),
                )),
          ],
        ),
      );
    }

    return SizedBox(
      width: _compact ? 200 : 220,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          line(_t('Base imponible', 'Subtotal'), format.format(subtotal)),
          line('${_t('IVA', 'VAT')} $rate%', format.format(vat)),
          SizedBox(height: _compact ? 2 : 4),
          line(totalLabel, format.format(total), strong: true),
        ],
      ),
    );
  }

  Widget _footer(double base) {
    final iban = issuer.iban.trim().isEmpty
        ? 'ES00 0000 0000 0000 0000 0000'
        : issuer.iban.trim();
    final note = switch (kind) {
      DocumentPreviewKind.invoice =>
        '${_t('Pago por transferencia a', 'Payment by bank transfer to')} $iban',
      DocumentPreviewKind.receipt => _t(
          'Este recibo confirma el pago del importe indicado.',
          'This receipt confirms payment of the amount shown.'),
      DocumentPreviewKind.quotation => _t(
          'Presupuesto válido durante 30 días desde su emisión.',
          'Quotation valid for 30 days from the issue date.'),
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(height: 1, color: _rule),
        SizedBox(height: base * 0.6),
        Text(note,
            style: TextStyle(fontSize: base * 0.9, color: _muted),
            maxLines: 2,
            overflow: TextOverflow.ellipsis),
      ],
    );
  }
}
