import 'package:hexora/models/invoice/billing_profile.dart';
import 'package:hexora/models/invoice/client_billing.dart';
import 'package:hexora/models/invoice/invoice_block.dart';
import 'package:hexora/models/invoice/invoice_line.dart';

String _dateOnlyUtcIso(DateTime value) =>
    DateTime.utc(value.year, value.month, value.day, 12).toIso8601String();

class InvoiceFinalSettlement {
  final String? advanceInvoiceNumber;
  final num? deductedBase;
  final num? deductedTax;
  final num? deductedTotal;
  final num? remainingTotal;

  const InvoiceFinalSettlement({
    this.advanceInvoiceNumber,
    this.deductedBase,
    this.deductedTax,
    this.deductedTotal,
    this.remainingTotal,
  });

  factory InvoiceFinalSettlement.fromJson(Map<String, dynamic> json) {
    num? parseNum(dynamic v) {
      if (v == null) return null;
      if (v is num) return v;
      return num.tryParse(v.toString().trim().replaceAll(',', '.'));
    }

    return InvoiceFinalSettlement(
      advanceInvoiceNumber: json['advanceInvoiceNumber']?.toString(),
      deductedBase: parseNum(json['deductedBase']),
      deductedTax: parseNum(json['deductedTax']),
      deductedTotal: parseNum(json['deductedTotal']),
      remainingTotal: parseNum(json['remainingTotal']),
    );
  }

  Map<String, dynamic> toJson() => {
        if ((advanceInvoiceNumber ?? '').trim().isNotEmpty)
          'advanceInvoiceNumber': advanceInvoiceNumber,
        if (deductedBase != null) 'deductedBase': deductedBase,
        if (deductedTax != null) 'deductedTax': deductedTax,
        if (deductedTotal != null) 'deductedTotal': deductedTotal,
        if (remainingTotal != null) 'remainingTotal': remainingTotal,
      };
}

class InvoiceIssuedByUser {
  final String? id;
  final String? name;
  final String? displayName;
  final String? userName;
  final String? email;
  final String? photoUrl;

  const InvoiceIssuedByUser({
    this.id,
    this.name,
    this.displayName,
    this.userName,
    this.email,
    this.photoUrl,
  });

  factory InvoiceIssuedByUser.fromJson(Map<String, dynamic> json) {
    String? text(dynamic value) {
      final raw = value?.toString().trim() ?? '';
      return raw.isEmpty ? null : raw;
    }

    return InvoiceIssuedByUser(
      id: text(json['id'] ?? json['_id']),
      name: text(json['name']),
      displayName: text(json['displayName']),
      userName: text(json['userName']),
      email: text(json['email']),
      photoUrl: text(json['photoUrl']),
    );
  }

  String? get preferredName {
    for (final value in [name, displayName, userName, email]) {
      final trimmed = value?.trim() ?? '';
      if (trimmed.isNotEmpty) return trimmed;
    }
    return null;
  }

  Map<String, dynamic> toJson() => {
        if (id != null) 'id': id,
        if (name != null) 'name': name,
        if (displayName != null) 'displayName': displayName,
        if (userName != null) 'userName': userName,
        if (email != null) 'email': email,
        if (photoUrl != null) 'photoUrl': photoUrl,
      };
}

class Invoice {
  final String id;
  final String invoiceNumber;
  final String groupId;
  final String clientId;
  final String? clientName;
  final String? billingName;
  final String? addressStreet;
  final String? addressCity;
  final String? addressPostalCode;
  final String? addressProvince;
  final String? addressCountry;
  final String? entityType;
  final String? pdfUrl;
  final String? currency;
  final String? documentLanguage;
  final DateTime? registeredAt;
  final String? status;
  final int? sequenceNumber;
  final int? yearYY;
  final DateTime? issueDate;
  final num? subtotal;
  final num? taxTotal;
  final num? total;
  final num? discountAmount;
  final num? discountPercent;
  final String? notes;
  final String? internalNotes;
  final String? recurringSeriesId;
  final DateTime? occurrenceDate;
  final bool? isLinked;
  final bool isDuplicate;
  final bool? linked;
  final String? linkStatusLabel;
  final String? totalFormatted;
  final int? linkedEntriesCount;
  final String? linkedEntryId;
  final DateTime? linkedEntryDate;
  final List<InvoiceUpdateHistory> updateHistory;
  final BillingProfile? issuerSnapshot;
  final ClientBilling? clientSnapshot;
  final List<InvoiceLine> lines;
  final List<InvoiceBlock> blocks;
  final String? groupingMode;
  final List<String> customGroups;
  final List<String> conceptSummaries;
  final String? deliveryStatus;
  final DateTime? sentAt;
  final String? sentBy;
  final String? deliveryChannel;
  final String? deliveryError;
  final String? paymentStatus;
  final num? paidAmount;
  final DateTime? paidAt;
  final String? paymentMethod;
  final String? paymentSource;
  final String? invoiceType;
  final InvoiceFinalSettlement? finalSettlement;
  final String? issuedBy;
  final DateTime? issuedAt;
  final String? issuedByName;
  final InvoiceIssuedByUser? issuedByUser;

