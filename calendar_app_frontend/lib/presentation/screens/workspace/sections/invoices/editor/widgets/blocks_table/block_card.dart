import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/models/invoice/invoice_concept_utils.dart';
import 'package:hexora/services/invoicing/models/manual_editor_capabilities.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/invoice_form_sheet/invoice_blocks_editor.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/editor/widgets/compact_invoice_field.dart';
import 'package:hexora/presentation/shared/utils/formatting/money_format_utils.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';

class BlockCard extends StatefulWidget {
  final int index;
  final int total;
  final InvoiceBlockDraft block;
  final bool selected;
  final List<ManualEditorBlockTypeCapability> availableBlockTypes;
  final String? groupingMode;
  final List<String> customGroups;
  final Widget? extraActions;
  final Widget? compactActions;
  final String? contextHint;
  final bool propertyContext;
  final String? inheritedGroupKind;
  final VoidCallback onSelect;
  final VoidCallback onDelete;
  final VoidCallback onMoveUp;
  final VoidCallback onMoveDown;
  final VoidCallback onChanged;
  final VoidCallback onAddChecklistItem;
  final ValueChanged<int> onRemoveChecklistItem;

  const BlockCard({
    super.key,
    required this.index,
    required this.total,
    required this.block,
    required this.selected,
    required this.availableBlockTypes,
    this.groupingMode,
    this.customGroups = const [],
    this.extraActions,
    this.compactActions,
    this.contextHint,
    this.propertyContext = false,
    this.inheritedGroupKind,
    required this.onSelect,
    required this.onDelete,
    required this.onMoveUp,
    required this.onMoveDown,
    required this.onChanged,
    required this.onAddChecklistItem,
    required this.onRemoveChecklistItem,
  });

  @override
  State<BlockCard> createState() => BlockCardState();
}

class BlockCardState extends State<BlockCard> {
  bool _hovered = false;
  bool _expanded = false;
  static const _unitOptions = <String>[
    'ud',
    'h',
    'trabj',
    'kg',
    'm',
    'm2',
    'm3',
    'l',
  ];

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final block = widget.block;
    final localeName = Localizations.localeOf(context).toString();
    final numFmt = NumberFormat('#,##0.##', localeName);
    String money(dynamic value) =>
        '${formatMoneyEu(value, fallback: '0,00')} €';

