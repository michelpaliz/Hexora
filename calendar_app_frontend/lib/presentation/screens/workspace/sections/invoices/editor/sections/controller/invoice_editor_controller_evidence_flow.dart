part of '../invoice_editor_controller.dart';

extension InvoiceEditorControllerEvidenceFlow on InvoiceEditorController {
  bool _isPlaceholderBlock(InvoiceBlockDraft block) {
    if (block.type == InvoiceBlockType.worker && block.legacyBlock != null) {
      return false;
    }
    final hasDescription = block.description.text.trim().isNotEmpty;
    final hasTitle = block.title.text.trim().isNotEmpty;
    final hasText = block.text.text.trim().isNotEmpty;
    final hasSku = block.sku.text.trim().isNotEmpty;
    final hasConceptTitle = block.conceptTitleCtrl.text.trim().isNotEmpty;
    final hasConceptItems = block.conceptItemsCtrl.text.trim().isNotEmpty;
    final hasServiceDate = block.serviceDateCtrl.text.trim().isNotEmpty;
    final hasUnit = block.unitCtrl.text.trim().isNotEmpty;
    final hasDateValue = (block.dateValue ?? '').trim().isNotEmpty;
    final hasChecklistText = block.checklistItems.any(
      (item) => item.text.text.trim().isNotEmpty,
    );
    final hasNonDefaultQty = block.qty != null && block.qty != 1;
    final hasNonDefaultPrice = block.unitPrice != null && block.unitPrice != 0;
    final hasNonDefaultTax = block.taxRate != null && block.taxRate != 21;
    final hasLevel = block.level != null;

    // An untouched item created inside a group contains inherited metadata,
    // but it is still an empty editor placeholder rather than billable content.
    if (groupingMode == 'explicit' && block.isItem &&
        !hasDescription && !hasConceptItems && !hasUnit &&
        !hasNonDefaultQty && !hasNonDefaultPrice && !hasNonDefaultTax) {
      final parent = blocks.where((b) => b.isExplicitGroup &&
          b.blockId == block.parentGroupId).firstOrNull;
      if (parent != null) {
        final onlyInheritedTitle = !hasConceptTitle ||
            (parent.groupKind == 'unit' && block.conceptTitleCtrl.text.trim() == parent.groupValue);
        final onlyInheritedDate = !hasServiceDate ||
            (parent.groupKind == 'date' && cleanInvoiceServiceDate(block.serviceDateCtrl.text) == parent.groupValue);
        if (onlyInheritedTitle && onlyInheritedDate) return true;
      }
    }

    return !hasDescription &&
        !hasTitle &&
        !hasText &&
        !hasSku &&
        !hasConceptTitle &&
        !hasConceptItems &&
        !hasServiceDate &&
        !hasUnit &&
        !hasDateValue &&
        !hasChecklistText &&
        !hasNonDefaultQty &&
        !hasNonDefaultPrice &&
        !hasNonDefaultTax &&
        !hasLevel;
  }

  Future<String?> _ensureDraftIdForOcr(BuildContext context) async {
    final existing = _savedInvoice?.id.trim();
    if (existing != null && existing.isNotEmpty) return existing;
    final created = await _saveDraftInternal(context, allowEmptyLines: true);
    final id = created.id.trim();
    if (id.isEmpty) return null;
    return id;
  }

  Future<String?> ensureDraftIdForAiChat(BuildContext context) =>
      _ensureDraftIdForOcr(context);