  const Invoice({
    required this.id,
    required this.invoiceNumber,
    required this.groupId,
    required this.clientId,
    this.clientName,
    this.billingName,
    this.addressStreet,
    this.addressCity,
    this.addressPostalCode,
    this.addressProvince,
    this.addressCountry,
    this.entityType,
    this.pdfUrl,
    this.currency,
    this.documentLanguage,
    this.registeredAt,
    this.status,
    this.sequenceNumber,
    this.yearYY,
    this.issueDate,
    this.subtotal,
    this.taxTotal,
    this.total,
    this.discountAmount,
    this.discountPercent,
    this.notes,
    this.internalNotes,
    this.recurringSeriesId,
    this.occurrenceDate,
    this.isLinked,
    this.isDuplicate = false,
    this.linked,
    this.linkStatusLabel,
    this.totalFormatted,
    this.linkedEntriesCount,
    this.linkedEntryId,
    this.linkedEntryDate,
    this.updateHistory = const [],
    this.issuerSnapshot,
    this.clientSnapshot,
    this.lines = const [],
    this.blocks = const [],
    this.groupingMode,
    this.customGroups = const [],
    this.conceptSummaries = const [],
    this.deliveryStatus,
    this.sentAt,
    this.sentBy,
    this.deliveryChannel,
    this.deliveryError,
    this.paymentStatus,
    this.paidAmount,
    this.paidAt,
    this.paymentMethod,
    this.paymentSource,
    this.invoiceType,
    this.finalSettlement,
    this.issuedBy,
    this.issuedAt,
    this.issuedByName,
    this.issuedByUser,
  });

