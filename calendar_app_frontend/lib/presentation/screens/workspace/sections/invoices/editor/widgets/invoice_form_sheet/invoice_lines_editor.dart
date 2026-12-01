import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hexora/models/invoice/invoice_concept_utils.dart';
import 'package:hexora/models/invoice/invoice_line.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';

class LineDraft {
  int position;
  String? id;
  String? evidenceBlobName;
  String? sku;
  List<String>? conceptItems;
  String? conceptTitle;
  String? serviceDate;
  String? unit;
  bool? isCompositeConcept;
  String? parseMethod;
  late final TextEditingController conceptTitleCtrl;
  late final TextEditingController conceptItemsCtrl;
  late final TextEditingController serviceDateCtrl;
  final TextEditingController description = TextEditingController();
  final TextEditingController quantityCtrl = TextEditingController(text: '1');
  late final TextEditingController unitCtrl;
  final TextEditingController unitPriceCtrl = TextEditingController();
  final TextEditingController discountRateCtrl =
      TextEditingController(text: '0');
  final TextEditingController taxRateCtrl = TextEditingController(text: '21');
  final FocusNode quantityFocus = FocusNode();
  final FocusNode unitPriceFocus = FocusNode();

  LineDraft({
    required this.position,
    this.id,
    this.evidenceBlobName,
    this.sku,
    this.conceptItems,
    this.conceptTitle,
    this.serviceDate,
    this.unit,
    String? unitLabel,
    this.isCompositeConcept,
    this.parseMethod,
  }) {
    conceptTitleCtrl = TextEditingController(text: conceptTitle ?? sku ?? '');
    conceptItemsCtrl = TextEditingController(
      text: conceptItems == null || conceptItems!.length <= 1
          ? conceptItems?.join(', ') ?? ''
          : conceptItems!.join('\n'),
    );
    serviceDateCtrl = TextEditingController(text: serviceDate ?? '');
    unitCtrl = TextEditingController(text: unitLabel ?? unit ?? '');
  }

  String _norm(String v) => v.trim().replaceAll(',', '.');

  InvoiceLine toLine() {
    final qty = num.tryParse(_norm(quantityCtrl.text)) ?? 1;
    final price = num.tryParse(_norm(unitPriceCtrl.text)) ?? 0;
    final discount =
        (num.tryParse(_norm(discountRateCtrl.text)) ?? 0).clamp(0, 100);
    final tax = num.tryParse(_norm(taxRateCtrl.text)) ?? 21;
    final items = _conceptItemsFromText(conceptItemsCtrl.text);
    final title = conceptTitleCtrl.text.trim();
    final detail = description.text.trim();
    final legacyDescription = detail.isNotEmpty
        ? detail
        : (items?.isNotEmpty ?? false)
            ? items!.first
            : title;
    final unitText = unitCtrl.text.trim();
    return InvoiceLine(
      id: '',
      invoiceId: '',
      position: position,
      description: legacyDescription,
      quantity: qty,
      unit: unitText.isEmpty ? null : unitText,
      unitLabel: unitText.isEmpty ? null : unitText,
      unitPrice: price,
      discountRate: discount,
      taxRate: tax,
      sku: title.isEmpty ? sku : title,
      conceptItems: items,
      conceptTitle: title.isEmpty ? conceptTitle : title,
      serviceDate: serviceDateCtrl.text.trim().isEmpty
          ? null
          : serviceDateCtrl.text.trim(),
      isCompositeConcept:
          isCompositeConcept ?? ((items?.length ?? 0) > 1 ? true : null),
      parseMethod: parseMethod,
    );
  }

  List<String>? _conceptItemsFromText(String value) {
    final items = value
        .split(RegExp(r'[,;\n]'))
        .map((item) => item.trim())
        .where((item) => item.isNotEmpty)
        .toList(growable: false);
    return items.isEmpty ? null : items;
  }

