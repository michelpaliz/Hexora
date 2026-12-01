import 'package:uuid/uuid.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/presentation/shared/utils/formatting/money_format_utils.dart';

class InvoiceChecklistItemDraft {
  final TextEditingController text;
  bool checked;

  InvoiceChecklistItemDraft({
    String? initialText,
    this.checked = false,
  }) : text = TextEditingController(text: initialText ?? '');

  InvoiceChecklistItem toItem() => InvoiceChecklistItem(
        text: text.text.trim(),
        checked: checked,
      );

  void dispose() {
    text.dispose();
  }
}

class InvoiceBlockDraft {
  static bool defaultBillableForType(String type) {
    return type == InvoiceBlockType.item;
  }

  final String blockId;
  String? parentGroupId;
  String? groupKind;
  String? groupValue;
  bool get isExplicitGroup => groupKind != null;

  String type;
  final TextEditingController sku;
  List<String>? conceptItems;
  String? conceptTitle;
  String? customGroup;
  String? serviceDate;
  bool serviceDateCleared;
  bool? isCompositeConcept;
  late final TextEditingController conceptTitleCtrl;
  late final TextEditingController conceptItemsCtrl;
  late final TextEditingController serviceDateCtrl;
  late final TextEditingController description;
  late final TextEditingController qtyCtrl;
  late final TextEditingController unitCtrl;
  late final TextEditingController unitPriceCtrl;
  late final TextEditingController discountRateCtrl;
  late final TextEditingController taxRateCtrl;
  late final TextEditingController levelCtrl;
  bool isBillable;
  final InvoiceBlock? legacyBlock;
  late final TextEditingController title;
  String? dateValue;
  late final TextEditingController text;
  late final List<InvoiceChecklistItemDraft> checklistItems;

  InvoiceBlockDraft({
    required this.type,
    String? blockId,
    this.parentGroupId,
    this.groupKind,
    this.groupValue,
    String? sku,
    this.conceptItems,
    this.conceptTitle,
    this.customGroup,
    this.serviceDate,
    this.serviceDateCleared = false,
    this.isCompositeConcept,
    String? description,
    String? qty,
    String? unit,
    String? unitPrice,
    String? discountRate,
    String? taxRate,
    String? level,
    this.isBillable = true,
    this.legacyBlock,
    String? title,
    this.dateValue,
    String? text,
    List<InvoiceChecklistItemDraft>? checklistItems,
  })  : blockId = blockId ?? const Uuid().v4(),
        sku = TextEditingController(text: sku ?? '') {
    conceptTitleCtrl = TextEditingController(text: conceptTitle ?? sku ?? '');
    conceptItemsCtrl = TextEditingController(
      text: conceptItems == null || conceptItems!.length <= 1
          ? conceptItems?.join(', ') ?? ''
          : conceptItems!.join('\n'),
    );
    serviceDateCtrl = TextEditingController(text: serviceDate ?? '');
    this.description = TextEditingController(text: description ?? '');
    qtyCtrl = TextEditingController(text: qty ?? '1');
    unitCtrl = TextEditingController(text: unit ?? '');
    unitPriceCtrl = TextEditingController(text: unitPrice ?? '');
    discountRateCtrl = TextEditingController(text: discountRate ?? '0');
    taxRateCtrl = TextEditingController(text: taxRate ?? '21');
    levelCtrl = TextEditingController(text: level ?? '');
    this.title = TextEditingController(text: title ?? '');
    this.text = TextEditingController(text: text ?? '');
    this.checklistItems = checklistItems ?? <InvoiceChecklistItemDraft>[];
  }

  factory InvoiceBlockDraft.item() => InvoiceBlockDraft(
        type: InvoiceBlockType.item,
        isBillable: true,
      );

  factory InvoiceBlockDraft.ofType(String type) {
    final draft = InvoiceBlockDraft(
      type: type,
      isBillable: defaultBillableForType(type),
    );
    if (type == InvoiceBlockType.checklist && draft.checklistItems.isEmpty) {
      draft.checklistItems.add(InvoiceChecklistItemDraft());
    }
    return draft;
  }

  num? get qty => parseFlexibleMoney(qtyCtrl.text);
  num? get unitPrice => parseFlexibleMoney(unitPriceCtrl.text);
  num? get discountRate {
    final parsed = parseFlexibleMoney(discountRateCtrl.text) ?? 0;
    return parsed.clamp(0, 100);
  }