    final inputBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(8),
      borderSide: BorderSide(color: cs.outlineVariant),
    );

    InputDecoration fieldDec({String? hintText, String? suffixText}) {
      return InputDecoration(
        hintText: hintText,
        suffixText: suffixText,
        hintStyle: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
        filled: true,
        fillColor: cs.surface,
        border: inputBorder,
        enabledBorder: inputBorder,
        disabledBorder: inputBorder.copyWith(
          borderSide:
              BorderSide(color: cs.outlineVariant.withValues(alpha: 0.5)),
        ),
        errorBorder: inputBorder.copyWith(
          borderSide: BorderSide(color: cs.error),
        ),
        focusedErrorBorder: inputBorder.copyWith(
          borderSide: BorderSide(color: cs.error, width: 1.5),
        ),
        focusedBorder: inputBorder.copyWith(
          borderSide: BorderSide(color: cs.primary, width: 1.5),
        ),
        isDense: true,
        constraints: const BoxConstraints(minHeight: 36),
        contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      );
    }

    final currentLang = Localizations.localeOf(context).languageCode;

    // Returns a server-localized label if available, otherwise falls back to
    // the local l10n string, then the raw type id.
    String typeLabel(String type) {
      final serverLabel = widget.availableBlockTypes
          .where((t) => t.id == type)
          .map((t) => t.label.resolve(currentLang))
          .firstWhere((s) => s.isNotEmpty, orElse: () => '');
      if (serverLabel.isNotEmpty) return serverLabel;
      switch (type) {
        case InvoiceBlockType.item:
          return l.invoiceBlockTypeItem;
        case InvoiceBlockType.date:
          return l.invoiceBlockTypeDate;
        case InvoiceBlockType.section:
          return l.invoiceBlockTypeSection;
        case InvoiceBlockType.subsection:
          return l.invoiceBlockTypeSubsection;
        case InvoiceBlockType.divider:
          return l.invoiceBlockTypeDivider;
        case InvoiceBlockType.note:
          return l.invoiceBlockTypeNote;
        case InvoiceBlockType.checklist:
          return l.invoiceBlockTypeChecklist;
        case InvoiceBlockType.worker:
          return currentLang.startsWith('es') ? 'Trabajador' : 'Worker';
      }
      return type;
    }

    IconData typeIcon(String type) {
      switch (type) {
        case InvoiceBlockType.item:
          return Icons.receipt_long_outlined;
        case InvoiceBlockType.date:
          return Icons.event_outlined;
        case InvoiceBlockType.section:
          return Icons.segment_outlined;
        case InvoiceBlockType.subsection:
          return Icons.subdirectory_arrow_right_outlined;
        case InvoiceBlockType.divider:
          return Icons.horizontal_rule;
        case InvoiceBlockType.note:
          return Icons.sticky_note_2_outlined;
        case InvoiceBlockType.checklist:
          return Icons.checklist_outlined;
        case InvoiceBlockType.worker:
          return Icons.engineering_outlined;
      }
      return Icons.more_horiz;
    }

    String? nonNegativeValidator(String? v) {
      final parsed = parseFlexibleMoney(v);
      if (parsed == null) return l.fieldIsRequired;
      if (parsed < 0) return l.invoiceValidationNonNegative;
      return null;
    }

    String? taxValidator(String? v) {
      final parsed = parseFlexibleMoney(v);
      if (parsed == null) return l.fieldIsRequired;
      if (parsed < 0 || parsed > 100) return l.invoiceValidationTaxRate;
      return null;
    }

    String? discountValidator(String? v) {
      final parsed = parseFlexibleMoney(v);
      if (parsed == null) return l.fieldIsRequired;
      if (parsed < 0 || parsed > 100) return l.invoiceValidationTaxRate;
      return null;
    }

    Widget typePicker() {
      if (block.type == InvoiceBlockType.worker ||
          block.type == InvoiceBlockType.date ||
          block.type == InvoiceBlockType.section ||
          block.type == InvoiceBlockType.subsection ||
          block.type == InvoiceBlockType.divider) {
        return Tooltip(
          message: typeLabel(block.type),
          child:
              Icon(typeIcon(block.type), size: 18, color: cs.onSurfaceVariant),
        );
      }
      // Use whatever the server returned — no hardcoded list.
      final types = widget.availableBlockTypes.isNotEmpty
          ? widget.availableBlockTypes
          : const <ManualEditorBlockTypeCapability>[];

      return Tooltip(
        message: typeLabel(block.type),
        child: PopupMenuButton<String>(
          tooltip: '',
          onSelected: (value) {
            setState(() {
              block.type = value;
              _expanded = true;
            });
            widget.onSelect();
            widget.onChanged();
          },
          itemBuilder: (_) => types
              .map((t) => PopupMenuItem<String>(
                    value: t.id,
                    child: Row(
                      children: [
                        Icon(typeIcon(t.id),
                            size: 16,
                            color: t.id == block.type
                                ? cs.primary
                                : cs.onSurfaceVariant),
                        const SizedBox(width: 8),
                        Text(typeLabel(t.id)),
                      ],
                    ),
                  ))
              .toList(),
          child: Container(
            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 4),
            decoration: BoxDecoration(
              color: cs.surfaceContainerHighest.withValues(alpha: 0.5),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Icon(typeIcon(block.type), size: 16, color: cs.primary),
                const SizedBox(width: 3),
                Icon(Icons.expand_more, size: 14, color: cs.onSurfaceVariant),
              ],
            ),
          ),
        ),
      );
    }

    String summaryText() {
      switch (block.type) {
        case InvoiceBlockType.item:
          final rawSku = block.conceptTitleCtrl.text.trim();
          final sku = isInvoiceUnitCode(rawSku) ? '' : rawSku;
          final concept = block.conceptItemsCtrl.text
              .split(RegExp(r'[,;\n]'))
              .map((item) => item.trim())
              .firstWhere((item) => item.isNotEmpty, orElse: () => '');
          final desc = block.description.text.trim();
          final label = concept.isNotEmpty
              ? concept
              : desc.isEmpty
                  ? l.lineDescription
                  : desc;
          return sku.isEmpty ? label : '$sku · $label';
        case InvoiceBlockType.date:
        case InvoiceBlockType.section:
        case InvoiceBlockType.subsection:
          return block.title.text.trim().isEmpty
              ? typeLabel(block.type)
              : block.title.text.trim();
        case InvoiceBlockType.note:
          return block.text.text.trim().isEmpty
              ? typeLabel(block.type)
              : block.text.text.trim();
        case InvoiceBlockType.checklist:
          final title = block.title.text.trim();
          if (title.isNotEmpty) return title;
          if (block.checklistItems.isEmpty) return typeLabel(block.type);
          final first = block.checklistItems.first.text.text.trim();
          return first.isEmpty ? typeLabel(block.type) : first;
        case InvoiceBlockType.divider:
          return typeLabel(block.type);
      }
      return typeLabel(block.type);
    }

    String? itemMeta() {
      if (block.type != InvoiceBlockType.item) return null;
      final qty = block.qty ?? 1;
      final price = block.unitPrice ?? 0;
      final unit = block.unitCtrl.text.trim();
      final qtyText =
          unit.isEmpty ? numFmt.format(qty) : '${numFmt.format(qty)} $unit';
      return '$qtyText × ${money(price)}';
    }

    String? itemTotalText() {
      if (block.type != InvoiceBlockType.item) return null;
      if (!block.isBillable) return money(0);
      final qty = block.qty ?? 1;
      final price = block.unitPrice ?? 0;
      final discountRate = block.discountRate ?? 0;
      final taxRate = block.taxRate ?? 21;
      final grossBase = qty * price;
      final base = grossBase - (grossBase * discountRate / 100);
      final tax = base * (taxRate / 100);
      final total = base + tax;
      return money(total);
    }

    Widget infoChip(String value, {IconData? icon, bool highlighted = false}) {
      return Container(
        height: 23,
        padding: const EdgeInsets.symmetric(horizontal: 7),
        decoration: BoxDecoration(
          color: highlighted
              ? cs.primaryContainer.withValues(alpha: 0.38)
              : cs.surfaceContainerHighest.withValues(alpha: 0.65),
          borderRadius: BorderRadius.circular(7),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (icon != null) ...[
              Icon(icon, size: 12, color: cs.onSurfaceVariant),
              const SizedBox(width: 4),
            ],
            Flexible(
                child: Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: t.bodySmall.copyWith(
                fontSize: 11,
                fontWeight: FontWeight.w500,
                color:
                    highlighted ? cs.onPrimaryContainer : cs.onSurfaceVariant,
              ),
            )),
          ],
        ),
      );
    }

    List<Widget> metadataChips() {
      if (block.type != InvoiceBlockType.item) return const [];
      final chips = <Widget>[];
      if (widget.contextHint != null && (_expanded || widget.selected)) {
        chips.add(Tooltip(
            message: widget.contextHint!,
            child: infoChip(widget.contextHint!, icon: Icons.info_outline)));
      }
      final unitCode = block.conceptTitleCtrl.text.trim();
      if (isInvoiceUnitCode(unitCode) &&
          widget.groupingMode != 'unit' &&
          widget.inheritedGroupKind != 'unit') {
        chips.add(infoChip(unitCode, icon: Icons.home_outlined));
      }
      final serviceDate = cleanInvoiceServiceDate(block.serviceDateCtrl.text);
      if (serviceDate != null &&
          widget.groupingMode != 'date' &&
          widget.inheritedGroupKind != 'date') {
        final parsed = DateTime.tryParse(serviceDate);
        chips.add(infoChip(
          parsed == null
              ? serviceDate
              : DateFormat.yMd(localeName).format(parsed),
          icon: Icons.event_outlined,
        ));
      }
      if (widget.groupingMode == 'custom') {
        chips.add(PopupMenuButton<String>(
          tooltip:
              currentLang.startsWith('es') ? 'Asignar grupo' : 'Assign group',
          onSelected: (value) {
            block.customGroup = value.isEmpty ? null : value;
            widget.onChanged();
          },
          itemBuilder: (_) => [
            PopupMenuItem(
                value: '',
                child: Text(
                    currentLang.startsWith('es') ? 'Sin grupo' : 'Ungrouped')),
            for (final name in widget.customGroups)
              PopupMenuItem(value: name, child: Text(name)),
          ],
          child: infoChip(
              block.customGroup ??
                  (currentLang.startsWith('es') ? 'Sin grupo' : 'Ungrouped'),
              icon: Icons.folder_outlined),
        ));
      }
      if (!block.isBillable) {
        chips.add(infoChip(
          currentLang.startsWith('es') ? 'No facturable' : 'Non-billable',
          icon: Icons.money_off_outlined,
        ));
      } else if ((block.discountRate ?? 0) > 0) {
        chips.add(infoChip(
          '-${numFmt.format(block.discountRate)}%',
          icon: Icons.percent,
          highlighted: true,
        ));
      }
      return chips;
    }

    bool shouldShowLevel() {
      return widget.groupingMode != 'explicit' &&
          block.levelCtrl.text.trim().isNotEmpty;
    }

    Widget itemFields({String? descriptionLabel}) {
      String unitOptionLabel(String unit) {
        final isEs = currentLang.startsWith('es');
        final name = switch (unit) {
          'ud' => isEs ? 'Unidad' : 'Unit',
          'h' => isEs ? 'Hora' : 'Hour',
          'trabj' => isEs ? 'Trabajo' : 'Job',
          'kg' => isEs ? 'Kilogramo' : 'Kilogram',
          'm' => isEs ? 'Metro' : 'Metre',
          'm2' => isEs ? 'Metro cuadrado' : 'Square metre',
          'm3' => isEs ? 'Metro cúbico' : 'Cubic metre',
          'l' => isEs ? 'Litro' : 'Litre',
          _ => unit,
        };
        return '$unit · $name';
      }

      // ── Compact unit-dropdown suffix ──────────────────────────────────────
      Widget unitField() => CompactInvoiceField(
            label: l.invoiceBlockUnitLabel,
            child: TextFormField(
              controller: block.unitCtrl,
              decoration: fieldDec().copyWith(
                suffixIcon: PopupMenuButton<String>(
                  tooltip: l.invoiceBlockUnitLabel,
                  icon: const Icon(Icons.arrow_drop_down, size: 18),
                  onSelected: (value) {
                    block.unitCtrl.text = value;
                    block.unitCtrl.selection =
                        TextSelection.collapsed(offset: value.length);
                    widget.onChanged();
                  },
                  itemBuilder: (_) => [
                    for (final unit in _unitOptions)
                      PopupMenuItem<String>(
                        value: unit,
                        child: Text(unitOptionLabel(unit)),
                      ),
                  ],
                ),
                suffixIconConstraints: const BoxConstraints(
                  minWidth: 30,
                  maxWidth: 30,
                  minHeight: 36,
                ),
              ),
              onChanged: (_) => widget.onChanged(),
            ),
          );

      final isEs = currentLang.startsWith('es');

      Widget conceptMetadataFields() => LayoutBuilder(
            builder: (context, constraints) {
              final wide = constraints.maxWidth >= 760;
              final titleText = block.conceptTitleCtrl.text.trim();
              final titleLooksLikeUnit = widget.propertyContext ||
                  titleText.isEmpty ||
                  isInvoiceUnitCode(titleText);
              final conceptItemCount = block.conceptItemsCtrl.text
                  .split(RegExp(r'[,;\n]'))
                  .map((item) => item.trim())
                  .where((item) => item.isNotEmpty)
                  .length;
              final isComposite = conceptItemCount > 1 ||
                  block.conceptItemsCtrl.text.contains('\n');
              final unitCodeLabel = titleLooksLikeUnit
                  ? (isEs ? 'Vivienda / unidad' : 'Unit code')
                  : (isEs ? 'Título' : 'Title');
              final unitCodeField = CompactInvoiceField(
                label: unitCodeLabel,
                child: TextFormField(
                  controller: block.conceptTitleCtrl,
                  decoration: fieldDec(
                    hintText: titleLooksLikeUnit ? 'B30' : 'Materiales',
                  ),
                  textCapitalization: TextCapitalization.characters,
                  onChanged: (_) {
                    block.syncConceptMetadata();
                    widget.onChanged();
                  },
                ),
              );
              final conceptField = CompactInvoiceField(
                label: isComposite
                    ? (isEs
                        ? 'Conceptos, uno por línea'
                        : 'Concepts, one per line')
                    : (isEs ? 'Concepto de trabajo' : 'Work concept'),
                child: TextFormField(
                  controller: block.conceptItemsCtrl,
                  decoration: fieldDec().copyWith(
                    hintText: isEs
                        ? 'Sustitución de ruedas de mampara'
                        : 'Shower screen wheel replacement',
                  ),
                  keyboardType: TextInputType.multiline,
                  textInputAction: TextInputAction.newline,
                  minLines: 1,
                  maxLines: 5,
                  onChanged: (_) {
                    block.syncConceptMetadata();
                    widget.onChanged();
                  },
                ),
              );

              Future<void> pickServiceDate() async {
                final now = DateTime.now();
                final current = cleanInvoiceServiceDate(
                  block.serviceDateCtrl.text,
                );
                final initialDate = DateTime.tryParse(current ?? '') ?? now;
                final selected = await showDatePicker(
                  context: context,
                  initialDate: initialDate,
                  firstDate: initialDate.isBefore(DateTime(now.year - 10))
                      ? DateTime(initialDate.year - 1)
                      : DateTime(now.year - 10),
                  lastDate: initialDate.isAfter(DateTime(now.year + 5))
                      ? DateTime(initialDate.year + 1)
                      : DateTime(now.year + 5),
                );
                if (selected == null) return;

                block.serviceDateCtrl.text =
                    DateFormat('yyyy-MM-dd').format(selected);
                block.syncConceptMetadata();
                widget.onChanged();
                if (mounted) setState(() {});
              }

              final serviceDateField = CompactInvoiceField(
                label: isEs ? 'Fecha servicio' : 'Service date',
                child: TextFormField(
                  controller: block.serviceDateCtrl,
                  decoration: fieldDec().copyWith(
                    hintText: isEs ? 'dd/mm/aaaa' : 'dd/mm/yyyy',
                    prefixIcon: IconButton(
                      tooltip: isEs ? 'Seleccionar fecha' : 'Select date',
                      onPressed: pickServiceDate,
                      padding: EdgeInsets.zero,
                      constraints: const BoxConstraints.tightFor(
                        width: 32,
                        height: 32,
                      ),
                      visualDensity: VisualDensity.compact,
                      icon: const Icon(
                        Icons.calendar_today_outlined,
                        size: 15,
                      ),
                    ),
                    prefixIconConstraints: const BoxConstraints(
                      minWidth: 34,
                      minHeight: 32,
                    ),
                  ),
                  inputFormatters: [
                    FilteringTextInputFormatter.allow(RegExp(r'[0-9/-]')),
                    LengthLimitingTextInputFormatter(10),
                  ],
                  onChanged: (_) {
                    block.syncConceptMetadata();
                    widget.onChanged();
                  },
                ),
              );
              if (constraints.maxWidth < 440) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    unitCodeField,
                    const SizedBox(height: 6),
                    conceptField,
                    const SizedBox(height: 6),
                    serviceDateField,
                  ],
                );
              }
              if (!wide) {
                return Column(
                  children: [
                    Row(
                      children: [
                        Expanded(child: unitCodeField),
                        const SizedBox(width: 8),
                        Expanded(child: serviceDateField),
                      ],
                    ),
                    const SizedBox(height: 8),
                    conceptField,
                  ],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(width: 130, child: unitCodeField),
                  const SizedBox(width: 8),
                  Expanded(child: conceptField),
                  const SizedBox(width: 8),
                  SizedBox(width: 160, child: serviceDateField),
                ],
              );
            },
          );

      Widget detailField() => CompactInvoiceField(
            label: descriptionLabel ?? (isEs ? 'Detalle' : 'Detail'),
            child: TextFormField(
              controller: block.description,
              decoration: fieldDec().copyWith(
                hintText: isEs
                    ? 'Corrección de deslizamiento y ajuste.'
                    : 'Alignment correction and adjustment.',
              ),
              autovalidateMode: AutovalidateMode.onUserInteraction,
              validator: (v) {
                final hasDetail = v?.trim().isNotEmpty == true;
                final hasConcept =
                    block.conceptTitleCtrl.text.trim().isNotEmpty ||
                        block.conceptItemsCtrl.text.trim().isNotEmpty;
                return hasDetail || hasConcept ? null : l.fieldIsRequired;
              },
              onChanged: (_) => widget.onChanged(),
              maxLines: 1,
            ),
          );

      Widget numericField({
        required TextEditingController controller,
        required String label,
        required String? Function(String?) validator,
      }) =>
          CompactInvoiceField(
            label: label,
            child: TextFormField(
              controller: controller,
              textAlign: TextAlign.right,
              decoration: fieldDec(),
              keyboardType:
                  const TextInputType.numberWithOptions(decimal: true),
              inputFormatters: [
                FilteringTextInputFormatter.allow(RegExp(r'[0-9.,]')),
              ],
              autovalidateMode: AutovalidateMode.onUserInteraction,
              validator: validator,
              onChanged: (_) => widget.onChanged(),
            ),
          );

      Widget valuesRow() => LayoutBuilder(
            builder: (context, constraints) {
              double fit(double width) =>
                  constraints.maxWidth < width ? constraints.maxWidth : width;
              Widget quantity() => numericField(
                    controller: block.qtyCtrl,
                    label: l.lineQuantity,
                    validator: nonNegativeValidator,
                  );
              Widget price() => numericField(
                    controller: block.unitPriceCtrl,
                    label: l.lineUnitPrice,
                    validator: nonNegativeValidator,
                  );
              Widget discount() => numericField(
                    controller: block.discountRateCtrl,
                    label: isEs ? 'Descuento %' : 'Discount %',
                    validator: discountValidator,
                  );
              Widget tax() => numericField(
                    controller: block.taxRateCtrl,
                    label: '${l.taxRateShort} %',
                    validator: taxValidator,
                  );

              if (constraints.maxWidth < 720) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    detailField(),
                    const SizedBox(height: 6),
                    Wrap(
                      spacing: 6,
                      runSpacing: 6,
                      children: [
                        SizedBox(width: fit(76), child: quantity()),
                        SizedBox(width: fit(136), child: unitField()),
                        SizedBox(width: fit(122), child: price()),
                        SizedBox(width: fit(104), child: discount()),
                        SizedBox(width: fit(76), child: tax()),
                      ],
                    ),
                  ],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(flex: 5, child: detailField()),
                  const SizedBox(width: 6),
                  SizedBox(width: 76, child: quantity()),
                  const SizedBox(width: 6),
                  SizedBox(width: 136, child: unitField()),
                  const SizedBox(width: 6),
                  SizedBox(width: 122, child: price()),
                  const SizedBox(width: 6),
                  SizedBox(width: 104, child: discount()),
                  const SizedBox(width: 6),
                  SizedBox(width: 76, child: tax()),
                ],
              );
            },
          );

      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          conceptMetadataFields(),
          const SizedBox(height: 6),
          valuesRow(),
        ],
      );
    }

    Widget workerFields() {
      return Text(
        currentLang.startsWith('es')
            ? 'Bloque Trabajador heredado. Se conserva sin cambios; el PDF actual no lo muestra. Usa Ítem para nueva mano de obra.'
            : 'Legacy Worker block. Its data is preserved; the current PDF does not display it. Use Item for new labour charges.',
        style: t.bodySmall.copyWith(color: cs.error),
      );
    }

    Widget titleField({required String label}) {
      return CompactInvoiceField(
        label: label,
        child: TextFormField(
          controller: block.title,
          decoration: fieldDec(),
          autovalidateMode: AutovalidateMode.onUserInteraction,
          validator: (v) =>
              (v == null || v.trim().isEmpty) ? l.fieldIsRequired : null,
          onChanged: (_) => widget.onChanged(),
        ),
      );
    }

    Widget sectionFields() =>
        titleField(label: l.invoiceBlockTitleLabelSection);

    Widget dateField() {
      final locale = Localizations.localeOf(context);
      final isEnUs = locale.languageCode == 'en' && locale.countryCode == 'US';
      final pattern = isEnUs ? 'MM/dd/yyyy' : 'dd/MM/yyyy';
      final placeholder = pattern.toLowerCase();
      final formatter = DateFormat(pattern, locale.toString());

      Future<void> pickDate() async {
        final initial = block.dateValue == null
            ? DateTime.now()
            : DateTime.tryParse(block.dateValue!);
        final now = DateTime.now();
        final selected = await showDatePicker(
          context: context,
          initialDate: initial ?? now,
          firstDate: DateTime(now.year - 1),
          lastDate: DateTime(now.year + 5),
        );
        if (selected == null) return;
        final iso = DateFormat('yyyy-MM-dd').format(selected);
        block.dateValue = iso;
        if (block.title.text.trim().isEmpty) {
          block.title.text = formatter.format(selected);
        }
        widget.onChanged();
        setState(() {});
      }

      void applyAutoFormat() {
        if (block.dateValue == null || block.dateValue!.trim().isEmpty) {
          pickDate();
          return;
        }
        final parsed = DateTime.tryParse(block.dateValue!);
        if (parsed == null) return;
        block.title.text = formatter.format(parsed);
        widget.onChanged();
        setState(() {});
      }

      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          CompactInvoiceField(
            label: l.invoiceBlockTitleLabelDate,
            child: TextFormField(
              controller: block.title,
              decoration: fieldDec(hintText: placeholder),
              autovalidateMode: AutovalidateMode.onUserInteraction,
              validator: (v) =>
                  (v == null || v.trim().isEmpty) ? l.fieldIsRequired : null,
              onChanged: (_) => widget.onChanged(),
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              OutlinedButton.icon(
                onPressed: pickDate,
                icon: const Icon(Icons.event_outlined),
                label: Text(l.invoiceBlocksQuickDate),
              ),
              const SizedBox(width: 8),
              TextButton(
                onPressed: applyAutoFormat,
                child: Text(l.invoiceBlockDateAutoFormatCta),
              ),
            ],
          ),
        ],
      );
    }

    Widget textField({required String label}) {
      return CompactInvoiceField(
        label: label,
        child: TextFormField(
          controller: block.text,
          decoration: fieldDec(),
          maxLines: 3,
          autovalidateMode: AutovalidateMode.onUserInteraction,
          validator: (v) =>
              (v == null || v.trim().isEmpty) ? l.fieldIsRequired : null,
          onChanged: (_) => widget.onChanged(),
        ),
      );
    }

    Widget levelField() {
      return SizedBox(
        width: 120,
        child: CompactInvoiceField(
          label: l.invoiceBlockLevelLabel,
          child: TextFormField(
            controller: block.levelCtrl,
            decoration: fieldDec(),
            keyboardType: TextInputType.number,
            inputFormatters: [
              FilteringTextInputFormatter.allow(RegExp(r'[0-9]')),
            ],
            onChanged: (_) => widget.onChanged(),
          ),
        ),
      );
    }

    Widget checklistFields() {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              IconButton(
                tooltip: l.invoiceBlockAddChecklistItem,
                onPressed: widget.onAddChecklistItem,
                icon: const Icon(Icons.add, size: 18),
              ),
              Expanded(
                child: titleField(
                  label: currentLang.startsWith('es')
                      ? 'Título de lista'
                      : 'List title',
                ),
              ),
            ],
          ),
          if (shouldShowLevel()) ...[
            const SizedBox(height: 6),
            SizedBox(width: 80, child: levelField()),
          ],
          for (int i = 0; i < block.checklistItems.length; i++)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                children: [
                  const SizedBox(width: 12),
                  Expanded(
                    child: CompactInvoiceField(
                      label: l.invoiceBlockChecklistItemLabel,
                      child: TextFormField(
                        controller: block.checklistItems[i].text,
                        decoration: fieldDec(),
                        autovalidateMode: AutovalidateMode.onUserInteraction,
                        validator: (v) => (v == null || v.trim().isEmpty)
                            ? l.fieldIsRequired
                            : null,
                        onChanged: (_) => widget.onChanged(),
                      ),
                    ),
                  ),
                  IconButton(
                    tooltip: l.remove,
                    onPressed: () => widget.onRemoveChecklistItem(i),
                    icon: Icon(Icons.delete_outline,
                        size: 16, color: cs.error.withValues(alpha: 0.7)),
                  ),
                ],
              ),
            ),
        ],
      );
    }

    Widget body() {
      switch (block.type) {
        case InvoiceBlockType.item:
          return itemFields();
        case InvoiceBlockType.worker:
          return workerFields();
        case InvoiceBlockType.date:
          return dateField();
        case InvoiceBlockType.section:
          return sectionFields();
        case InvoiceBlockType.subsection:
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              titleField(label: l.invoiceBlockTitleLabelSubsection),
              const SizedBox(height: 12),
              if (shouldShowLevel()) levelField(),
            ],
          );
        case InvoiceBlockType.divider:
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const SizedBox(height: 4),
              Divider(thickness: 1.5, color: cs.outlineVariant),
              const SizedBox(height: 4),
              Text(
                currentLang.startsWith('es')
                    ? 'Línea separadora visual (no aparece en el PDF como texto)'
                    : 'Visual separator line (not printed as text in PDF)',
                style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
              ),
            ],
          );
        case InvoiceBlockType.note:
          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              textField(label: l.invoiceBlockNoteLabel),
              const SizedBox(height: 12),
              if (shouldShowLevel()) levelField(),
            ],
          );
        case InvoiceBlockType.checklist:
          return checklistFields();
      }
      return const SizedBox.shrink();
    }

    Widget headerSummary(double availableWidth) {
      final chips = metadataChips();
      final meta = itemMeta();
      final total = itemTotalText();
      final title = Text(
        summaryText(),
        style: t.bodySmall.copyWith(
          fontWeight: FontWeight.w600,
          color: cs.onSurface,
        ),
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      );
      final totalWidget = total == null
          ? null
          : Container(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
              decoration: BoxDecoration(
                color: cs.primaryContainer.withValues(alpha: 0.45),
                borderRadius: BorderRadius.circular(20),
              ),
              child: Text(
                total,
                style: t.bodySmall.copyWith(
                  fontWeight: FontWeight.w700,
                  color: cs.onPrimaryContainer,
                  fontSize: 12,
                ),
              ),
            );
      final arrow = Tooltip(
          message: _expanded
              ? (currentLang.startsWith('es')
                  ? 'Contraer concepto'
                  : 'Collapse item')
              : (currentLang.startsWith('es')
                  ? 'Expandir concepto'
                  : 'Expand item'),
          child: AnimatedRotation(
            turns: _expanded ? 0.5 : 0,
            duration: const Duration(milliseconds: 150),
            child: Icon(
              Icons.keyboard_arrow_down,
              size: 16,
              color: cs.onSurfaceVariant,
            ),
          ));
      final metaWidget = meta == null
          ? null
          : Text(
              meta,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: t.bodySmall
                  .copyWith(fontSize: 11, color: cs.onSurfaceVariant),
            );

      if (availableWidth >= 850) {
        return Row(
          children: [
            typePicker(),
            const SizedBox(width: 8),
            Expanded(flex: 4, child: title),
            if (chips.isNotEmpty) ...[
              const SizedBox(width: 8),
              Flexible(
                flex: 3,
                child: Wrap(spacing: 4, runSpacing: 4, children: chips),
              ),
            ],
            if (metaWidget != null) ...[
              const SizedBox(width: 8),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 175),
                child: metaWidget,
              ),
            ],
            if (totalWidget != null) ...[
              const SizedBox(width: 8),
              totalWidget,
            ],
            const SizedBox(width: 5),
            arrow,
          ],
        );
      }

      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            children: [
              typePicker(),
              const SizedBox(width: 8),
              Expanded(child: title),
              if (totalWidget != null && availableWidth >= 260) ...[
                const SizedBox(width: 6),
                totalWidget,
              ],
              const SizedBox(width: 5),
              arrow,
            ],
          ),
          if (chips.isNotEmpty ||
              metaWidget != null ||
              (totalWidget != null && availableWidth < 260)) ...[
            const SizedBox(height: 4),
            Wrap(
              spacing: 5,
              runSpacing: 4,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                ...chips,
                if (totalWidget != null && availableWidth < 260) totalWidget,
                if (metaWidget != null)
                  ConstrainedBox(
                    constraints: BoxConstraints(maxWidth: availableWidth),
                    child: metaWidget,
                  ),
              ],
            ),
          ],
        ],
      );
    }

    return LayoutBuilder(builder: (context, cardConstraints) {
      final compactActions =
          widget.compactActions != null && cardConstraints.maxWidth < 600;
      return MouseRegion(
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: Listener(
          onPointerDown: (_) => widget.onSelect(),
          child: AnimatedContainer(
            key: ValueKey('invoice-line-card-${widget.index}'),
            duration: const Duration(milliseconds: 140),
            margin: const EdgeInsets.only(bottom: 4),
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
            decoration: BoxDecoration(
              color: widget.selected
                  ? cs.primaryContainer.withValues(alpha: 0.22)
                  : _hovered
                      ? cs.primary.withValues(alpha: 0.035)
                      : widget.groupingMode == 'explicit'
                          ? cs.surface
                          : Colors.transparent,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(
                color: widget.selected
                    ? cs.primary.withValues(alpha: 0.62)
                    : cs.outlineVariant.withValues(alpha: 0.32),
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Header row: action strip on the left (outside InkWell so touch
                // events always fire), then the tappable expand/collapse area.
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    // ── Action buttons: ↑ ↓ | 🗑 ────────────────────────────────
                    if (!compactActions)
                      _ActionStrip(
                        index: widget.index,
                        total: widget.total,
                        onMoveUp: widget.onMoveUp,
                        onMoveDown: widget.onMoveDown,
                        onDelete: widget.onDelete,
                        l: l,
                        cs: cs,
                      ),
                    if (compactActions)
                      widget.compactActions!
                    else if (widget.extraActions != null)
                      widget.extraActions!,
                    const SizedBox(width: 4),
                    // ── Tappable expand area ─────────────────────────────────────
                    Expanded(
                      child: InkWell(
                        onTap: () {
                          widget.onSelect();
                          setState(() => _expanded = !_expanded);
                        },
                        borderRadius: BorderRadius.circular(10),
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                              horizontal: 5, vertical: 2),
                          child: LayoutBuilder(
                            builder: (context, constraints) =>
                                headerSummary(constraints.maxWidth),
                          ),
                        ),
                      ),
                    ), // Expanded (InkWell)
                    // ── Billable toggle icon ─────────────────────────────────────
                    if (block.type == InvoiceBlockType.item) ...[
                      const SizedBox(width: 4),
                      Tooltip(
                        message: block.isBillable
                            ? (currentLang.startsWith('es')
                                ? 'Facturable. Pulsa para marcar como no facturable.'
                                : 'Billable. Tap to mark as non-billable.')
                            : (currentLang.startsWith('es')
                                ? 'No facturable. Pulsa para marcar como facturable.'
                                : 'Non-billable. Tap to mark as billable.'),
                        waitDuration: const Duration(milliseconds: 400),
                        child: Semantics(
                          button: true,
                          toggled: block.isBillable,
                          label: l.invoiceBlockBillableLabel,
                          child: InkWell(
                            onTap: () {
                              setState(
                                  () => block.isBillable = !block.isBillable);
                              widget.onChanged();
                            },
                            borderRadius: BorderRadius.circular(6),
                            child: AnimatedContainer(
                              duration: const Duration(milliseconds: 150),
                              width: MediaQuery.sizeOf(context).width < 600
                                  ? 40
                                  : 32,
                              height: MediaQuery.sizeOf(context).width < 600
                                  ? 40
                                  : 32,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: block.isBillable
                                    ? cs.primaryContainer
                                        .withValues(alpha: 0.55)
                                    : Colors.transparent,
                                borderRadius: BorderRadius.circular(6),
                                border: Border.all(
                                  color: block.isBillable
                                      ? cs.primary.withValues(alpha: 0.4)
                                      : cs.outlineVariant
                                          .withValues(alpha: 0.35),
                                ),
                              ),
                              child: Icon(
                                block.isBillable
                                    ? Icons.euro_rounded
                                    : Icons.euro_outlined,
                                size: 16,
                                color: block.isBillable
                                    ? cs.primary
                                    : cs.onSurfaceVariant
                                        .withValues(alpha: 0.45),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  ], // Row children
                ), // Row
                if (_expanded) ...[
                  const SizedBox(height: 4),
                  // Scale down all TextFormField input text uniformly.
                  Theme(
                    data: Theme.of(context).copyWith(
                      textTheme: Theme.of(context).textTheme.copyWith(
                            bodyLarge: Theme.of(context)
                                .textTheme
                                .bodyLarge
                                ?.copyWith(fontSize: 12),
                          ),
                    ),
                    child: body(),
                  ),
                ],
              ],
            ),
          ),
        ),
      );
    });
  }
}