  Invoice copyWith({
    String? id,
    String? invoiceNumber,
    String? groupId,
    String? clientId,
    String? clientName,
    String? billingName,
    String? addressStreet,
    String? addressCity,
    String? addressPostalCode,
    String? addressProvince,
    String? addressCountry,
    String? entityType,
    String? pdfUrl,
    String? currency,
    String? documentLanguage,
    DateTime? registeredAt,
    String? status,
    int? sequenceNumber,
    int? yearYY,
    DateTime? issueDate,
    num? subtotal,
    num? taxTotal,
    num? total,
    num? discountAmount,
    num? discountPercent,
    String? notes,
    String? internalNotes,
    String? recurringSeriesId,
    DateTime? occurrenceDate,
    bool? isLinked,
    bool? isDuplicate,
    bool? linked,
    String? linkStatusLabel,
    String? totalFormatted,
    int? linkedEntriesCount,
    String? linkedEntryId,
    DateTime? linkedEntryDate,
    List<InvoiceUpdateHistory>? updateHistory,
    BillingProfile? issuerSnapshot,
    ClientBilling? clientSnapshot,
    List<InvoiceLine>? lines,
    List<InvoiceBlock>? blocks,
    String? groupingMode,
    List<String>? customGroups,
    List<String>? conceptSummaries,
    String? deliveryStatus,
    DateTime? sentAt,
    String? sentBy,
    String? deliveryChannel,
    String? deliveryError,
    String? paymentStatus,
    num? paidAmount,
    DateTime? paidAt,
    String? paymentMethod,
    String? paymentSource,
    String? invoiceType,
    InvoiceFinalSettlement? finalSettlement,
    String? issuedBy,
    DateTime? issuedAt,
    String? issuedByName,
    InvoiceIssuedByUser? issuedByUser,
  }) {
    return Invoice(
      id: id ?? this.id,
      invoiceNumber: invoiceNumber ?? this.invoiceNumber,
      groupId: groupId ?? this.groupId,
      clientId: clientId ?? this.clientId,
      clientName: clientName ?? this.clientName,
      billingName: billingName ?? this.billingName,
      addressStreet: addressStreet ?? this.addressStreet,
      addressCity: addressCity ?? this.addressCity,
      addressPostalCode: addressPostalCode ?? this.addressPostalCode,
      addressProvince: addressProvince ?? this.addressProvince,
      addressCountry: addressCountry ?? this.addressCountry,
      entityType: entityType ?? this.entityType,
      pdfUrl: pdfUrl ?? this.pdfUrl,
      currency: currency ?? this.currency,
      documentLanguage: documentLanguage ?? this.documentLanguage,
      registeredAt: registeredAt ?? this.registeredAt,
      status: status ?? this.status,
      sequenceNumber: sequenceNumber ?? this.sequenceNumber,
      yearYY: yearYY ?? this.yearYY,
      issueDate: issueDate ?? this.issueDate,
      subtotal: subtotal ?? this.subtotal,
      taxTotal: taxTotal ?? this.taxTotal,
      total: total ?? this.total,
      discountAmount: discountAmount ?? this.discountAmount,
      discountPercent: discountPercent ?? this.discountPercent,
      notes: notes ?? this.notes,
      internalNotes: internalNotes ?? this.internalNotes,
      recurringSeriesId: recurringSeriesId ?? this.recurringSeriesId,
      occurrenceDate: occurrenceDate ?? this.occurrenceDate,
      isLinked: isLinked ?? this.isLinked,
      isDuplicate: isDuplicate ?? this.isDuplicate,
      linked: linked ?? this.linked,
      linkStatusLabel: linkStatusLabel ?? this.linkStatusLabel,
      totalFormatted: totalFormatted ?? this.totalFormatted,
      linkedEntriesCount: linkedEntriesCount ?? this.linkedEntriesCount,
      linkedEntryId: linkedEntryId ?? this.linkedEntryId,
      linkedEntryDate: linkedEntryDate ?? this.linkedEntryDate,
      updateHistory: updateHistory ?? this.updateHistory,
      issuerSnapshot: issuerSnapshot ?? this.issuerSnapshot,
      clientSnapshot: clientSnapshot ?? this.clientSnapshot,
      lines: lines ?? this.lines,
      blocks: blocks ?? this.blocks,
      groupingMode: groupingMode ?? this.groupingMode,
      customGroups: customGroups ?? this.customGroups,
      conceptSummaries: conceptSummaries ?? this.conceptSummaries,
      deliveryStatus: deliveryStatus ?? this.deliveryStatus,
      sentAt: sentAt ?? this.sentAt,
      sentBy: sentBy ?? this.sentBy,
      deliveryChannel: deliveryChannel ?? this.deliveryChannel,
      deliveryError: deliveryError ?? this.deliveryError,
      paymentStatus: paymentStatus ?? this.paymentStatus,
      paidAmount: paidAmount ?? this.paidAmount,
      paidAt: paidAt ?? this.paidAt,
      paymentMethod: paymentMethod ?? this.paymentMethod,
      paymentSource: paymentSource ?? this.paymentSource,
      invoiceType: invoiceType ?? this.invoiceType,
      finalSettlement: finalSettlement ?? this.finalSettlement,
      issuedBy: issuedBy ?? this.issuedBy,
      issuedAt: issuedAt ?? this.issuedAt,
      issuedByName: issuedByName ?? this.issuedByName,
      issuedByUser: issuedByUser ?? this.issuedByUser,
    );
  }

  bool get isLinkedResolved {
    final explicit = isLinked ?? linked;
    if (explicit != null) return explicit;
    return (linkedEntriesCount ?? 0) > 0;
  }

  int get linkedEntriesCountSafe => linkedEntriesCount ?? 0;