  void syncConceptMetadata() {
    final title = conceptTitleCtrl.text.trim();
    conceptTitle = title.isEmpty ? null : title;
    sku = title.isEmpty ? null : title;
    conceptItems = _conceptItemsFromText(conceptItemsCtrl.text);
    final date = serviceDateCtrl.text.trim();
    serviceDate = date.isEmpty ? null : date;
    isCompositeConcept = (conceptItems?.length ?? 0) > 1 ? true : null;
  }

  num? get quantity => num.tryParse(_norm(quantityCtrl.text));
  num? get unitPrice => num.tryParse(_norm(unitPriceCtrl.text));
  num? get discountRate =>
      (num.tryParse(_norm(discountRateCtrl.text)) ?? 0).clamp(0, 100);
  num? get taxRate => num.tryParse(_norm(taxRateCtrl.text));

  void dispose() {
    description.dispose();
    conceptTitleCtrl.dispose();
    conceptItemsCtrl.dispose();
    serviceDateCtrl.dispose();
    quantityCtrl.dispose();
    unitCtrl.dispose();
    unitPriceCtrl.dispose();
    discountRateCtrl.dispose();
    taxRateCtrl.dispose();
    quantityFocus.dispose();
    unitPriceFocus.dispose();
  }
}

class InvoiceLinesEditor extends StatefulWidget {
  final List<LineDraft> lines;
  final VoidCallback onChanged;
  final bool compactable;
  final bool initiallyCollapsed;
  final bool showTax;
  final bool showDiscount;
  final bool showHeader;
  final bool denseLayout;
  final String currencyCode;
  final ValueChanged<LineDraft>? onMoveUp;
  final ValueChanged<LineDraft>? onMoveDown;
  final bool reorderEnabled;

  const InvoiceLinesEditor({
    super.key,
    required this.lines,
    required this.onChanged,
    this.compactable = false,
    this.initiallyCollapsed = false,
    this.showTax = true,
    this.showDiscount = true,
    this.showHeader = true,
    this.denseLayout = false,
    this.currencyCode = 'EUR',
    this.onMoveUp,
    this.onMoveDown,
    this.reorderEnabled = true,
  });

  @override
  State<InvoiceLinesEditor> createState() => _InvoiceLinesEditorState();
}

class _InvoiceLinesEditorState extends State<InvoiceLinesEditor> {
  final Map<int, bool> _collapsedLines = {};
  final Set<LineDraft> _configuredLines = {};

  void _formatController(TextEditingController ctrl, {int decimals = 2}) {
    final raw = ctrl.text.trim();
    if (raw.isEmpty) return;
    final parsed = double.tryParse(raw.replaceAll(',', '.'));
    if (parsed == null) return;
    final formatted = NumberFormat(
      '0.${List.filled(decimals, '0').join()}',
      Localizations.localeOf(context).toLanguageTag(),
    ).format(parsed);
    if (formatted == ctrl.text) return;
    ctrl.text = formatted;
    ctrl.selection = TextSelection.collapsed(offset: formatted.length);
    widget.onChanged();
  }

  void _ensureLineHandlers(LineDraft line) {
    if (_configuredLines.contains(line)) return;
    _configuredLines.add(line);
    line.quantityFocus.addListener(() {
      if (!line.quantityFocus.hasFocus) {
        _formatController(line.quantityCtrl);
      }
    });
    line.unitPriceFocus.addListener(() {
      if (!line.unitPriceFocus.hasFocus) {
        _formatController(line.unitPriceCtrl);
      }
    });
  }