  Future<void> extractLinesFromImage(BuildContext context) async {
    if (extractingLinesFromImage) return;

    final picked = await FilePicker.platform.pickFiles(
      allowMultiple: false,
      type: FileType.custom,
      allowedExtensions: const ['png', 'jpg', 'jpeg', 'jpe', 'webp', 'pdf'],
      withData: true,
    );
    final files = picked?.files;
    final file = (files == null || files.isEmpty) ? null : files.first;
    final bytes = file?.bytes;
    if (file == null || bytes == null || bytes.isEmpty) return;
    if (!context.mounted) return;
    _lastOcrImageBytes = bytes;
    _lastOcrImageName = file.name;
    notifyListeners();

    try {
      final draftId = await _ensureDraftIdForOcr(context);
      if (!context.mounted) return;
      if (draftId == null || draftId.isEmpty) {
        final l = AppLocalizations.of(context)!;
        throw Exception(l.invoiceDraftSaveFailedSnack);
      }
      await _ocrFlow.startExtraction(
        OcrImageFile(bytes: bytes, fileName: file.name),
        draftId,
      );
      if (!context.mounted) return;
      if (_ocrState.stage == OcrExtractionStage.error &&
          _ocrState.extractionError != null &&
          context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(_ocrState.extractionError!)),
        );
      }
    } catch (e) {
      if (!context.mounted) return;
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.failedToUploadImage,
            ),
          ),
        ),
      );
    }
  }

  void applyExtractedLinesToDraft() {
    _applySuggestedLines(_ocrState.extractedLines,
        preserveBlocks: _useBlocks && groupingMode != null);
  }

  void applyAiSuggestedLines(List<OcrExtractedLineDraft> extracted) {
    if (extracted.isEmpty) return;
    if (_useBlocks) {
      final existingItems = blocks
          .where((block) => block.type == InvoiceBlockType.item &&
              block.isBillable && (block.unitPrice ?? 0) > 0 &&
              !_isPlaceholderBlock(block))
          .toList();
      InvoiceBlockDraft? sourceFor(OcrExtractedLineDraft line, int index) {
        final match = RegExp(r'^existing-(\d+)$').firstMatch(line.draftId ?? '');
        final sourceIndex = match == null
            ? (groupingMode != 'explicit' && extracted.length == existingItems.length ? index : -1)
            : (int.tryParse(match.group(1) ?? '') ?? 0) - 1;
        return sourceIndex >= 0 && sourceIndex < existingItems.length
            ? existingItems[sourceIndex]
            : null;
      }
      if (groupingMode == 'explicit') {
        final seen = <String>{};
        for (var index = 0; index < extracted.length; index++) {
          final line = extracted[index];
          if ((line.draftId ?? '').isEmpty) continue;
          if ((line.draftId!.startsWith('existing-') && sourceFor(line, index) == null) ||
              !seen.add(line.draftId!)) {
            throw StateError('AI proposal contains an unknown or repeated item reference. Regenerate the proposal.');
          }
        }
      }
      final replacements = [
        for (var index = 0; index < extracted.length; index++)
          () {
            final line = extracted[index];
            final source = sourceFor(line, index);
            return InvoiceBlockDraft(
              type: InvoiceBlockType.item,
              blockId: source?.blockId,
              parentGroupId: source?.parentGroupId,
              sku: source?.sku.text,
              conceptTitle: line.conceptTitle,
              conceptItems: line.conceptItems,
              serviceDate: line.serviceDate,
              customGroup: line.customGroup ?? source?.customGroup,
              serviceDateCleared: line.serviceDate == null,
              isCompositeConcept: line.isCompositeConcept,
              description: _optionalDetailText(line.description,
                  conceptTitle: line.conceptTitle,
                  conceptItems: line.conceptItems),
              qty: line.quantity.toString(),
              unit: line.unitLabel ?? line.unit,
              unitPrice: line.unitPrice.toStringAsFixed(2),
              discountRate: source?.discountRateCtrl.text,
              taxRate: line.taxRate.toStringAsFixed(2),
              level: source?.levelCtrl.text,
              isBillable: true,
            );
          }(),
      ];
      if (groupingMode == 'explicit') {
        final byId = {for (final item in replacements) item.blockId: item};
        final next = <InvoiceBlockDraft>[];
        final removed = <InvoiceBlockDraft>[];
        for (final block in blocks) {
          if (existingItems.contains(block) || _isPlaceholderBlock(block)) {
            final replacement = byId.remove(block.blockId);
            if (replacement != null) next.add(replacement);
            removed.add(block);
          } else {
            next.add(block);
          }
        }
        for (final item in byId.values) {
          item.parentGroupId = null;
          next.add(item);
        }
        blocks..clear()..addAll(next);
        notifyUi();
        WidgetsBinding.instance.addPostFrameCallback((_) {
          for (final block in removed) { block.dispose(); }
        });
        return;
      }
      final previous = List<InvoiceBlockDraft>.of(blocks);
      final next = <InvoiceBlockDraft>[];
      final removed = <InvoiceBlockDraft>[];
      var index = 0;
      for (final block in previous) {
        if (block.type == InvoiceBlockType.date) {
          // AI proposals carry dates on each item. Retaining an old date
          // heading would reapply a date the user explicitly removed.
          removed.add(block);
        } else if (block.type == InvoiceBlockType.item &&
            block.isBillable && (block.unitPrice ?? 0) > 0 ||
            _isPlaceholderBlock(block)) {
          if (index < replacements.length) next.add(replacements[index++]);
          removed.add(block);
        } else {
          next.add(block);
        }
      }
      next.addAll(replacements.skip(index));
      blocks
        ..clear()
        ..addAll(next);
      if (groupingMode == 'custom') {
        for (final group in replacements.map((block) => block.customGroup)) {
          if (group != null && group.isNotEmpty &&
              !customGroups.contains(group)) {
            customGroups.add(group);
          }
        }
      }
      notifyUi();
      WidgetsBinding.instance.addPostFrameCallback((_) {
        for (final block in removed) {
          block.dispose();
        }
      });
      return;
    }
    final previous = List<LineDraft>.of(lines);
    lines.clear();
    _applySuggestedLines(extracted, preserveBlocks: false);
    for (var index = 0; index < extracted.length; index++) {
      final match = RegExp(r'^existing-(\d+)$')
          .firstMatch(extracted[index].draftId ?? '');
      final sourceIndex = match == null
          ? (extracted.length == previous.length ? index : -1)
          : (int.tryParse(match.group(1) ?? '') ?? 0) - 1;
      if (sourceIndex < 0 || sourceIndex >= previous.length) continue;
      final source = previous[sourceIndex];
      final target = lines[index];
      target.id = source.id;
      target.evidenceBlobName = source.evidenceBlobName;
      target.sku = source.sku;
      target.discountRateCtrl.text = source.discountRateCtrl.text;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      for (final line in previous) {
        line.dispose();
      }
    });
  }

  List<Map<String, dynamic>>? aiOrganizationBlocks() => groupingMode == 'explicit'
      ? _sanitizeBlocks(blocks).map((b) => b.toJson()).toList() : null;

  List<OcrExtractedLineDraft> aiChatCurrentLines() {
    final currentBlocks = _useBlocks
        ? _sanitizeBlocks(blocks)
        : _blocksFromLines(lines);
    final payload = _draftLinesPayloadFromBlocks(currentBlocks, itemsOnly: true);
    final billableBlocks = currentBlocks.where((block) =>
        block.type == InvoiceBlockType.item &&
        block.isBillable != false &&
        (block.unitPrice ?? 0) > 0).toList();
    return [
      for (var index = 0; index < payload.length; index++)
        () {
          final line = payload[index];
          final quantity = (line['quantity'] as num?)?.toDouble() ?? 1;
          final unitPrice = (line['unitPrice'] as num?)?.toDouble() ?? 0;
          final taxRate = (line['taxRate'] as num?)?.toDouble() ?? 21;
          final subtotal = quantity * unitPrice;
          final tax = subtotal * taxRate / 100;
          return OcrExtractedLineDraft(
            position: index + 1,
            description: (line['description'] ?? '').toString(),
            quantity: quantity,
            unit: line['unit']?.toString(),
            unitLabel: line['unitLabel']?.toString() ?? line['unit']?.toString(),
            unitPrice: unitPrice,
            taxRate: taxRate,
            lineSubtotal: subtotal,
            lineTax: tax,
            lineTotal: subtotal + tax,
            sourceText: '',
            conceptTitle: line['conceptTitle']?.toString(),
            conceptItems: (line['conceptItems'] as List?)
                ?.map((item) => item.toString())
                .toList(growable: false),
            serviceDate: line['serviceDate']?.toString(),
            customGroup: groupingMode == 'custom'
                ? (index < billableBlocks.length
                    ? billableBlocks[index].customGroup : null)
                : null,
            isCompositeConcept: line['isCompositeConcept'] as bool?,
            parseMethod: 'existing-invoice',
            draftId: 'existing-${index + 1}',
          );
        }(),
    ];
  }

  void _applySuggestedLines(List<OcrExtractedLineDraft> extracted,
      {required bool preserveBlocks}) {
    if (extracted.isEmpty) return;
    if (_useBlocks && preserveBlocks) {
      if (blocks.length == 1 && _isPlaceholderBlock(blocks.first)) {
        blocks.first.dispose();
        blocks.clear();
      }
      for (final line in extracted) {
        blocks.add(InvoiceBlockDraft(
          type: InvoiceBlockType.item,
          conceptTitle: line.conceptTitle,
          conceptItems: line.conceptItems,
          serviceDate: line.serviceDate,
          isCompositeConcept: line.isCompositeConcept,
          description: _optionalDetailText(line.description,
              conceptTitle: line.conceptTitle, conceptItems: line.conceptItems),
          qty: line.quantity.toString(),
          unit: line.unitLabel ?? line.unit,
          unitPrice: line.unitPrice.toStringAsFixed(2),
          taxRate: line.taxRate.toStringAsFixed(2),
        ));
      }
      notifyUi();
      return;
    }
    if (_useBlocks) {
      _useBlocks = false;
      _resetDraftLines();
    } else if (lines.length == 1) {
      final only = lines.first;
      final isPlaceholder = only.description.text.trim().isEmpty &&
          (only.unitPrice ?? 0) == 0 &&
          (only.quantity ?? 1) == 1;
      if (isPlaceholder) {
        _resetDraftLines();
      }
    }

    final startAt = lines.length;
    for (var i = 0; i < extracted.length; i++) {
      final line = extracted[i];
      final draft = LineDraft(
        position: startAt + i + 1,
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
      draft.unitPriceCtrl.text = line.unitPrice.toStringAsFixed(2);
      draft.taxRateCtrl.text = line.taxRate.toStringAsFixed(2);
      lines.add(draft);
    }
    notifyUi();
  }

  void clearExtractedLines() {
    _ocrFlow.resetExtraction();
    _lastOcrImageBytes = null;
    _lastOcrImageName = null;
    notifyListeners();
  }

  Future<void> previewLastOcrImage(BuildContext context) async {
    final bytes = _lastOcrImageBytes;
    if (bytes == null || !context.mounted) return;
    final l = AppLocalizations.of(context)!;
    final title = (_lastOcrImageName ?? '').trim().isEmpty
        ? l.invoiceLinesModePhoto
        : _lastOcrImageName!.trim();
    await showHexoraDialog<void>(
      context: context,
      builder: (dialogContext) {
        final cs = Theme.of(dialogContext).colorScheme;
        return Dialog(
          insetPadding: const EdgeInsets.all(20),
          child: ConstrainedBox(
            constraints: const BoxConstraints(
              maxWidth: 960,
              maxHeight: 760,
            ),
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 10, 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: Text(
                          title,
                          style: Theme.of(dialogContext)
                              .textTheme
                              .titleMedium
                              ?.copyWith(fontWeight: FontWeight.w700),
                        ),
                      ),
                      IconButton(
                        tooltip: l.close,
                        onPressed: () => Navigator.of(dialogContext).pop(),
                        icon: const Icon(Icons.close),
                      ),
                    ],
                  ),
                ),
                Expanded(
                  child: Container(
                    width: double.infinity,
                    color: cs.surfaceContainerHighest.withValues(alpha: 0.35),
                    child: InteractiveViewer(
                      minScale: 0.8,
                      maxScale: 5,
                      child: Center(
                        child: Image.memory(
                          bytes,
                          fit: BoxFit.contain,
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 8),
              ],
            ),
          ),
        );
      },
    );
  }

  bool canAttachEvidenceForLine(LineDraft line) =>
      (line.id ?? '').trim().isNotEmpty;

  String? lineEvidenceBlobName(LineDraft line) {
    final value = (line.evidenceBlobName ?? '').trim();
    return value.isEmpty ? null : value;
  }

  String _resolveMimeTypeFromFile(PlatformFile file) {
    final raw = (file.extension ?? '').toLowerCase().trim();
    switch (raw) {
      case 'jpg':
      case 'jpeg':
      case 'jpe':
        return 'image/jpeg';
      case 'png':
        return 'image/png';
      case 'webp':
        return 'image/webp';
      case 'pdf':
        return 'application/pdf';
      default:
        return '';
    }
  }

  Future<void> attachEvidenceForLine(
    BuildContext context,
    LineDraft line,
  ) async {
    final invoiceId = (_savedInvoice?.id ?? '').trim();
    final lineId = (line.id ?? '').trim();
    if (invoiceId.isEmpty || lineId.isEmpty) {
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceNoId)),
      );
      return;
    }

    final picked = await FilePicker.platform.pickFiles(
      allowMultiple: false,
      type: FileType.custom,
      allowedExtensions: const ['jpg', 'jpeg', 'jpe', 'png', 'webp', 'pdf'],
      withData: true,
    );
    final files = picked?.files;
    final file = (files == null || files.isEmpty) ? null : files.first;
    final bytes = file?.bytes;
    if (file == null || bytes == null || bytes.isEmpty) return;
    if (!context.mounted) return;

    final mimeType = _resolveMimeTypeFromFile(file);
    if (mimeType.isEmpty) {
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceAttachFailed)),
      );
      return;
    }

    try {
      final result = await _linesApi.attachEvidenceToLine(
        invoiceId: invoiceId,
        lineId: lineId,
        file: line_ev.InvoiceLineEvidenceFile(
          bytes: bytes,
          fileName: file.name,
          mimeType: mimeType,
        ),
      );
      line.evidenceBlobName = result.evidenceBlobName;
      notifyListeners();
      if (!context.mounted) return;
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceAttached)),
      );
      await _previewEvidenceUrl(
        context,
        line,
        evidenceUrl: result.evidenceUrl,
        evidenceBlobName: result.evidenceBlobName,
      );
    } on line_ev.InvoiceLineEvidenceException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.userMessage)),
      );
    } catch (_) {
      if (!context.mounted) return;
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceAttachFailed)),
      );
    }
  }

  Future<void> openEvidenceForLine(
    BuildContext context,
    LineDraft line,
  ) async {
    await _previewEvidenceUrl(context, line);
  }

  Future<void> deleteEvidenceForLine(
    BuildContext context,
    LineDraft line,
  ) async {
    final invoiceId = (_savedInvoice?.id ?? '').trim();
    final lineId = (line.id ?? '').trim();
    if (invoiceId.isEmpty || lineId.isEmpty) {
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceNoId)),
      );
      return;
    }
    try {
      await _linesApi.deleteLineEvidence(invoiceId, lineId);
      line.evidenceBlobName = null;
      notifyListeners();
      if (!context.mounted) return;
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceRemoved)),
      );
    } on line_ev.InvoiceLineEvidenceException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.userMessage)),
      );
    } catch (_) {
      if (!context.mounted) return;
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceDeleteFailed)),
      );
    }
  }

  bool _isImageEvidence(String? value) {
    final source = (value ?? '').toLowerCase();
    return source.endsWith('.jpg') ||
        source.endsWith('.jpeg') ||
        source.endsWith('.jpe') ||
        source.endsWith('.png') ||
        source.endsWith('.webp') ||
        source.contains('image/jpeg') ||
        source.contains('image/png') ||
        source.contains('image/webp');
  }

  Future<void> _previewEvidenceUrl(
    BuildContext context,
    LineDraft line, {
    String? evidenceUrl,
    String? evidenceBlobName,
  }) async {
    final invoiceId = (_savedInvoice?.id ?? '').trim();
    final lineId = (line.id ?? '').trim();
    if (invoiceId.isEmpty || lineId.isEmpty) {
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceNoId)),
      );
      return;
    }

    try {
      String url = (evidenceUrl ?? '').trim();
      String blobName =
          (evidenceBlobName ?? line.evidenceBlobName ?? '').trim();
      if (url.isEmpty) {
        final read = await _linesApi.getLineEvidenceReadUrl(
          invoiceId,
          lineId,
          blobName: blobName.isEmpty ? null : blobName,
        );
        url = read.url.trim();
        if (blobName.isEmpty) {
          blobName = read.blobName.trim();
        }
      }

      final uri = Uri.tryParse(url);
      if (uri == null || url.isEmpty) {
        throw Exception('invalid-url');
      }
      if (!context.mounted) return;

      final isImage = _isImageEvidence(blobName) || _isImageEvidence(url);
      if (!isImage) {
        await launchUrl(uri, mode: LaunchMode.platformDefault);
        return;
      }

      await showHexoraDialog<void>(
        context: context,
        builder: (dialogContext) {
          final l = AppLocalizations.of(dialogContext)!;
          final cs = Theme.of(dialogContext).colorScheme;
          return Dialog(
            insetPadding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(
                maxWidth: 960,
                maxHeight: 760,
              ),
              child: Column(
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 10, 10),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            l.invoiceLineEvidenceOpen,
                            style: Theme.of(dialogContext)
                                .textTheme
                                .titleMedium
                                ?.copyWith(fontWeight: FontWeight.w700),
                          ),
                        ),
                        IconButton(
                          tooltip: l.close,
                          onPressed: () => Navigator.of(dialogContext).pop(),
                          icon: const Icon(Icons.close),
                        ),
                      ],
                    ),
                  ),
                  Expanded(
                    child: Container(
                      width: double.infinity,
                      color: cs.surfaceContainerHighest.withValues(alpha: 0.35),
                      child: InteractiveViewer(
                        minScale: 0.8,
                        maxScale: 5,
                        child: Center(
                          child: Image.network(
                            url,
                            fit: BoxFit.contain,
                            errorBuilder: (_, __, ___) => Padding(
                              padding: const EdgeInsets.all(24),
                              child: Text(
                                l.invoiceLineEvidenceOpenFailed,
                                textAlign: TextAlign.center,
                              ),
                            ),
                            loadingBuilder: (c, child, progress) {
                              if (progress == null) return child;
                              return const Center(
                                child: CircularProgressIndicator(),
                              );
                            },
                          ),
                        ),
                      ),
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(12, 10, 12, 12),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        OutlinedButton.icon(
                          onPressed: () => launchUrl(
                            uri,
                            mode: LaunchMode.platformDefault,
                          ),
                          icon: const Icon(Icons.open_in_new),
                          label: Text(l.invoiceOpenCta),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          );
        },
      );
    } on line_ev.InvoiceLineEvidenceException catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(e.userMessage)),
      );
    } catch (_) {
      if (!context.mounted) return;
      final l = AppLocalizations.of(context)!;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceLineEvidenceOpenFailed)),
      );
    }
  }

  List<InvoiceBlock> _sanitizeBlocks(List<InvoiceBlockDraft> draftBlocks) {
    String? legacyDescriptionFallback(InvoiceBlock block) {
      final detail = (block.description ?? '').trim();
      if (detail.isNotEmpty) return detail;
      final firstConcept = (block.conceptItems ?? const <String>[])
          .map((item) => item.trim())
          .firstWhere((item) => item.isNotEmpty, orElse: () => '');
      if (firstConcept.isNotEmpty) return firstConcept;
      final title = (block.conceptTitle ?? '').trim();
      return title.isEmpty ? null : title;
    }

    final sanitized =
        draftBlocks.where((draft) => !_isPlaceholderBlock(draft)).map((draft) {
      final block = draft.toBlock();
      final type = block.type;
      if (groupingMode == 'explicit') return block;
      if (type == InvoiceBlockType.item) {
        return InvoiceBlock(
          type: type,
          sku: block.sku,
          conceptItems: block.conceptItems,
          conceptTitle: block.conceptTitle,
          customGroup: block.customGroup,
          serviceDate: block.serviceDate,
          serviceDateCleared: block.serviceDateCleared,
          isCompositeConcept: block.isCompositeConcept,
          description: legacyDescriptionFallback(block),
          qty: block.qty,
          unit: block.unit,
          unitPrice: block.unitPrice,
          discountRate: block.discountRate,
          taxRate: block.taxRate,
          level: block.level,
          isBillable: block.isBillable,
        );
      }
      if (type == InvoiceBlockType.date ||
          type == InvoiceBlockType.section ||
          type == InvoiceBlockType.subsection) {
        return InvoiceBlock(
          type: type,
          title: block.title,
          level: type == InvoiceBlockType.subsection ? block.level : null,
        );
      }
      if (type == InvoiceBlockType.note) {
        return InvoiceBlock(
          type: type,
          text: block.text,
          level: block.level,
        );
      }
      if (type == InvoiceBlockType.checklist) {
        return InvoiceBlock(
          type: type,
          items: block.items,
          level: block.level,
        );
      }
      // Preserve unsupported historical block fields rather than rebuilding them.
      if (type == InvoiceBlockType.worker) return block;
      return InvoiceBlock(type: type);
    }).toList();
    return groupingMode == null ? buildInvoiceBlocksPayload(sanitized) : sanitized;
  }

  Map<String, dynamic> _buildDraftUpdatePayload(List<InvoiceBlock> blocks) {
    final draftLines = _draftLinesPayloadFromBlocks(blocks);
    return {
      if (_clientId != null) 'clientId': _clientId,
      if (invoiceDate.value != null)
        'issueDate': DateTime.utc(
          invoiceDate.value!.year,
          invoiceDate.value!.month,
          invoiceDate.value!.day,
          12,
        ).toIso8601String(),
      'notes': notes.text.trim(),
      if (currency.text.trim().isNotEmpty) 'currency': currency.text.trim(),
      if (_documentLanguage != null) 'documentLanguage': _documentLanguage,
      ...buildDiscountPayload(),
      'blocks': blocks.map((b) => b.toJson()).toList(),
      if (groupingMode != null) 'grouping': {
        'mode': groupingMode,
        'customGroups': customGroups,
      },
      if (!_useBlocks && draftLines.isNotEmpty) ...{
        'draftLines': draftLines,
        'lines': draftLines,
      },
    };
  }

  Map<String, dynamic> _buildIssuedUpdatePayload(
    List<InvoiceBlock> blocks,
    String reason,
  ) {
    final current = _savedInvoice ?? initialInvoice;
    final draftLines = _draftLinesPayloadFromBlocks(blocks);
    final payload = <String, dynamic>{
      if (_clientId != null) 'clientId': _clientId,
      if (invoiceDate.value != null)
        'issueDate': DateTime.utc(
          invoiceDate.value!.year,
          invoiceDate.value!.month,
          invoiceDate.value!.day,
          12,
        ).toIso8601String(),
      'notes': notes.text.trim(),
      'currency': currency.text.trim().isEmpty ? 'EUR' : currency.text.trim(),
      'reason': reason.trim(),
      if (_issuedClientSnapshot.isNotEmpty)
        'clientSnapshot': _issuedClientSnapshot,
      if (_issuedIssuerSnapshot.isNotEmpty)
        'issuerSnapshot': _issuedIssuerSnapshot,
      if ((_issuedClientSnapshot['legalName'] ?? current?.billingName ?? '')
          .toString()
          .trim()
          .isNotEmpty)
        'billingName':
            _issuedClientSnapshot['legalName'] ?? current?.billingName,
      for (final key in const [
        'addressStreet',
        'addressCity',
        'addressPostalCode',
        'addressProvince',
        'addressCountry',
      ])
        if ((_issuedClientSnapshot[key] ?? '').toString().trim().isNotEmpty)
          key: _issuedClientSnapshot[key],
      if ((current?.entityType ?? '').trim().isNotEmpty)
        'entityType': current?.entityType,
    };
    if (!financialFieldsReadOnly) {
      payload.addAll({
        ...buildDiscountPayload(),
        'blocks': blocks.map((b) => b.toJson()).toList(),
        if (groupingMode != null) 'grouping': {
          'mode': groupingMode,
          'customGroups': customGroups,
        },
        if (!_useBlocks) 'lines': draftLines,
      });
    }
    return payload;
  }

  List<Map<String, dynamic>> _draftLinesPayloadFromBlocks(
    List<InvoiceBlock> blocks, {
    bool itemsOnly = false,
  }) {
    var position = 1;
    final lines = <Map<String, dynamic>>[];
    String? inheritedServiceDate;
    for (final block in blocks) {
      if (block.type == InvoiceBlockType.date) {
        inheritedServiceDate = cleanInvoiceServiceDate(block.title);
        continue;
      }
      if (block.type != InvoiceBlockType.item) inheritedServiceDate = null;
      if (itemsOnly && block.type != InvoiceBlockType.item) continue;
      final isBillable =
          block.type == InvoiceBlockType.item && block.isBillable != false;
      if (!isBillable || (block.unitPrice ?? 0) <= 0) continue;
      final description =
          (block.description ?? block.title ?? block.text ?? '').trim();
      final unitPrice = block.unitPrice ?? 0;
      if (description.isEmpty || unitPrice <= 0) continue;
      final line = InvoiceLine(
        invoiceId: _editingDraftId ?? '',
        position: position++,
        description: description,
        quantity: block.qty ?? 1,
        unit: block.unit,
        unitLabel: block.unit,
        unitPrice: unitPrice,
        discountRate: block.discountRate ?? 0,
        taxRate: block.taxRate ?? 21,
        sku: block.sku,
        conceptItems: block.conceptItems,
        conceptTitle: block.conceptTitle,
        serviceDate: block.serviceDateCleared
            ? null
            : block.serviceDate ?? inheritedServiceDate,
        isCompositeConcept: block.isCompositeConcept,
      ).toJson()
        ..remove('id')
        ..remove('invoiceId')
        ..remove('lineSubtotal')
        ..remove('lineTax')
        ..remove('lineTotal');
      lines.add(line);
    }
    return lines;
  }

  List<InvoiceBlock> _blocksFromLines(List<LineDraft> draftLines) {
    final blocks = <InvoiceBlock>[];
    for (final line in draftLines) {
      line.syncConceptMetadata();
      final desc = line.description.text.trim();
      final unitPrice = line.unitPrice ?? 0;
      final items = cleanInvoiceConceptItems(
        line.conceptItems,
        staleSku: line.sku,
      );
      final title = invoiceConceptTitleFrom(
        conceptTitle: line.conceptTitle,
        sku: line.sku,
      );
      final hasConcept =
          desc.isNotEmpty || title != null || (items?.isNotEmpty ?? false);
      if (!hasConcept || unitPrice <= 0) continue;
      blocks.add(InvoiceBlock(
        type: InvoiceBlockType.item,
        sku: isInvoiceUnitCode(line.sku) ? line.sku : null,
        conceptItems: items,
        conceptTitle: title,
        serviceDate: cleanInvoiceServiceDate(line.serviceDate),
        isCompositeConcept:
            line.isCompositeConcept ?? ((items?.length ?? 0) > 1 ? true : null),
        description: desc.isNotEmpty
            ? desc
            : (items?.isNotEmpty ?? false)
                ? items!.first
                : title,
        qty: line.quantity ?? 1,
        unit: line.unitCtrl.text.trim().isEmpty ? null : line.unitCtrl.text.trim(),
        unitPrice: unitPrice,
        taxRate: line.taxRate ?? 21,
        isBillable: true,
      ));
    }
    return blocks;
  }

  Future<void> handleSaveDraft(
    BuildContext context, {
    bool confirmIfEditing = true,
  }) async {
    final l = AppLocalizations.of(context)!;
    try {
      final editing =
          _editingDraftId != null && _editingDraftId!.trim().isNotEmpty;
      if (editingIssued) {
        final reason = await _requestIssuedChangeReason(context);
        if (reason == null) return;
        _issuedChangeReason = reason;
      } else if (editing && confirmIfEditing) {
        final confirmed = await showHexoraDialog<bool>(
          context: context,
          builder: (_) => AlertDialog(
            title: const Text('Update Draft Invoice'),
            content: const Text(
              'Edit draft details and line items before issuing the invoice.',
            ),
            actions: [
              TextButton(
                onPressed: () => Navigator.of(context).pop(false),
                child:
                    Text(MaterialLocalizations.of(context).cancelButtonLabel),
              ),
              FilledButton(
                onPressed: () => Navigator.of(context).pop(true),
                child: Text(l.saveDraft),
              ),
            ],
          ),
        );
        if (confirmed != true) return;
      }

      if (!context.mounted) return;
      await saveDraft(context);
      if (!context.mounted) return;

      _showDraftSuccessSnack(
        context,
        title: editingIssued
            ? (Localizations.localeOf(context).languageCode == 'es'
                ? 'Factura actualizada'
                : 'Invoice updated')
            : editing
                ? l.invoiceDraftUpdatedSnackTitle
                : l.invoiceDraftSavedSnackTitle,
        message: editingIssued
            ? (Localizations.localeOf(context).languageCode == 'es'
                ? 'Los cambios y el historial se guardaron correctamente.'
                : 'Changes and history were saved successfully.')
            : editing
                ? l.invoiceDraftUpdatedSnackMessage
                : l.invoiceDraftSavedSnackMessage,
        dismissLabel: l.invoiceDraftSnackDismiss,
      );
    } catch (e) {
      if (e is InvoicesApiException) {
        debugPrint(
          '[InvoiceDraft] ${e.method} ${e.url} failed '
          '(${e.statusCode}): ${e.message}',
        );
      } else {
        debugPrint('[InvoiceDraft] save failed: $e');
      }
      if (!context.mounted) return;
      final isEs = Localizations.localeOf(context).languageCode == 'es';
      final issuedMessage = editingIssued && e is InvoicesApiException
          ? switch (e.statusCode) {
              400 => e.message.trim().isNotEmpty
                  ? e.message
                  : (isEs
                      ? 'Revisa los valores y escribe un motivo para el cambio.'
                      : 'Check the values and provide a reason for the change.'),
              403 => isEs
                  ? 'No tienes permiso para editar esta factura.'
                  : 'You do not have permission to edit this invoice.',
              404 => isEs ? 'No se encontro la factura.' : 'Invoice not found.',
              409 => e.message.trim().isNotEmpty
                  ? e.message
                  : (isEs
                      ? 'La factura no se puede modificar en su estado actual. Comprueba los pagos o si es una liquidacion final.'
                      : 'The invoice cannot be changed in its current state. Check payments or final-settlement restrictions.'),
              _ => e.message,
            }
          : null;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            issuedMessage ??
                _safeErrorMessage(
                  context,
                  e,
                  fallback: l.invoiceDraftSaveFailedSnack,
                ),
          ),
        ),
      );
    }
  }

  Future<String?> _requestIssuedChangeReason(BuildContext context) async {
    final controller = TextEditingController();
    final formKey = GlobalKey<FormState>();
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    try {
      return await showHexoraDialog<String>(
        context: context,
        builder: (dialogContext) => AlertDialog(
          title: Text(isEs ? 'Confirmar cambios' : 'Confirm changes'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(isEs
                  ? 'El cambio quedará registrado con tu usuario, fecha y motivo. Si ya enviaste el PDF, tendrás que compartir la versión actualizada.'
                  : 'This change will be recorded with your name, date and reason. If you already sent the PDF, share the updated version.'),
              const SizedBox(height: 12),
              Form(
                key: formKey,
                child: TextFormField(
                  controller: controller,
                  autofocus: true,
                  maxLines: 3,
                  maxLength: 500,
                  decoration: InputDecoration(
                    labelText: isEs ? 'Motivo del cambio' : 'Reason for change',
                    hintText: isEs
                        ? 'Ej.: Corrección solicitada por el cliente'
                        : 'E.g. Correction requested by the client',
                  ),
                  validator: (value) => (value ?? '').trim().isEmpty
                      ? (isEs
                          ? 'El motivo es obligatorio.'
                          : 'A reason is required.')
                      : null,
                ),
              ),
            ],
          ),
          actions: [
            PointerInterceptor(
              child: TextButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child:
                    Text(MaterialLocalizations.of(context).cancelButtonLabel),
              ),
            ),
            PointerInterceptor(
              child: FilledButton(
                onPressed: () {
                  if (formKey.currentState?.validate() != true) return;
                  Navigator.of(dialogContext).pop(controller.text.trim());
                },
                child: Text(isEs ? 'Guardar cambios' : 'Save changes'),
              ),
            ),
          ],
        ),
      );
    } finally {
      // showDialog completes before its exit transition has removed the
      // TextFormField. Disposing immediately makes the still-mounted field
      // read a disposed controller during that final frame.
      await Future<void>.delayed(kThemeAnimationDuration);
      controller.dispose();
    }
  }

  void _showDraftSuccessSnack(
    BuildContext context, {
    required String title,
    required String message,
    required String dismissLabel,
  }) {
    // Reuse the shared document-saved toast so receipts, invoices and
    // presupuestos all confirm a save the same way.
    showDocumentSavedSnack(
      context,
      title: title,
      message: message,
      reference: _savedInvoice?.invoiceNumber,
      dismissLabel: dismissLabel,
    );
  }

  Future<void> previewPdf(BuildContext context) async {
    final l = AppLocalizations.of(context)!;
    if (_previewing) return;
    _previewing = true;
    notifyListeners();
    try {
      final inv = editingIssued
          ? (_savedInvoice ?? initialInvoice!)
          : await saveDraft(context);
      final count = editingIssued
          ? (inv.lines.isNotEmpty
              ? inv.lines.length
              : _draftLinesPayloadFromBlocks(_sanitizeBlocks(blocks)).length)
          : _useBlocks
              ? _draftLinesPayloadFromBlocks(_sanitizeBlocks(blocks)).length
              : (inv.lines.isNotEmpty
                  ? inv.lines.length
                  : _billableLineDrafts().length);
      if (count == 0 && !editingIssued) {
        if (!context.mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.invoiceLinesRequired)),
        );
        return;
      }
      final invoiceId = inv.id.trim();
      if (invoiceId.isEmpty) {
        throw Exception(l.invoicePdfPreviewFailedSnack);
      }
      // Draft creation and the PDF projection are eventually consistent on
      // the server. Give the preview endpoint a brief chance to see the new
      // draft before surfacing an error to the user.
      http.Response? previewResponse;
      Object? previewError;
      for (var attempt = 0; attempt < 3; attempt++) {
        try {
          previewResponse = await _invoicesApi.previewPdf(invoiceId);
          break;
        } catch (error) {
          previewError = error;
          if (attempt == 2 || !error.toString().contains('404')) rethrow;
          await Future<void>.delayed(const Duration(milliseconds: 350));
        }
      }
      if (previewResponse == null) {
        throw previewError ?? Exception('Preview unavailable');
      }
      final r = previewResponse;
      final Uint8List bytes = InvoiceEditorPdf.validatePdf(r);

      _previewPdfBytes = bytes;
      _previewedPdf = true;
      notifyListeners();
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.invoicePdfPreviewFailedSnack,
            ),
          ),
        ),
      );
    } finally {
      _previewing = false;
      notifyListeners();
    }
  }

  Future<void> _refreshPreviewAfterIssuedUpdate(BuildContext context) async {
    final invoice = _savedInvoice;
    if (invoice == null || invoice.id.trim().isEmpty) return;
    try {
      final response = await _invoicesApi.previewPdf(invoice.id);
      _previewPdfBytes = InvoiceEditorPdf.validatePdf(response);
      _previewedPdf = true;
    } catch (error) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              error,
              fallback:
                  AppLocalizations.of(context)!.invoicePdfPreviewFailedSnack,
            ),
          ),
        ),
      );
    }
  }

  static const _invoiceChronologyErrorMessage =
      'Esta factura tiene una fecha anterior a la última factura emitida. '
      'Para mantener la numeración cronológica, debes emitir primero las '
      'facturas de fechas anteriores o corregir la fecha.';

  DateTime? _invoiceChronologyDate(Invoice invoice) {
    return invoice.issueDate ?? invoice.occurrenceDate ?? invoice.registeredAt;
  }

  bool _isBeforeCalendarDay(DateTime value, DateTime limit) {
    final valueDay = DateTime(value.year, value.month, value.day);
    final limitDay = DateTime(limit.year, limit.month, limit.day);
    return valueDay.isBefore(limitDay);
  }

  Future<bool> _canIssueSavedInvoiceByDate(Invoice invoice) async {
    final selectedDate = _invoiceChronologyDate(invoice);
    if (selectedDate == null) return true;
    final issued = await _invoicesApi.listByGroup(group.id, status: 'issued');
    DateTime? latestIssuedDate;
    for (final item in issued) {
      final date = _invoiceChronologyDate(item);
      if (date == null) continue;
      if (latestIssuedDate == null || date.isAfter(latestIssuedDate)) {
        latestIssuedDate = date;
      }
    }
    if (latestIssuedDate == null) return true;
    return !_isBeforeCalendarDay(selectedDate, latestIssuedDate);
  }

  Future<void> issue(BuildContext context) async {
    final l = AppLocalizations.of(context)!;
    Invoice? savedInvoice;

    if (!hasBillableEntries || total <= 0 || _clientId == null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(l.invoiceLinesRequired)));
      return;
    }

    try {
      final inv = await saveDraft(context);
      savedInvoice = inv;
      final count = _useBlocks
          ? _draftLinesPayloadFromBlocks(_sanitizeBlocks(blocks)).length
          : (inv.lines.isNotEmpty
              ? inv.lines.length
              : _billableLineDrafts().length);
      if (count == 0) {
        if (!context.mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(l.invoiceLinesRequired)),
        );
        return;
      }
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.invoiceDraftSaveFailedSnack,
            ),
          ),
        ),
      );
      return;
    }

    try {
      if (!await _canIssueSavedInvoiceByDate(savedInvoice)) {
        if (!context.mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text(_invoiceChronologyErrorMessage)),
        );
        return;
      }
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.invoiceIssueFailedSnack,
            ),
          ),
        ),
      );
      return;
    }

    if (!context.mounted) return;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.invoiceIssueConfirmTitle),
        content: Text(l.invoiceIssueConfirmMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.invoiceIssueCta),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    _issuing = true;
    notifyListeners();
    try {
      final issued = await _invoicesApi.issue(_savedInvoice!.id);
      _savedInvoice = issued;
      // The draft PDF cannot contain the new public-status QR. Replace it
      // immediately so the editor never keeps showing a stale preview.
      _previewPdfBytes = null;
      _previewedPdf = false;
      notifyListeners();

      if (context.mounted) await _refreshPreviewAfterIssuedUpdate(context);
      notifyListeners();

      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(l.invoiceIssueSuccessSnack(issued.invoiceNumber)),
        ),
      );
    } catch (e) {
      if (!context.mounted) return;
      final msg = _safeErrorMessage(
        context,
        e,
        fallback: l.invoiceIssueFailedSnack,
      );
      if (msg
          .toLowerCase()
          .contains('cannot issue invoice without line items')) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(msg)));
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            msg,
          ),
        ),
      );
    } finally {
      _issuing = false;
      notifyListeners();
    }
  }

  void _validateBlocks(AppLocalizations l) {
    if (blocks.isEmpty) {
      throw Exception(l.invoiceLinesRequired);
    }
    for (final block in blocks) {
      if (_isPlaceholderBlock(block)) {
        continue;
      }
      final type = block.type;
      if (type == InvoiceBlockType.item) {
        final qty = block.qty;
        final price = block.unitPrice;
        final tax = block.taxRate;
        if (qty != null && qty < 0) {
          throw Exception(l.invoiceValidationNonNegative);
        }
        if (price != null && price < 0) {
          throw Exception(l.invoiceValidationNonNegative);
        }
        if (tax != null && (tax < 0 || tax > 100)) {
          throw Exception(l.invoiceValidationTaxRate);
        }
        final hasConcept = block.description.text.trim().isNotEmpty ||
            block.conceptTitleCtrl.text.trim().isNotEmpty ||
            block.conceptItemsCtrl.text.trim().isNotEmpty;
        if (!hasConcept) {
          throw Exception(l.fieldIsRequired);
        }
      } else if (type == InvoiceBlockType.date ||
          type == InvoiceBlockType.section ||
          type == InvoiceBlockType.subsection) {
        if (block.title.text.trim().isEmpty) {
          throw Exception(l.fieldIsRequired);
        }
        if (type == InvoiceBlockType.section && block.isBillable) {
          final qty = block.qty;
          final price = block.unitPrice;
          final tax = block.taxRate;
          if (qty != null && qty < 0) {
            throw Exception(l.invoiceValidationNonNegative);
          }
          if (price != null && price < 0) {
            throw Exception(l.invoiceValidationNonNegative);
          }
          if (tax != null && (tax < 0 || tax > 100)) {
            throw Exception(l.invoiceValidationTaxRate);
          }
        }
      } else if (type == InvoiceBlockType.note) {
        if (block.text.text.trim().isEmpty) {
          throw Exception(l.fieldIsRequired);
        }
      } else if (type == InvoiceBlockType.checklist) {
        if (block.checklistItems.isEmpty) {
          throw Exception(l.fieldIsRequired);
        }
        for (final item in block.checklistItems) {
          if (item.text.text.trim().isEmpty) {
            throw Exception(l.fieldIsRequired);
          }
        }
        if (block.isBillable) {
          final price = block.unitPrice;
          if (price != null && price < 0) {
            throw Exception(l.invoiceValidationNonNegative);
          }
        }
      }
    }
  }

  Future<void> deleteDraft(BuildContext context) async {
    final l = AppLocalizations.of(context)!;
    final draft = _savedInvoice;
    if (draft == null) return;

    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.invoiceDraftRemoveTitle),
        content: Text(l.invoiceDraftRemoveMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.remove),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    _deletingDraft = true;
    notifyListeners();
    try {
      await _invoicesApi.delete(draft.id);
      _savedInvoice = null;
      _previewedPdf = false;
      _previewPdfBytes = null;
      await _refreshClientStats();
      notifyListeners();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceDraftRemovedSnack)),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.invoiceDraftRemoveFailedSnack,
            ),
          ),
        ),
      );
    } finally {
      _deletingDraft = false;
      notifyListeners();
    }
  }

  Future<void> previewDraft(BuildContext context, Invoice draft) async {
    final l = AppLocalizations.of(context)!;
    final pdfPrefix = l.localeName.startsWith('es') ? 'factura' : 'invoice';
    try {
      final r = await _invoicesApi.previewPdf(draft.id);
      final Uint8List bytes = InvoiceEditorPdf.validatePdf(r);
      await pdf_launcher.launchPdfPreview(
        bytes,
        fileName: '$pdfPrefix-draft-${draft.id}.pdf',
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.invoicePdfPreviewFailedSnack,
            ),
          ),
        ),
      );
    }
  }

  Future<void> deleteDraftById(BuildContext context, Invoice draft) async {
    final l = AppLocalizations.of(context)!;
    final confirmed = await showHexoraDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(l.invoiceDraftRemoveTitle),
        content: Text(l.invoiceDraftRemoveMessage),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: Text(MaterialLocalizations.of(context).cancelButtonLabel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: Text(l.remove),
          ),
        ],
      ),
    );
    if (confirmed != true) return;

    _deletingDraft = true;
    notifyListeners();
    try {
      await _invoicesApi.delete(draft.id);
      _pendingDrafts = _pendingDrafts.where((d) => d.id != draft.id).toList();
      _pendingDraftsCount = _pendingDrafts.length;
      notifyListeners();
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l.invoiceDraftRemovedSnack)),
      );
    } catch (e) {
      if (!context.mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _safeErrorMessage(
              context,
              e,
              fallback: l.invoiceDraftRemoveFailedSnack,
            ),
          ),
        ),
      );
    } finally {
      _deletingDraft = false;
      notifyListeners();
    }
  }
}