  String? get issuedByDisplayName {
    final userName = issuedByUser?.preferredName?.trim() ?? '';
    if (userName.isNotEmpty) return userName;
    final name = issuedByName?.trim() ?? '';
    if (name.isNotEmpty) return name;
    return null;
  }

  DateTime? get issuedAtResolved => issuedAt ?? issueDate;

  bool get isDraft => (status ?? '').trim().toLowerCase() == 'draft';

  String displayNumber({required String draftLabel}) {
    final number = invoiceNumber.trim();
    return isDraft || number.isEmpty ? draftLabel : number;
  }

  factory Invoice.fromJson(Map<String, dynamic> json) {
    String readId(dynamic v) {
      if (v == null) return '';
      if (v is Map) {
        final oid = v[r'$oid'];
        if (oid != null) return oid.toString();
        final id = v['id'] ?? v['_id'];
        if (id != null) return id.toString();
      }
      return v.toString();
    }

    String? readIdOrNull(dynamic v) {
      final id = readId(v).trim();
      return id.isEmpty ? null : id;
    }

    DateTime? parseDate(dynamic v) {
      if (v == null) return null;
      if (v is DateTime) return v;
      if (v is String) return DateTime.tryParse(v);
      if (v is Map && v[r'$date'] is String) {
        return DateTime.tryParse(v[r'$date'] as String);
      }
      if (v is Map && v[r'$date'] is num) {
        return DateTime.fromMillisecondsSinceEpoch(
            (v[r'$date'] as num).toInt());
      }
      return null;
    }

    bool? parseBool(dynamic v) {
      if (v == null) return null;
      if (v is bool) return v;
      final raw = v.toString().trim().toLowerCase();
      if (raw == 'true' || raw == '1') return true;
      if (raw == 'false' || raw == '0') return false;
      return null;
    }

    int? parseInt(dynamic v) {
      if (v == null) return null;
      if (v is num) return v.toInt();
      return int.tryParse(v.toString().trim());
    }

    num? parseNum(dynamic v) {
      if (v == null) return null;
      if (v is num) return v;
      final text = v.toString().trim().replaceAll(',', '.');
      return num.tryParse(text);
    }

    num? firstNum(List<dynamic> values) {
      for (final value in values) {
        final parsed = parseNum(value);
        if (parsed != null) return parsed;
      }
      return null;
    }

    String? firstText(List<dynamic> values) {
      for (final value in values) {
        final parsed = value?.toString().trim() ?? '';
        if (parsed.isNotEmpty) return parsed;
      }
      return null;
    }

    String blockDescription(InvoiceBlock block) {
      final type = block.type.trim().toLowerCase();
      if (type == InvoiceBlockType.checklist) {
        final title = (block.title ?? '').trim();
        final entries = (block.items ?? const <InvoiceChecklistItem>[])
            .map((item) => item.text.trim())
            .where((text) => text.isNotEmpty)
            .toList(growable: false);
        if (entries.isEmpty) return title;
        if (title.isEmpty) return entries.map((e) => '- $e').join('\n');
        return '$title\n${entries.map((e) => '- $e').join('\n')}';
      }
      if (type == InvoiceBlockType.section) {
        return (block.title ?? '').trim();
      }
      return (block.description ?? block.title ?? block.text ?? '').trim();
    }

    bool isBillableBlock(InvoiceBlock block) {
      final type = block.type.trim().toLowerCase();
      if (type == InvoiceBlockType.item) return true;
      return block.isBillable == true;
    }

    final linesJson = json['lines'] as List?;
    final blocksJson = json['blocks'] as List?;
    final parsedBlocks = blocksJson == null
        ? const <InvoiceBlock>[]
        : blocksJson
            .whereType<Map<String, dynamic>>()
            .map(InvoiceBlock.fromJson)
            .toList();
    final parsedLines = linesJson == null
        ? const <InvoiceLine>[]
        : linesJson
            .whereType<Map<String, dynamic>>()
            .map(InvoiceLine.fromJson)
            .toList();
    final conceptsJson = json['concepts'];
    final parsedConceptSummaries = conceptsJson is List
        ? conceptsJson
            .map((concept) {
              if (concept is Map) {
                return (concept['description'] ??
                        concept['title'] ??
                        concept['concept'])
                    ?.toString()
                    .trim();
              }
              return concept?.toString().trim();
            })
            .whereType<String>()
            .where((concept) => concept.isNotEmpty)
            .toList(growable: false)
        : const <String>[];
    final billableBlocks =
        parsedBlocks.where(isBillableBlock).toList(growable: false);
    final blockLines = List<InvoiceLine>.generate(
      billableBlocks.length,
      (index) {
        final block = billableBlocks[index];
        final qty = block.qty ?? 1;
        final unitPrice = block.unitPrice ?? 0;
        final taxRate = block.taxRate ?? 0;
        final lineSubtotal = block.lineSubtotal ?? (qty * unitPrice);
        final lineTax = block.lineTax ?? (lineSubtotal * (taxRate / 100));
        final lineTotal = block.lineTotal ?? (lineSubtotal + lineTax);
        return InvoiceLine(
          id: null,
          invoiceId: readId(json['_id'] ?? json['id']),
          position: index + 1,
          description: blockDescription(block),
          quantity: qty,
          unitPrice: unitPrice,
          taxRate: taxRate,
          lineSubtotal: lineSubtotal,
          lineTax: lineTax,
          lineTotal: lineTotal,
        );
      },
      growable: false,
    );
    final usesConceptFallback = parsedLines.isEmpty && blockLines.isEmpty;
    final conceptLines = usesConceptFallback
        ? List<InvoiceLine>.generate(
            parsedConceptSummaries.length,
            (index) => InvoiceLine(
              invoiceId: readId(json['_id'] ?? json['id']),
              position: index + 1,
              description: parsedConceptSummaries[index],
              unitPrice: 0,
            ),
            growable: false,
          )
        : const <InvoiceLine>[];
    final effectiveLines = parsedLines.isNotEmpty
        ? parsedLines
        : blockLines.isNotEmpty
            ? blockLines
            : conceptLines;
    final historyJson = json['updateHistory'];
    final rawYear = json['yearYY'] ?? json['year'] ?? json['yearShort'];
    int? parsedYear;
    if (rawYear is num) parsedYear = rawYear.toInt();
    if (rawYear is String) parsedYear = int.tryParse(rawYear);
    final parsedLinkedEntriesCount = parseInt(
          json['linkedEntriesCount'] ??
              json['linked_entries_count'] ??
              json['invoiceLinkedRowsCount'] ??
              json['invoice_linked_rows_count'] ??
              json['invoice_linked_entries_count'],
        ) ??
        0;
    final parsedIsLinked = parseBool(json['isLinked']) ??
        parseBool(json['linked']) ??
        (parsedLinkedEntriesCount > 0);
    final parsedLinked = parseBool(json['linked']) ?? parsedIsLinked;
    final totalsJson = json['totals'] is Map
        ? (json['totals'] as Map).cast<String, dynamic>()
        : const <String, dynamic>{};
    final discountJson = json['discount'] is Map
        ? (json['discount'] as Map).cast<String, dynamic>()
        : const <String, dynamic>{};
    final parsedSubtotal = firstNum([
      totalsJson['subtotal'],
      json['subtotal'],
      totalsJson['base'],
      totalsJson['baseAmount'],
      totalsJson['subTotal'],
    ]);
    final parsedTaxTotal = firstNum([
      totalsJson['taxTotal'],
      json['taxTotal'],
      totalsJson['vatTotal'],
      json['vatTotal'],
      totalsJson['tax'],
      totalsJson['iva'],
    ]);
    final parsedTotal = firstNum([
      totalsJson['total'],
      json['total'],
      totalsJson['grandTotal'],
      json['grandTotal'],
      totalsJson['amountTotal'],
    ]);
    final parsedTotalFormatted = firstText([
      totalsJson['totalFormatted'],
      json['totalFormatted'],
    ]);
    final parsedDiscountAmount = firstNum([
      json['discountAmount'],
      discountJson['amount'],
      discountJson['value'],
      totalsJson['discountAmount'],
      totalsJson['discount'],
    ]);
    final parsedDiscountPercent = firstNum([
      json['discountPercent'],
      discountJson['percent'],
      discountJson['percentage'],
      totalsJson['discountPercent'],
    ]);
    return Invoice(
      id: readId(json['_id'] ?? json['id']),
      invoiceNumber: (json['invoiceNumber'] ?? '').toString(),
      groupId: readId(json['groupId']),
      clientId: readId(json['clientId']),
      clientName: json['clientName']?.toString().trim().isEmpty == true
          ? null
          : json['clientName']?.toString(),
      billingName: (json['billingName'] ?? '').toString().trim().isEmpty
          ? null
          : json['billingName'].toString(),
      addressStreet: json['addressStreet']?.toString(),
      addressCity: json['addressCity']?.toString(),
      addressPostalCode: json['addressPostalCode']?.toString(),
      addressProvince: json['addressProvince']?.toString(),
      addressCountry: json['addressCountry']?.toString(),
      entityType: json['entityType']?.toString(),
      pdfUrl: json['pdfUrl']?.toString(),
      currency: json['currency']?.toString(),
      documentLanguage: json['documentLanguage']?.toString(),
      registeredAt: parseDate(json['registeredAt'] ?? json['createdAt']),
      status: json['status']?.toString(),
      sequenceNumber: json['sequenceNumber'] is num
          ? (json['sequenceNumber'] as num).toInt()
          : null,
      yearYY: parsedYear,
      issueDate: parseDate(json['issueDate']),
      subtotal: parsedSubtotal,
      taxTotal: parsedTaxTotal,
      total: parsedTotal,
      discountAmount: parsedDiscountAmount,
      discountPercent: parsedDiscountPercent,
      notes: json['notes']?.toString(),
      internalNotes: json['internalNotes']?.toString(),
      recurringSeriesId: readIdOrNull(json['recurringSeriesId'] ??
          json['seriesId'] ??
          json['recurrenceSeriesId']),
      occurrenceDate: parseDate(json['occurrenceDate']),
      isLinked: parsedIsLinked,
      isDuplicate: json['isDuplicate'] == true,
      linked: parsedLinked,
      linkStatusLabel: json['linkStatusLabel']?.toString(),
      totalFormatted: parsedTotalFormatted,
      linkedEntriesCount: parsedLinkedEntriesCount,
      linkedEntryId: readIdOrNull(
        json['linkedEntryId'] ??
            json['linked_entry_id'] ??
            json['statementEntryId'] ??
            json['statement_entry_id'],
      ),
      linkedEntryDate: parseDate(
        json['linkedEntryDate'] ?? json['linked_entry_date'],
      ),
      updateHistory: historyJson is List
          ? historyJson
              .whereType<Map>()
              .map((e) =>
                  InvoiceUpdateHistory.fromJson(e.cast<String, dynamic>()))
              .toList()
          : const [],
      issuerSnapshot: json['issuerSnapshot'] is Map<String, dynamic>
          ? BillingProfile.fromJson(json['issuerSnapshot'])
          : null,
      clientSnapshot: json['clientSnapshot'] is Map<String, dynamic>
          ? ClientBilling.fromJson(
              (json['clientSnapshot'] as Map).cast<String, dynamic>())
          : null,
      lines: effectiveLines,
      blocks: parsedBlocks,
      groupingMode: json['grouping'] is Map
          ? (json['grouping'] as Map)['mode']?.toString()
          : null,
      customGroups: json['grouping'] is Map &&
              (json['grouping'] as Map)['customGroups'] is List
          ? ((json['grouping'] as Map)['customGroups'] as List)
              .map((value) => value.toString()).toList()
          : const [],
      conceptSummaries:
          usesConceptFallback ? parsedConceptSummaries : const <String>[],
      deliveryStatus: json['deliveryStatus']?.toString(),
      sentAt: parseDate(json['sentAt']),
      sentBy: json['sentBy']?.toString(),
      deliveryChannel: json['deliveryChannel']?.toString(),
      deliveryError: json['deliveryError']?.toString(),
      paymentStatus: json['paymentStatus']?.toString(),
      paidAmount: parseNum(json['paidAmount']),
      paidAt: parseDate(json['paidAt']),
      paymentMethod: json['paymentMethod']?.toString(),
      paymentSource: json['paymentSource']?.toString(),
      invoiceType: json['invoiceType']?.toString(),
      finalSettlement: json['finalSettlement'] is Map
          ? InvoiceFinalSettlement.fromJson(
              (json['finalSettlement'] as Map).cast<String, dynamic>(),
            )
          : null,
      issuedBy: readIdOrNull(json['issuedBy']),
      issuedAt: parseDate(json['issuedAt']),
      issuedByName: (json['issuedByName'] ?? '').toString().trim().isEmpty
          ? null
          : json['issuedByName'].toString(),
      issuedByUser: json['issuedByUser'] is Map
          ? InvoiceIssuedByUser.fromJson(
              (json['issuedByUser'] as Map).cast<String, dynamic>(),
            )
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'invoiceNumber': invoiceNumber,
        'groupId': groupId,
        'clientId': clientId,
        if (clientName != null) 'clientName': clientName,
        if (pdfUrl != null) 'pdfUrl': pdfUrl,
        if (currency != null) 'currency': currency,
        if (documentLanguage != null) 'documentLanguage': documentLanguage,
        if (registeredAt != null)
          'registeredAt': registeredAt!.toIso8601String(),
        if (status != null) 'status': status,
        if (sequenceNumber != null) 'sequenceNumber': sequenceNumber,
        if (yearYY != null) 'yearYY': yearYY,
        if (issueDate != null) 'issueDate': issueDate!.toIso8601String(),
        if (subtotal != null) 'subtotal': subtotal,
        if (taxTotal != null) 'taxTotal': taxTotal,
        if (total != null) 'total': total,
        if (discountAmount != null) 'discountAmount': discountAmount,
        if (discountPercent != null) 'discountPercent': discountPercent,
        if (notes != null) 'notes': notes,
        if (internalNotes != null) 'internalNotes': internalNotes,
        if (recurringSeriesId != null) 'recurringSeriesId': recurringSeriesId,
        if (occurrenceDate != null)
          'occurrenceDate': occurrenceDate!.toIso8601String(),
        if (isLinked != null) 'isLinked': isLinked,
        if (linked != null) 'linked': linked,
        if (linkStatusLabel != null) 'linkStatusLabel': linkStatusLabel,
        if (totalFormatted != null) 'totalFormatted': totalFormatted,
        if (linkedEntriesCount != null)
          'linkedEntriesCount': linkedEntriesCount,
        if (linkedEntryId != null) 'linkedEntryId': linkedEntryId,
        if (linkedEntryDate != null)
          'linkedEntryDate': linkedEntryDate!.toIso8601String(),
        if (billingName != null) 'billingName': billingName,
        if (addressStreet != null) 'addressStreet': addressStreet,
        if (addressCity != null) 'addressCity': addressCity,
        if (addressPostalCode != null) 'addressPostalCode': addressPostalCode,
        if (addressProvince != null) 'addressProvince': addressProvince,
        if (addressCountry != null) 'addressCountry': addressCountry,
        if (entityType != null) 'entityType': entityType,
        if (updateHistory.isNotEmpty)
          'updateHistory': updateHistory.map((h) => h.toJson()).toList(),
        if (issuerSnapshot != null) 'issuerSnapshot': issuerSnapshot!.toJson(),
        if (clientSnapshot != null) 'clientSnapshot': clientSnapshot!.toJson(),
        if (lines.isNotEmpty) 'lines': lines.map((l) => l.toJson()).toList(),
        if (blocks.isNotEmpty) 'blocks': blocks.map((b) => b.toJson()).toList(),
        if (groupingMode != null) 'grouping': {
          'mode': groupingMode,
          'customGroups': customGroups,
        },
        if (conceptSummaries.isNotEmpty) 'concepts': conceptSummaries,
        if (deliveryStatus != null) 'deliveryStatus': deliveryStatus,
        if (sentAt != null) 'sentAt': sentAt!.toIso8601String(),
        if (sentBy != null) 'sentBy': sentBy,
        if (deliveryChannel != null) 'deliveryChannel': deliveryChannel,
        if (deliveryError != null) 'deliveryError': deliveryError,
        if (paymentStatus != null) 'paymentStatus': paymentStatus,
        if (paidAmount != null) 'paidAmount': paidAmount,
        if (paidAt != null) 'paidAt': paidAt!.toIso8601String(),
        if (paymentMethod != null) 'paymentMethod': paymentMethod,
        if (paymentSource != null) 'paymentSource': paymentSource,
        if (invoiceType != null) 'invoiceType': invoiceType,
        if (finalSettlement != null)
          'finalSettlement': finalSettlement!.toJson(),
        if (issuedBy != null) 'issuedBy': issuedBy,
        if (issuedAt != null) 'issuedAt': issuedAt!.toIso8601String(),
        if (issuedByName != null) 'issuedByName': issuedByName,
        if (issuedByUser != null) 'issuedByUser': issuedByUser!.toJson(),
      };

  Map<String, dynamic> toCreatePayload() {
    final draftLinesPayload = lines
        .map(
          (line) => line.toJson()
            ..remove('id')
            ..remove('invoiceId')
            ..remove('discountRate')
            ..remove('lineSubtotal')
            ..remove('lineTax'),
        )
        .toList(growable: false);

    return {
      'groupId': groupId,
      'clientId': clientId,
      if (pdfUrl != null && pdfUrl!.trim().isNotEmpty) 'pdfUrl': pdfUrl!.trim(),
      if (currency != null && currency!.trim().isNotEmpty)
        'currency': currency!.trim(),
      if (documentLanguage != null && documentLanguage!.trim().isNotEmpty)
        'documentLanguage': documentLanguage!.trim(),
      if (registeredAt != null)
        'registeredAt': registeredAt!.toUtc().toIso8601String(),
      if (status != null) 'status': status,
      if (issueDate != null) 'issueDate': _dateOnlyUtcIso(issueDate!),
      if (notes != null && notes!.trim().isNotEmpty) 'notes': notes!.trim(),
      if (subtotal != null) 'subtotal': subtotal,
      if (taxTotal != null) 'taxTotal': taxTotal,
      if (total != null) 'total': total,
      if (discountAmount != null) 'discountAmount': discountAmount,
      if (discountPercent != null) 'discountPercent': discountPercent,
      if (recurringSeriesId != null && recurringSeriesId!.trim().isNotEmpty)
        'seriesId': recurringSeriesId!.trim(),
      if (occurrenceDate != null)
        'occurrenceDate': occurrenceDate!.toUtc().toIso8601String(),
      if (blocks.isNotEmpty) 'blocks': blocks.map((b) => b.toJson()).toList(),
      if (groupingMode != null) 'grouping': {
        'mode': groupingMode,
        'customGroups': customGroups,
      },
      if (blocks.isEmpty && draftLinesPayload.isNotEmpty)
        'draftLines': draftLinesPayload,
    };
  }
}

class InvoiceUpdateHistory {
  final String field;
  final String? oldValue;
  final String? newValue;
  final String? userId;
  final DateTime? changedAt;
  final String? reason;