  num? get taxRate => parseFlexibleMoney(taxRateCtrl.text);
  int? get level => int.tryParse(levelCtrl.text.trim());

  List<String>? _conceptItemsFromText(String value) {
    final items = value
        .split(RegExp(r'[,;\n]'))
        .map((item) => item.trim())
        .where((item) => item.isNotEmpty)
        .toList(growable: false);
    return items.isEmpty ? null : items;
  }

  bool _isPlaceholderUnitTitle(String value) {
    final normalized = value.trim().toLowerCase();
    return normalized == 'unit' || normalized == 'unidad';
  }

  void syncConceptMetadata() {
    final rawTitle = conceptTitleCtrl.text.trim();
    final title = _isPlaceholderUnitTitle(rawTitle) ? '' : rawTitle;
    if (rawTitle.isNotEmpty && title.isEmpty) {
      conceptTitleCtrl.clear();
    }
    conceptTitle = title.isEmpty ? null : title;
    sku.text = title;
    conceptItems = _conceptItemsFromText(conceptItemsCtrl.text);
    final date = serviceDateCtrl.text.trim();
    if (date.isNotEmpty) {
      serviceDateCleared = false;
    } else if (serviceDate != null) {
      serviceDateCleared = true;
    }
    serviceDate = date.isEmpty ? null : date;
    isCompositeConcept = (conceptItems?.length ?? 0) > 1 ? true : null;
  }

  bool get isItem => type == InvoiceBlockType.item;
  bool get isSection => type == InvoiceBlockType.section;
  bool get isChecklist => type == InvoiceBlockType.checklist;
  bool get isBillableItem => isItem && isBillable;
  bool get isBillableLine => isBillableItem;

  bool get hasBillableContent {
    if (!isBillableItem) return false;
    final hasConcept = description.text.trim().isNotEmpty ||
        conceptTitleCtrl.text.trim().isNotEmpty ||
        conceptItemsCtrl.text.trim().isNotEmpty;
    return hasConcept && (unitPrice ?? 0) > 0 && (qty ?? 0) >= 0;
  }

  InvoiceBlock toBlock() {
    // Legacy worker fields are not editable here. Preserve them verbatim.
    if (type == InvoiceBlockType.worker && legacyBlock != null) {
      return legacyBlock!;
    }
    String? clean(String? v) => v?.trim().isEmpty ?? true ? null : v?.trim();
    final parsedQty = qty;
    final parsedUnitPrice = unitPrice;
    final parsedDiscountRate = discountRate ?? 0;
    final parsedTaxRate = taxRate;
    final parsedLevel = level;

    return InvoiceBlock(
      type: type,
      blockId: blockId,
      parentGroupId: parentGroupId,
      groupKind: groupKind,
      groupValue: groupValue,
      sku: clean(sku.text),
      conceptItems: _conceptItemsFromText(conceptItemsCtrl.text),
      conceptTitle: clean(conceptTitleCtrl.text) ?? conceptTitle,
      customGroup: isItem ? customGroup : null,
      serviceDate: clean(serviceDateCtrl.text),
      serviceDateCleared: clean(serviceDateCtrl.text) == null &&
          (serviceDateCleared || serviceDate != null),
      isCompositeConcept: isCompositeConcept ??
          ((_conceptItemsFromText(conceptItemsCtrl.text)?.length ?? 0) > 1
              ? true
              : null),
      description: clean(description.text),
      qty: isItem ? parsedQty : null,
      unit: isItem ? clean(unitCtrl.text) : null,
      unitPrice: isItem ? parsedUnitPrice : null,
      discountRate: isItem ? parsedDiscountRate : null,
      taxRate: isItem ? parsedTaxRate : null,
      level: parsedLevel,
      isBillable: isItem ? isBillable : null,
      title: clean(title.text),
      text: clean(text.text),
      items: checklistItems.isEmpty
          ? null
          : checklistItems.map((item) => item.toItem()).toList(),
    );
  }

  void dispose() {
    sku.dispose();
    description.dispose();
    qtyCtrl.dispose();
    unitCtrl.dispose();
    unitPriceCtrl.dispose();
    discountRateCtrl.dispose();
    taxRateCtrl.dispose();
    levelCtrl.dispose();
    title.dispose();
    text.dispose();
    for (final item in checklistItems) {
      item.dispose();
    }
  }
}