/// Compact ↑ ↓ | 🗑 strip rendered inside the card header row.
/// Lives outside any InkWell so touch events are never intercepted.
class _ActionStrip extends StatelessWidget {
  final int index;
  final int total;
  final VoidCallback onMoveUp;
  final VoidCallback onMoveDown;
  final VoidCallback onDelete;
  final AppLocalizations l;
  final ColorScheme cs;

  const _ActionStrip({
    required this.index,
    required this.total,
    required this.onMoveUp,
    required this.onMoveDown,
    required this.onDelete,
    required this.l,
    required this.cs,
  });

  Widget _btn({
    required IconData icon,
    required String tooltip,
    VoidCallback? onTap,
    Color? color,
    double dimension = 26,
  }) {
    return Tooltip(
      message: tooltip,
      waitDuration: const Duration(milliseconds: 600),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(5),
        child: SizedBox.square(
          dimension: dimension,
          child: Center(
            child: Icon(
              icon,
              size: 15,
              color: onTap == null
                  ? cs.onSurface.withValues(alpha: 0.18)
                  : (color ?? cs.onSurfaceVariant.withValues(alpha: 0.72)),
            ),
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final dimension = MediaQuery.sizeOf(context).width < 600 ? 40.0 : 26.0;
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        _btn(
          icon: Icons.keyboard_arrow_up,
          tooltip: l.invoiceBlockMoveUp,
          onTap: index == 0 ? null : onMoveUp,
          dimension: dimension,
        ),
        _btn(
          icon: Icons.keyboard_arrow_down,
          tooltip: l.invoiceBlockMoveDown,
          onTap: index == total - 1 ? null : onMoveDown,
          dimension: dimension,
        ),
        SizedBox(
          height: 14,
          child: VerticalDivider(
            width: 6,
            thickness: 0.5,
            color: cs.outlineVariant.withValues(alpha: 0.5),
          ),
        ),
        _btn(
          icon: Icons.delete_outline,
          tooltip: l.remove,
          onTap: onDelete,
          color: cs.error.withValues(alpha: 0.78),
          dimension: dimension,
        ),
      ],
    );
  }
}