  const InvoiceUpdateHistory({
    required this.field,
    this.oldValue,
    this.newValue,
    this.userId,
    this.changedAt,
    this.reason,
  });

  factory InvoiceUpdateHistory.fromJson(Map<String, dynamic> json) {
    DateTime? parseDate(dynamic v) {
      if (v == null) return null;
      if (v is DateTime) return v;
      if (v is String) return DateTime.tryParse(v);
      if (v is Map && v[r'$date'] is String) {
        return DateTime.tryParse(v[r'$date'] as String);
      }
      if (v is Map && v[r'$date'] is num) {
        return DateTime.fromMillisecondsSinceEpoch(
            (v[r'$date'] as num).toInt());
      }
      return null;
    }

    String? asString(dynamic v) {
      if (v == null) return null;
      final s = v.toString().trim();
      return s.isEmpty ? null : s;
    }

    return InvoiceUpdateHistory(
      field: (json['field'] ?? '').toString(),
      oldValue: asString(json['oldValue']),
      newValue: asString(json['newValue']),
      userId: asString(json['userId'] ?? json['user']),
      changedAt: parseDate(json['changedAt']),
      reason: asString(json['reason']),
    );
  }

  Map<String, dynamic> toJson() => {
        'field': field,
        if (oldValue != null) 'oldValue': oldValue,
        if (newValue != null) 'newValue': newValue,
        if (userId != null) 'userId': userId,
        if (changedAt != null) 'changedAt': changedAt!.toIso8601String(),
        if (reason != null) 'reason': reason,
      };
}