  @override
  void initState() {
    super.initState();
    if (widget.initiallyCollapsed) {
      for (final line in widget.lines) {
        _collapsedLines[line.position] = true;
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final t = AppTypography.of(context);
    final inputBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(10),
      borderSide: BorderSide(color: cs.outlineVariant.withValues(alpha: 0.5)),
    );
    final labelStyle = t.bodyMedium.copyWith(fontWeight: FontWeight.w700);
    final priceLabelStyle =
        labelStyle.copyWith(color: cs.primary, fontWeight: FontWeight.w800);
    final priceFill = cs.primaryContainer.withValues(alpha: 0.18);
    final isEs = l.localeName.toLowerCase().startsWith('es');
    final currencyCode = widget.currencyCode.trim().toUpperCase().isEmpty
        ? 'EUR'
        : widget.currencyCode.trim().toUpperCase();
    final currencyFormatter = NumberFormat.simpleCurrency(
      locale: l.localeName,
      name: currencyCode,
    );
    final currencySymbol = currencyFormatter.currencySymbol;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (widget.showHeader)
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                l.invoiceLinesTitle,
                style: t.bodyLarge.copyWith(fontWeight: FontWeight.w800),
              ),
              TextButton.icon(
                onPressed: () {
                  final nextPos = widget.lines.length + 1;
                  widget.lines.add(LineDraft(position: nextPos));
                  if (widget.initiallyCollapsed) {
                    _collapsedLines[nextPos] = true;
                  }
                  widget.onChanged();
                  setState(() {});
                },
                icon: const Icon(Icons.add),
                label: Text(l.invoiceAddLine, style: t.bodyMedium),
              ),
            ],
          ),
        if (widget.lines.isEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Text(
              l.invoiceLinesRequired,
              style: t.bodyMedium.copyWith(color: cs.error),
            ),
          ),
        ...widget.lines.map((line) {
          _ensureLineHandlers(line);
          final idx = widget.lines.indexOf(line);
          final isCollapsed =
              widget.compactable && (_collapsedLines[line.position] ?? false);
          final qty = line.quantity ?? 1;
          final unit = line.unitPrice ?? 0;
          final discountRate = widget.showDiscount ? line.discountRate ?? 0 : 0;
          final vat = line.taxRate ?? 21;
          final grossBase = qty * unit;
          final subtotal = grossBase - (grossBase * discountRate / 100);
          final total =
              widget.showTax ? subtotal + (subtotal * (vat / 100)) : subtotal;
          return Container(
            key: ObjectKey(line),
            margin: EdgeInsets.only(top: widget.denseLayout ? 6 : 8),
            padding: EdgeInsets.all(widget.denseLayout ? 10 : 12),
            decoration: BoxDecoration(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(
                color: cs.outlineVariant.withValues(alpha: 0.35),
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 30,
                      height: 30,
                      alignment: Alignment.center,
                      decoration: BoxDecoration(
                        color: cs.primary.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: cs.primary.withValues(alpha: 0.28),
                        ),
                      ),
                      child: Text(
                        '${line.position}',
                        style: t.bodySmall.copyWith(
                          fontWeight: FontWeight.w800,
                          color: cs.primary,
                        ),
                      ),
                    ),
                    const Spacer(),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 4,
                      ),
                      decoration: BoxDecoration(
                        color: cs.primaryContainer.withValues(alpha: 0.6),
                        borderRadius: BorderRadius.circular(999),
                      ),
                      child: Text(
                        widget.denseLayout
                            ? '${isEs ? 'Base' : 'Net'} ${currencyFormatter.format(subtotal)} · Total ${currencyFormatter.format(total)}'
                            : currencyFormatter.format(total),
                        style: t.bodySmall.copyWith(
                          color: cs.onPrimaryContainer,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    if (widget.compactable)
                      IconButton(
                        tooltip: isCollapsed
                            ? MaterialLocalizations.of(context)
                                .collapsedIconTapHint
                            : MaterialLocalizations.of(context)
                                .expandedIconTapHint,
                        onPressed: () {
                          setState(() {
                            _collapsedLines[line.position] = !isCollapsed;
                          });
                        },
                        icon: Icon(
                          isCollapsed
                              ? Icons.keyboard_arrow_down
                              : Icons.keyboard_arrow_up,
                        ),
                      ),
                    if (widget.onMoveUp != null) ...[
                      IconButton(
                        tooltip: isEs ? 'Subir línea' : 'Move line up',
                        visualDensity: VisualDensity.compact,
                        constraints: const BoxConstraints.tightFor(
                          width: 34,
                          height: 34,
                        ),
                        padding: EdgeInsets.zero,
                        onPressed: widget.reorderEnabled && idx > 0
                            ? () => widget.onMoveUp!(line)
                            : null,
                        icon: const Icon(Icons.keyboard_arrow_up_rounded,
                            size: 20),
                      ),
                      IconButton(
                        tooltip: isEs ? 'Bajar línea' : 'Move line down',
                        visualDensity: VisualDensity.compact,
                        constraints: const BoxConstraints.tightFor(
                          width: 34,
                          height: 34,
                        ),
                        padding: EdgeInsets.zero,
                        onPressed: widget.reorderEnabled &&
                                idx < widget.lines.length - 1
                            ? () => widget.onMoveDown!(line)
                            : null,
                        icon: const Icon(Icons.keyboard_arrow_down_rounded,
                            size: 20),
                      ),
                    ],
                    IconButton(
                      icon: const Icon(Icons.delete_outline),
                      color: cs.error,
                      tooltip: l.remove,
                      onPressed: () {
                        widget.lines.removeAt(idx);
                        _collapsedLines.remove(line.position);
                        for (int i = 0; i < widget.lines.length; i++) {
                          widget.lines[i].position = i + 1;
                        }
                        widget.onChanged();
                        setState(() {});
                      },
                    ),
                  ],
                ),
                if (!isCollapsed) ...[
                  LayoutBuilder(
                    builder: (context, constraints) {
                      final wide = constraints.maxWidth >= 760;
                      final compactWidth = wide ? 130.0 : double.infinity;
                      final titleText = line.conceptTitleCtrl.text.trim();
                      final titleLooksLikeUnit =
                          titleText.isEmpty || isInvoiceUnitCode(titleText);
                      final conceptItemCount = line.conceptItemsCtrl.text
                          .split(RegExp(r'[,;\n]'))
                          .map((item) => item.trim())
                          .where((item) => item.isNotEmpty)
                          .length;
                      final isComposite = conceptItemCount > 1 ||
                          line.conceptItemsCtrl.text.contains('\n');

                      final descriptionField = TextFormField(
                        controller: line.description,
                        style: t.bodyMedium,
                        decoration: InputDecoration(
                          labelText: isEs ? 'Detalle' : 'Detail',
                          labelStyle: labelStyle,
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        onChanged: (_) => widget.onChanged(),
                        validator: (v) {
                          final hasDetail = v?.trim().isNotEmpty == true;
                          final hasConcept =
                              line.conceptTitleCtrl.text.trim().isNotEmpty ||
                                  line.conceptItemsCtrl.text.trim().isNotEmpty;
                          return hasDetail || hasConcept
                              ? null
                              : l.fieldIsRequired;
                        },
                      );

                      final unitCodeField = TextFormField(
                        controller: line.conceptTitleCtrl,
                        style: t.bodyMedium,
                        textCapitalization: TextCapitalization.characters,
                        decoration: InputDecoration(
                          labelText: titleLooksLikeUnit
                              ? (isEs ? 'Vivienda / unidad' : 'Unit code')
                              : (isEs ? 'Título' : 'Title'),
                          hintText: titleLooksLikeUnit ? 'B30' : 'Materiales',
                          labelStyle: labelStyle,
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        onChanged: (_) {
                          line.syncConceptMetadata();
                          widget.onChanged();
                        },
                      );

                      final conceptItemsField = TextFormField(
                        controller: line.conceptItemsCtrl,
                        style: t.bodyMedium,
                        decoration: InputDecoration(
                          labelText: isComposite
                              ? (isEs
                                  ? 'Conceptos, uno por línea'
                                  : 'Concepts, one per line')
                              : (isEs ? 'Concepto de trabajo' : 'Work concept'),
                          hintText: isEs
                              ? 'Sustitución de ruedas de mampara'
                              : 'Shower screen wheel replacement',
                          labelStyle: labelStyle,
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        keyboardType: TextInputType.multiline,
                        textInputAction: TextInputAction.newline,
                        minLines: 1,
                        maxLines: 5,
                        onChanged: (_) {
                          line.syncConceptMetadata();
                          widget.onChanged();
                        },
                      );

                      final serviceDateField = TextFormField(
                        controller: line.serviceDateCtrl,
                        style: t.bodyMedium,
                        decoration: InputDecoration(
                          labelText: isEs ? 'Fecha servicio' : 'Service date',
                          hintText: 'YYYY-MM-DD',
                          labelStyle: labelStyle,
                          prefixIcon: const Icon(Icons.calendar_today_outlined,
                              size: 16),
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        inputFormatters: [
                          FilteringTextInputFormatter.allow(
                            RegExp(r'[0-9-]'),
                          ),
                          LengthLimitingTextInputFormatter(10),
                        ],
                        onChanged: (_) {
                          line.syncConceptMetadata();
                          widget.onChanged();
                        },
                      );

                      final quantityField = TextFormField(
                        controller: line.quantityCtrl,
                        focusNode: line.quantityFocus,
                        style: t.bodyMedium,
                        keyboardType: const TextInputType.numberWithOptions(
                            decimal: true),
                        decoration: InputDecoration(
                          labelText: l.lineQuantity,
                          labelStyle: labelStyle,
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        inputFormatters: [
                          FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
                        ],
                        onChanged: (_) => widget.onChanged(),
                      );

                      final unitField = TextFormField(
                        controller: line.unitCtrl,
                        style: t.bodyMedium,
                        decoration: InputDecoration(
                          labelText: isEs ? 'Unidad medida' : 'Unit',
                          hintText: isEs ? 'horas, ud, m²…' : 'hours, items, m²…',
                          labelStyle: labelStyle,
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide: BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        onChanged: (_) => widget.onChanged(),
                      );

                      final unitPriceField = TextFormField(
                        controller: line.unitPriceCtrl,
                        focusNode: line.unitPriceFocus,
                        style: t.bodyMedium,
                        keyboardType: const TextInputType.numberWithOptions(
                            decimal: true),
                        decoration: InputDecoration(
                          labelText: l.lineUnitPrice,
                          labelStyle: priceLabelStyle,
                          filled: true,
                          fillColor: priceFill,
                          suffixText: currencySymbol,
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        inputFormatters: [
                          FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
                        ],
                        onChanged: (_) => widget.onChanged(),
                      );

                      final taxField = TextFormField(
                        controller: line.taxRateCtrl,
                        style: t.bodyMedium,
                        keyboardType: const TextInputType.numberWithOptions(
                            decimal: true),
                        decoration: InputDecoration(
                          labelText: l.lineTaxRate,
                          labelStyle: labelStyle,
                          suffixText: '%',
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        inputFormatters: [
                          FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
                        ],
                        onChanged: (_) => widget.onChanged(),
                      );
                      final discountField = TextFormField(
                        controller: line.discountRateCtrl,
                        style: t.bodyMedium,
                        keyboardType: const TextInputType.numberWithOptions(
                            decimal: true),
                        decoration: InputDecoration(
                          labelText: 'Dto. %',
                          labelStyle: labelStyle,
                          suffixText: '%',
                          enabledBorder: inputBorder,
                          focusedBorder: inputBorder.copyWith(
                            borderSide:
                                BorderSide(color: cs.primary, width: 1.5),
                          ),
                        ),
                        inputFormatters: [
                          FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
                        ],
                        onChanged: (_) => widget.onChanged(),
                      );

                      if (widget.denseLayout) {
                        final conceptRow = constraints.maxWidth >= 620
                            ? Row(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Expanded(flex: 3, child: conceptItemsField),
                                  const SizedBox(width: 10),
                                  Expanded(flex: 2, child: descriptionField),
                                ],
                              )
                            : Column(
                                children: [
                                  conceptItemsField,
                                  const SizedBox(height: 8),
                                  descriptionField,
                                ],
                              );
                        final amountFields = <Widget>[
                          Expanded(child: quantityField),
                          const SizedBox(width: 10),
                          Expanded(child: unitPriceField),
                          if (widget.showDiscount) ...[
                            const SizedBox(width: 10),
                            Expanded(child: discountField),
                          ],
                          if (widget.showTax) ...[
                            const SizedBox(width: 10),
                            Expanded(child: taxField),
                          ],
                        ];
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                Expanded(child: unitCodeField),
                                const SizedBox(width: 10),
                                Expanded(child: serviceDateField),
                              ],
                            ),
                            const SizedBox(height: 8),
                            conceptRow,
                            const SizedBox(height: 8),
                            unitField,
                            const SizedBox(height: 8),
                            if (constraints.maxWidth >= 520)
                              Row(children: amountFields)
                            else ...[
                              Row(
                                children: [
                                  Expanded(child: quantityField),
                                  const SizedBox(width: 10),
                                  Expanded(child: unitPriceField),
                                ],
                              ),
                              if (widget.showTax || widget.showDiscount) ...[
                                const SizedBox(height: 8),
                                Row(
                                  children: [
                                    if (widget.showDiscount)
                                      Expanded(child: discountField),
                                    if (widget.showDiscount && widget.showTax)
                                      const SizedBox(width: 10),
                                    if (widget.showTax)
                                      Expanded(child: taxField),
                                  ],
                                ),
                              ],
                            ],
                          ],
                        );
                      }

                      if (!wide) {
                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            Row(
                              children: [
                                Expanded(child: unitCodeField),
                                const SizedBox(width: 10),
                                Expanded(child: serviceDateField),
                              ],
                            ),
                            const SizedBox(height: 10),
                            conceptItemsField,
                            const SizedBox(height: 10),
                            descriptionField,
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(child: quantityField),
                                const SizedBox(width: 10),
                                Expanded(child: unitField),
                                const SizedBox(width: 10),
                                Expanded(child: unitPriceField),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                if (widget.showDiscount)
                                  Expanded(child: discountField),
                                if (widget.showTax) ...[
                                  if (widget.showDiscount)
                                    const SizedBox(width: 10),
                                  Expanded(child: taxField),
                                ],
                              ],
                            ),
                          ],
                        );
                      }

                      return Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          SizedBox(width: 120, child: unitCodeField),
                          const SizedBox(width: 12),
                          Expanded(flex: 2, child: conceptItemsField),
                          const SizedBox(width: 12),
                          SizedBox(width: 150, child: serviceDateField),
                          const SizedBox(width: 12),
                          Expanded(flex: 2, child: descriptionField),
                          const SizedBox(width: 12),
                          SizedBox(width: compactWidth, child: quantityField),
                          const SizedBox(width: 12),
                          SizedBox(width: 100, child: unitField),
                          const SizedBox(width: 12),
                          SizedBox(width: compactWidth, child: unitPriceField),
                          if (widget.showDiscount) ...[
                            const SizedBox(width: 12),
                            SizedBox(width: compactWidth, child: discountField),
                          ],
                          if (widget.showTax) ...[
                            const SizedBox(width: 12),
                            SizedBox(width: compactWidth, child: taxField),
                          ],
                        ],
                      );
                    },
                  ),
                ],
              ],
            ),
          );
        }),
      ],
    );
  }
}
