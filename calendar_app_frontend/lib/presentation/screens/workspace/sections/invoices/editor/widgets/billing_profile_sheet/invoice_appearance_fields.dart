import 'dart:async';
import 'dart:typed_data';

import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/documents/pdf_inline_preview.dart';
import 'package:hexora/services/invoicing/billing_profile_api.dart';

class InvoiceAppearanceFields extends StatelessWidget {
  final String groupId;
  final TextEditingController colorController;
  final TextEditingController layoutController;
  final bool enabled;

  const InvoiceAppearanceFields({
    super.key,
    required this.groupId,
    required this.colorController,
    required this.layoutController,
    this.enabled = true,
  });

  static const _colors = [
    '#2F7D2C',
    '#2563EB',
    '#7C3AED',
    '#C2410C',
    '#BE123C',
    '#334155',
  ];

  Color _parseColor(String value) {
    final normalized = value.trim().toUpperCase();
    if (!RegExp(r'^#[0-9A-F]{6}$').hasMatch(normalized)) {
      return const Color(0xFF2F7D2C);
    }
    return Color(int.parse('FF${normalized.substring(1)}', radix: 16));
  }

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    final layouts = [
      ('classic', es ? 'Clásico' : 'Classic'),
      ('modern', es ? 'Moderno' : 'Modern'),
      ('compact', es ? 'Compacto' : 'Compact'),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          es ? 'Diseño de documentos' : 'Document design',
          style: Theme.of(context)
              .textTheme
              .titleSmall
              ?.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        Text(
          es
              ? 'Elige el formato y el color para facturas, recibos y presupuestos.'
              : 'Choose the format and color for invoices, receipts and quotations.',
          style: Theme.of(context)
              .textTheme
              .bodySmall
              ?.copyWith(color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        ValueListenableBuilder<TextEditingValue>(
          valueListenable: layoutController,
          builder: (_, value, __) => Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final layout in layouts)
                ChoiceChip(
                  avatar: Icon(
                    layout.$1 == 'compact'
                        ? Icons.view_compact_outlined
                        : layout.$1 == 'modern'
                            ? Icons.auto_awesome_mosaic_outlined
                            : Icons.description_outlined,
                    size: 17,
                  ),
                  label: Text(layout.$2),
                  selected: value.text == layout.$1,
                  onSelected: enabled
                      ? (selected) {
                          if (selected) layoutController.text = layout.$1;
                        }
                      : null,
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        ValueListenableBuilder<TextEditingValue>(
          valueListenable: colorController,
          builder: (_, value, __) => TextFormField(
            controller: colorController,
            enabled: enabled,
            textCapitalization: TextCapitalization.characters,
            maxLength: 7,
            decoration: InputDecoration(
              labelText: es ? 'Color principal' : 'Accent color',
              helperText: es
                  ? 'Formato hexadecimal, por ejemplo #2563EB'
                  : 'Hex color, for example #2563EB',
              counterText: '',
              prefixIcon: Padding(
                padding: const EdgeInsets.all(12),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: _parseColor(value.text),
                    shape: BoxShape.circle,
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: const SizedBox(width: 18, height: 18),
                ),
              ),
              border: const OutlineInputBorder(),
              isDense: true,
            ),
            validator: (raw) => RegExp(r'^#[0-9A-Fa-f]{6}$')
                    .hasMatch((raw ?? '').trim())
                ? null
                : (es ? 'Introduce un color válido.' : 'Enter a valid color.'),
            onChanged: (raw) {
              final upper = raw.toUpperCase();
              if (upper != raw) {
                colorController.value = colorController.value.copyWith(
                  text: upper,
                  selection: TextSelection.collapsed(offset: upper.length),
                );
              }
            },
          ),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 10,
          runSpacing: 8,
          children: [
            for (final value in _colors)
              Tooltip(
                key: ValueKey('invoice-accent-$value'),
                message: value,
                child: InkWell(
                  onTap: enabled ? () => colorController.text = value : null,
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    width: 30,
                    height: 30,
                    decoration: BoxDecoration(
                      color: _parseColor(value),
                      shape: BoxShape.circle,
                      border: Border.all(color: cs.outlineVariant, width: 2),
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 14),
        _DocumentAppearancePreview(
          groupId: groupId,
          colorController: colorController,
          layoutController: layoutController,
          spanish: es,
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest.withValues(alpha: 0.55),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.info_outline_rounded,
                  size: 18, color: cs.onSurfaceVariant),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  es
                      ? 'Los cambios de diseño se aplicarán únicamente a los nuevos documentos y borradores. Los documentos ya emitidos o enviados conservarán su diseño original.'
                      : 'Design changes will only apply to new documents and drafts. Previously issued or sent documents will retain their original design.',
                  style: Theme.of(context)
                      .textTheme
                      .bodySmall
                      ?.copyWith(color: cs.onSurfaceVariant, height: 1.35),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _DocumentAppearancePreview extends StatefulWidget {
  const _DocumentAppearancePreview({
    required this.groupId,
    required this.colorController,
    required this.layoutController,
    required this.spanish,
  });

  final String groupId;
  final TextEditingController colorController;
  final TextEditingController layoutController;
  final bool spanish;

  @override
  State<_DocumentAppearancePreview> createState() =>
      _DocumentAppearancePreviewState();
}

class _DocumentAppearancePreviewState
    extends State<_DocumentAppearancePreview> {
  String documentType = 'invoice';
  Timer? _refreshTimer;
  Uint8List? _invoicePdf;
  bool _loading = false;
  int? _previewErrorStatus;
  int _requestId = 0;

  @override
  void initState() {
    super.initState();
    widget.colorController.addListener(_schedulePreview);
    widget.layoutController.addListener(_schedulePreview);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _schedulePreview();
    });
  }

  @override
  void didUpdateWidget(covariant _DocumentAppearancePreview oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.colorController != widget.colorController ||
        oldWidget.layoutController != widget.layoutController) {
      oldWidget.colorController.removeListener(_schedulePreview);
      oldWidget.layoutController.removeListener(_schedulePreview);
      widget.colorController.addListener(_schedulePreview);
      widget.layoutController.addListener(_schedulePreview);
    }
    if (oldWidget.groupId != widget.groupId ||
        oldWidget.spanish != widget.spanish) {
      _schedulePreview();
    }
  }

  @override
  void dispose() {
    _refreshTimer?.cancel();
    widget.colorController.removeListener(_schedulePreview);
    widget.layoutController.removeListener(_schedulePreview);
    super.dispose();
  }

  void _schedulePreview() {
    _refreshTimer?.cancel();
    ++_requestId;
    final color = widget.colorController.text.trim().toUpperCase();
    final validColor = RegExp(r'^#[0-9A-F]{6}$').hasMatch(color);
    setState(() {
      _invoicePdf = null;
      _loading = validColor;
      _previewErrorStatus = null;
    });
    if (!validColor) return;
    _refreshTimer = Timer(const Duration(milliseconds: 450), _loadInvoicePreview);
  }

  Future<void> _loadInvoicePreview() async {
    final requestId = ++_requestId;
    setState(() {
      _loading = true;
      _invoicePdf = null;
      _previewErrorStatus = null;
    });
    try {
      final pdf = await BillingProfileApi().previewInvoiceDesign(
        groupId: widget.groupId,
        layout: widget.layoutController.text,
        accentColor: widget.colorController.text.trim().toUpperCase(),
        language: widget.spanish ? 'es' : 'en',
      );
      if (!mounted || requestId != _requestId) return;
      setState(() {
        _invoicePdf = pdf;
        _loading = false;
      });
    } catch (error) {
      if (!mounted || requestId != _requestId) return;
      setState(() {
        _invoicePdf = null;
        _loading = false;
        _previewErrorStatus = error is BillingProfilePreviewException
            ? error.statusCode
            : null;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final validColor = RegExp(r'^#[0-9A-F]{6}$')
        .hasMatch(widget.colorController.text.trim().toUpperCase());
    final labels = widget.spanish
        ? const {'invoice': 'Factura', 'receipt': 'Recibo', 'quotation': 'Presupuesto'}
        : const {'invoice': 'Invoice', 'receipt': 'Receipt', 'quotation': 'Quotation'};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(widget.spanish ? 'Vista previa' : 'Preview',
            style: Theme.of(context)
                .textTheme
                .labelLarge
                ?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        Wrap(
          spacing: 7,
          runSpacing: 7,
          children: labels.entries
              .map((entry) => ChoiceChip(
                    label: Text(entry.value),
                    selected: documentType == entry.key,
                    onSelected: (_) => setState(() => documentType = entry.key),
                  ))
              .toList(),
        ),
        const SizedBox(height: 10),
        if (documentType == 'invoice') ...[
          if (_invoicePdf != null)
            PdfInlinePreview(
              bytes: _invoicePdf!,
              height: 440,
              showToolbar: false,
            )
          else
            Container(
              height: 180,
              alignment: Alignment.center,
              child: !validColor
                  ? Text(widget.spanish
                      ? 'Introduce un color válido para ver el PDF.'
                      : 'Enter a valid colour to preview the PDF.')
                  : _loading
                      ? const CircularProgressIndicator()
                      : _previewErrorStatus == 401
                          ? Text(widget.spanish
                              ? 'Tu sesión ha caducado. Vuelve a iniciar sesión para ver el PDF.'
                              : 'Your session has expired. Sign in again to view the PDF.')
                          : _previewErrorStatus == 403
                          ? Text(widget.spanish
                              ? 'No tienes permiso para ver esta vista previa.'
                              : 'You do not have permission to view this preview.')
                          : TextButton.icon(
                              onPressed: _loadInvoicePreview,
                              icon: const Icon(Icons.refresh),
                              label: Text(widget.spanish
                                  ? 'No se pudo cargar el PDF. Reintentar'
                                  : 'Could not load the PDF. Retry'),
                            ),
            ),
          const SizedBox(height: 6),
          Text(
            widget.spanish
                ? 'Vista previa real del PDF con datos de ejemplo. Los cambios de datos del emisor aparecen después de guardar.'
                : 'Actual PDF preview with example data. Issuer detail changes appear after saving.',
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ] else ...[
        Text(
          widget.spanish
              ? 'Vista orientativa; abre un documento para ver su PDF exacto.'
              : 'Illustrative preview; open a document to see its exact PDF.',
          style: Theme.of(context).textTheme.bodySmall,
        ),
        AnimatedBuilder(
          animation: Listenable.merge(
              [widget.colorController, widget.layoutController]),
          builder: (context, _) {
            final raw = widget.colorController.text.trim().toUpperCase();
            final accent = RegExp(r'^#[0-9A-F]{6}$').hasMatch(raw)
                ? Color(int.parse('FF${raw.substring(1)}', radix: 16))
                : const Color(0xFF2F7D2C);
            final layout = widget.layoutController.text;
            final compact = layout == 'compact';
            final modern = layout == 'modern';
            return Container(
              height: compact ? 145 : 168,
              padding: EdgeInsets.all(compact ? 10 : 14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(modern ? 10 : 14),
                border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
              ),
              child: Column(
                children: [
                  Container(
                    height: compact ? 28 : 36,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    decoration: BoxDecoration(
                      color: modern ? accent.withValues(alpha: 0.08) : Colors.transparent,
                      border: Border(left: BorderSide(color: accent, width: modern ? 5 : 2)),
                    ),
                    child: Row(
                      children: [
                        Container(width: 24, height: 18, color: accent.withValues(alpha: 0.18)),
                        const Spacer(),
                        Text(labels[documentType]!.toUpperCase(),
                            style: TextStyle(color: accent, fontSize: compact ? 10 : 12,
                                fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(children: [
                    Expanded(child: _previewBlock(accent.withValues(alpha: 0.08), compact ? 34 : 42)),
                    const SizedBox(width: 8),
                    Expanded(child: _previewBlock(accent.withValues(alpha: 0.08), compact ? 34 : 42)),
                  ]),
                  const SizedBox(height: 9),
                  Container(height: compact ? 18 : 23, color: modern ? accent : const Color(0xFFF1F3F5)),
                  const SizedBox(height: 5),
                  ...List.generate(compact ? 2 : 3, (_) => Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Container(height: 5, color: const Color(0xFFE5E7EB)),
                  )),
                ],
              ),
            );
          },
        ),
        ],
      ],
    );
  }

  Widget _previewBlock(Color color, double height) => Container(
        height: height,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(7),
          border: Border.all(color: const Color(0xFFE5E7EB)),
        ),
      );
}
