part of '../presupuestos_view.dart';

// ignore_for_file: invalid_use_of_protected_member

extension _GroupInvoicesBudgetsViewStepContentSection
    on _GroupInvoicesBudgetsViewState {
  Widget _buildIssuedEditReasonPanel(
    ColorScheme cs, {
    required bool reviewMode,
  }) {
    final hasReason = _issuedEditReasonCtrl.text.trim().isNotEmpty;
    final title = _isSpanishLocale ? 'Motivo del cambio' : 'Change reason';
    final subtitle = reviewMode
        ? (_isSpanishLocale
            ? 'Revisa o actualiza el motivo antes de guardar la nueva version.'
            : 'Review or update the reason before saving the new version.')
        : (_isSpanishLocale
            ? 'Indica por que se modifica este presupuesto emitido para poder continuar.'
            : 'Add why this issued presupuesto is changing before continuing.');

    return AnimatedContainer(
      duration: const Duration(milliseconds: 180),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        gradient: LinearGradient(
          colors: [
            cs.primaryContainer.withValues(alpha: 0.18),
            cs.surfaceContainerHighest.withValues(alpha: 0.10),
          ],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: hasReason
              ? cs.primary.withValues(alpha: 0.32)
              : cs.secondary.withValues(alpha: 0.48),
          width: hasReason ? 1 : 1.4,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 34,
                height: 34,
                decoration: BoxDecoration(
                  color: cs.primary.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(
                  Icons.edit_note_rounded,
                  size: 19,
                  color: cs.primary,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w800,
                        color: cs.onSurface,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 11,
                        height: 1.35,
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 5),
                decoration: BoxDecoration(
                  color: hasReason
                      ? cs.primary.withValues(alpha: 0.14)
                      : cs.secondary.withValues(alpha: 0.16),
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  hasReason
                      ? (_isSpanishLocale ? 'Listo' : 'Ready')
                      : (_isSpanishLocale ? 'Obligatorio' : 'Required'),
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    color: hasReason ? cs.primary : cs.secondary,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _issuedEditReasonCtrl,
            minLines: reviewMode ? 2 : 3,
            maxLines: 5,
            onChanged: (_) => setState(() {
              _markDraftDirty();
              _error = null;
            }),
            decoration: InputDecoration(
              hintText: _isSpanishLocale
                  ? 'Ej. Se aplica descuento por acuerdo con el cliente...'
                  : 'E.g. Discount applied after client agreement...',
              prefixIcon: Icon(
                Icons.short_text_rounded,
                color: cs.onSurfaceVariant.withValues(alpha: 0.7),
              ),
              alignLabelWithHint: true,
              filled: true,
              fillColor: cs.surfaceContainer,
              isDense: true,
              contentPadding:
                  const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(11),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(11),
                borderSide: BorderSide(
                  color: cs.outlineVariant.withValues(alpha: 0.45),
                ),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(11),
                borderSide: BorderSide(color: cs.primary, width: 1.6),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStepContent(ColorScheme cs, AppLocalizations l) {
    if (_visibleStep == 0) {
      final selectedClient = _selectedClientId == null
          ? null
          : widget.clients.cast<GroupClient?>().firstWhere(
                (client) => client?.id == _selectedClientId,
                orElse: () => null,
              );
      return Padding(
        padding: const EdgeInsets.fromLTRB(12, 6, 12, 0),
        child: DocumentClientStep(
          clients: widget.clients,
          modeSelectorTrailing: _buildConversionTargetSelector(cs),
          selectedClientId: _selectedClientId,
          onClientChanged: (value) {
            setState(() {
              _selectedClientId = value;
              _markDraftDirty();
              _error = null;
            });
            _loadClientBudgetStats(value);
          },
          mode: _clientSource == _ClientSource.manual
              ? DocumentClientMode.manual
              : DocumentClientMode.existing,
          onModeChanged: (mode) {
            setState(() {
              _clientSource = mode == DocumentClientMode.manual
                  ? _ClientSource.manual
                  : _ClientSource.existing;
              _markDraftDirty();
              _error = null;
            });
          },
          selectedDetails: selectedClient == null
              ? null
              : Padding(
                  padding: const EdgeInsets.fromLTRB(4, 0, 0, 0),
                  child: _BudgetClientStatsBox(
                    issuedCount: _clientBudgetIssuedCount,
                    draftCount: _clientBudgetDraftCount,
                    loading: _loadingClientBudgetStats,
                    pastBudgets: _clientPastBudgets,
                    onPreview: _previewHistoricalBudget,
                  ),
                ),
          searchDrivenDetails: selectedClient == null
              ? null
              : _buildBudgetClientDetails(cs, selectedClient),
          manual: DocumentManualClientConfig(
            nameController: _clientNameCtrl,
            addressController: _clientAddressCtrl,
            cityController: _clientCityCtrl,
            postalCodeController: _clientPostalCodeCtrl,
            nameLabel: l.budgetClientNameLabel,
            addressLabel: _isSpanishLocale ? 'Dirección' : 'Address',
            cityLabel: _isSpanishLocale ? 'Ciudad' : 'City',
            postalCodeLabel: _isSpanishLocale ? 'CP' : 'Postal code',
            helperText: _isSpanishLocale
                ? 'La dirección, ciudad y CP son opcionales y solo se usan en este presupuesto.'
                : 'Address, city, and postal code are optional and only used for this proposal.',
            onChanged: () => setState(() {
              _markDraftDirty();
              _error = null;
            }),
          ),
          enabled: _isDraftEditable,
          existingLabel: _isSpanishLocale ? 'Existente' : 'Existing',
          manualLabel: _isSpanishLocale ? 'Manual' : 'Manual',
          selectClientLabel:
              _isSpanishLocale ? 'Selecciona cliente' : 'Select client',
          emptySelectionLabel: _isSpanishLocale
              ? 'Selecciona un cliente para continuar'
              : 'Select a client to continue',
          twoColumnBreakpoint: 900,
          desktopListWidth: null,
          showSelectionHeading: false,
          modeSelectorAlignment: AlignmentDirectional.centerStart,
          adaptivePreview: false,
          compactSelectionMaxWidth: 620,
          showClientCount: false,
          flat: true,
          searchDriven: true,
        ),
      );
    }

    if (_visibleStep == 1) return _buildBudgetDetails(cs, l);

    if (_visibleStep == 2) {
      final total = _budgetTotalAfterDiscount;
      final editorHeight = (MediaQuery.sizeOf(context).height - 150)
          .clamp(640.0, 920.0)
          .toDouble();
      return IgnorePointer(
        ignoring: !(_isDraftEditable || _isIssuedEditable),
        child: Opacity(
          opacity: (_isDraftEditable || _isIssuedEditable) ? 1 : 0.7,
          child: SizedBox(
            height: editorHeight,
            child: Column(children: [
              Align(
                alignment: Alignment.centerLeft,
                child: OutlinedButton.icon(
                  onPressed: _issuing ? null : _openPresupuestoAiChat,
                  icon: const Icon(Icons.auto_awesome_outlined),
                  label: Text(_isIssuedEditable
                      ? (_isSpanishLocale ? 'Editar con IA' : 'Edit with AI')
                      : (_isSpanishLocale ? 'Crear con IA' : 'Create with AI')),
                ),
              ),
              const SizedBox(height: 8),
              Expanded(child: InvoiceContentSection(
              useBlocks: _useBlocks,
              onModeChanged: (value) => setState(() {
                _useBlocks = value;
                _markDraftDirty();
                _error = null;
              }),
              blocks: _budgetBlocks,
              lines: _budgetLines,
              onChanged: () => setState(() {
                _markDraftDirty();
                _error = null;
              }),
              total: total,
              discountConfig: InvoiceContentDiscountConfig(
                readOnly: !_isDraftEditable,
                usePercent: _useBudgetDiscountPercent,
                amountCtrl: _budgetDiscountAmountCtrl,
                percentCtrl: _budgetDiscountPercentCtrl,
                effectiveDiscountAmount: _budgetEffectiveDiscountAmount,
                total: _budgetTotalAfterDiscount,
                onModePercentChanged: _setBudgetDiscountModePercent,
                onAmountChanged: _setBudgetDiscountAmountText,
                onPercentChanged: _setBudgetDiscountPercentText,
              ),
              jsonImportLoading: _jsonImportLoading,
              jsonPromptLoading: _jsonPromptLoading,
              jsonImportFileName: _jsonImportFileName,
              jsonImportErrorText: _jsonImportError,
              onPickJsonImportFile: _pickBudgetJsonFile,
              onClearJsonImportFile: _clearBudgetJsonFile,
              onClearJsonImportError: () =>
                  setState(() => _jsonImportError = null),
              onImportJsonFromText: (rawText,
                      {required bool overwrite,
                      required double defaultTaxRate}) =>
                  _importBudgetJsonFromText(
                rawText,
                overwrite: overwrite,
                defaultTaxRate: defaultTaxRate,
              ),
              onImportJsonFromFile: (
                      {required bool overwrite,
                      required double defaultTaxRate}) =>
                  _importBudgetJsonFromFile(
                overwrite: overwrite,
                defaultTaxRate: defaultTaxRate,
              ),
              onCopyJsonPrompt: _copyBudgetPromptTemplate,
              photoExtractionPanel: _buildBudgetOpenAiExtractPanel(context),
              onSaveDraft: _saveDraftOnly,
              saveDraftLabel: _isIssuedEditable
                  ? (_isSpanishLocale
                      ? 'Guardar nueva version'
                      : 'Save new version')
                  : (_isSpanishLocale ? 'Guardar borrador' : 'Save draft'),
              savingDraft: _issuing,
              onApplyExtractedLines: _extractedBlocks.isEmpty
                  ? null
                  : () => _importExtractedBudgetBlocks(
                        overwrite: false,
                        defaultTaxRate: 21,
                      ),
              onClearExtractedLines: _clearBudgetExtractedBlocks,
              showSaveDraftButton: true,
              )),
            ]),
          ),
        ),
      );
    }

    if (_visibleStep == 99) {
      final selectedClient = widget.clients
          .where((c) => c.id == _selectedClientId)
          .cast<GroupClient?>()
          .firstWhere((_) => true, orElse: () => null);
      final resolvedClient = selectedClient?.name.trim().isNotEmpty == true
          ? selectedClient!.name
          : _clientNameCtrl.text.trim();
      final clientDisplay = resolvedClient.isEmpty ? '-' : resolvedClient;
      final numberDisplay =
          _issuedPresupuestoNumber ?? l.budgetNumberPendingIssue;
      final draftDisplay = _draftId ?? '-';
      final linesDisplay = _billableItemsCount.toString();

      // Summary rows data
      final summaryRows = [
        (Icons.person_outline_rounded, 'Cliente', clientDisplay),
        (Icons.tag_rounded, 'Número', numberDisplay),
        (Icons.article_outlined, 'ID borrador', draftDisplay),
        (Icons.format_list_numbered_rounded, 'Líneas', linesDisplay),
      ];

      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // ── Info banner ──────────────────────────────────────────────────
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
            decoration: BoxDecoration(
              color: cs.primary.withValues(alpha: 0.06),
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: cs.primary.withValues(alpha: 0.2)),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.info_outline_rounded, size: 15, color: cs.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    l.budgetInfoBanner,
                    style: TextStyle(
                      fontSize: 12,
                      color: cs.onSurface.withValues(alpha: 0.8),
                      height: 1.45,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // ── Summary card ─────────────────────────────────────────────────
          Container(
            decoration: BoxDecoration(
              color: cs.surfaceContainerHighest.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(12),
              border:
                  Border.all(color: cs.outlineVariant.withValues(alpha: 0.2)),
            ),
            child: Column(
              children: [
                // Card header
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest.withValues(alpha: 0.2),
                    borderRadius:
                        const BorderRadius.vertical(top: Radius.circular(11)),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 28,
                        height: 28,
                        decoration: BoxDecoration(
                          color: cs.secondary.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Icon(Icons.receipt_long_outlined,
                            size: 14, color: cs.secondary),
                      ),
                      const SizedBox(width: 10),
                      Text(
                        'Resumen del presupuesto',
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: cs.onSurface,
                        ),
                      ),
                    ],
                  ),
                ),
                Divider(
                    height: 1, color: cs.outlineVariant.withValues(alpha: 0.2)),
                // Rows
                ...summaryRows.asMap().entries.map((entry) {
                  final i = entry.key;
                  final row = entry.value;
                  return Column(
                    children: [
                      Padding(
                        padding: const EdgeInsets.symmetric(
                            horizontal: 14, vertical: 11),
                        child: Row(
                          children: [
                            Icon(row.$1,
                                size: 14,
                                color:
                                    cs.onSurfaceVariant.withValues(alpha: 0.6)),
                            const SizedBox(width: 8),
                            Text(
                              row.$2,
                              style: TextStyle(
                                fontSize: 12,
                                color: cs.onSurfaceVariant,
                              ),
                            ),
                            const Spacer(),
                            Text(
                              row.$3,
                              style: TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w700,
                                color: cs.onSurface,
                              ),
                            ),
                          ],
                        ),
                      ),
                      if (i < summaryRows.length - 1)
                        Divider(
                            height: 1,
                            indent: 14,
                            endIndent: 14,
                            color: cs.outlineVariant.withValues(alpha: 0.12)),
                    ],
                  );
                }),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // ── Confirmation toggle ──────────────────────────────────────────
          if (_isIssuedEditable) ...[
            _buildIssuedEditReasonPanel(cs, reviewMode: true),
            const SizedBox(height: 16),
          ],

          GestureDetector(
            onTap: () => setState(() {
              _confirmPreview = !_confirmPreview;
              _error = null;
            }),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 180),
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
              decoration: BoxDecoration(
                color: _confirmPreview
                    ? cs.secondary.withValues(alpha: 0.08)
                    : cs.surfaceContainerHighest.withValues(alpha: 0.1),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: _confirmPreview
                      ? cs.secondary.withValues(alpha: 0.45)
                      : cs.outlineVariant.withValues(alpha: 0.3),
                  width: _confirmPreview ? 1.5 : 1,
                ),
              ),
              child: Row(
                children: [
                  AnimatedContainer(
                    duration: const Duration(milliseconds: 150),
                    width: 22,
                    height: 22,
                    decoration: BoxDecoration(
                      color:
                          _confirmPreview ? cs.secondary : Colors.transparent,
                      borderRadius: BorderRadius.circular(6),
                      border: Border.all(
                        color: _confirmPreview
                            ? cs.secondary
                            : cs.outlineVariant.withValues(alpha: 0.5),
                        width: 1.5,
                      ),
                    ),
                    child: _confirmPreview
                        ? Icon(Icons.check_rounded,
                            size: 14, color: cs.onSecondary)
                        : null,
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(
                      l.budgetPreviewAcceptLabel,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight:
                            _confirmPreview ? FontWeight.w600 : FontWeight.w400,
                        color: _confirmPreview ? cs.secondary : cs.onSurface,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      );
    }

    final previewId = (_draftId ?? '').trim();
    final previewLabel = (_issuedPresupuestoNumber ?? '').trim().isNotEmpty
        ? _issuedPresupuestoNumber!.trim()
        : (previewId.isEmpty ? '-' : previewId);
    return _buildPreviewStepV2(cs, l, previewId, previewLabel);
    // ignore: dead_code
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        // ── Left: title + actions ─────────────────────────────────────────
        Expanded(
          flex: 4,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l.budgetPreviewAutoTitle(previewLabel),
                style:
                    const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
              ),
              const SizedBox(height: 14),
              if (_previewError != null && _previewError!.isNotEmpty) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: cs.error.withValues(alpha: 0.45)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        _previewError!,
                        style: TextStyle(color: cs.error),
                      ),
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: () => _loadPreviewPdf(force: true),
                        icon: const Icon(Icons.refresh),
                        label: Text(l.tryAgain),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 12),
              ],
              if (_previewPdfBytes == null && !_loadingPreview)
                OutlinedButton.icon(
                  onPressed:
                      _issuing ? null : () => _createDraftAndPreparePreview(),
                  icon: const Icon(Icons.visibility_outlined),
                  label: Text(l.budgetPreviewOpenCta),
                ),
              if (_previewPdfBytes != null) ...[
                OutlinedButton.icon(
                  onPressed: () async {
                    final fileName = previewId.isEmpty
                        ? 'presupuesto-preview.pdf'
                        : 'presupuesto-$previewId-preview.pdf';
                    await pdf_launcher.launchPdfPreview(
                      Uint8List.fromList(_previewPdfBytes!),
                      fileName: fileName,
                    );
                  },
                  icon: const Icon(Icons.open_in_new_outlined),
                  label: Text(l.budgetPreviewOpenCta),
                ),
              ],
            ],
          ),
        ),
        const SizedBox(width: 16),
        // ── Right: PDF preview ────────────────────────────────────────────
        Expanded(
          flex: 6,
          child: _loadingPreview
              ? const SizedBox(
                  height: 520,
                  child: Center(
                    child: SizedBox(
                      width: 24,
                      height: 24,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  ),
                )
              : _previewPdfBytes != null
                  ? PdfInlinePreview(
                      bytes: Uint8List.fromList(_previewPdfBytes!),
                      height: 520,
                    )
                  : _budgetPreviewWidget(l),
        ),
      ],
    );
  }

  Widget _buildPreviewStepV2(
    ColorScheme cs,
    AppLocalizations l,
    String previewId,
    String previewLabel,
  ) {
    final rows = _previewRows();
    final total = _previewTotal();
    final money = NumberFormat.currency(locale: l.localeName, symbol: '€');
    final selectedClient = widget.clients.cast<GroupClient?>().firstWhere(
          (client) => client?.id == _selectedClientId,
          orElse: () => null,
        );
    final clientName = selectedClient?.name.trim().isNotEmpty == true
        ? selectedClient!.name.trim()
        : _clientNameCtrl.text.trim();

    Future<void> openPreview() async {
      if (_previewPdfBytes == null) {
        await _createDraftAndPreparePreview();
        return;
      }
      final fileName = previewId.isEmpty
          ? 'presupuesto-preview.pdf'
          : 'presupuesto-$previewId-preview.pdf';
      await pdf_launcher.launchPdfPreview(
        Uint8List.fromList(_previewPdfBytes!),
        fileName: fileName,
      );
    }

    Widget metricCard({
      required IconData icon,
      required String label,
      required String value,
      Color? accent,
      bool compact = false,
    }) {
      final color = accent ?? cs.primary;
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 6),
        decoration: BoxDecoration(
          color: cs.surfaceContainerHighest.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.24)),
        ),
        child: Row(
          children: [
            Icon(icon, size: 15, color: color),
            const SizedBox(width: 6),
            if (compact)
              Text(
                value,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  fontSize: 12,
                  color: cs.onSurface,
                  fontWeight: FontWeight.w900,
                ),
              )
            else
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 11,
                      color: cs.onSurfaceVariant,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 1),
                  Text(
                    value,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 13,
                      color: cs.onSurface,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ],
              ),
          ],
        ),
      );
    }

    return LayoutBuilder(
        builder: (context, viewport) => Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
                  child: Row(
                    children: [
                      Tooltip(
                        message: previewId.isEmpty ? previewLabel : previewId,
                        child: Icon(
                          Icons.picture_as_pdf_outlined,
                          color: cs.primary,
                          size: 20,
                        ),
                      ),
                      const SizedBox(width: 9),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _isSpanishLocale
                                  ? 'Revisión final'
                                  : 'Final review',
                              style: Theme.of(context)
                                  .textTheme
                                  .titleSmall
                                  ?.copyWith(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w900,
                                    color: cs.onSurface,
                                  ),
                            ),
                            Text(
                              clientName.isEmpty
                                  ? previewLabel
                                  : '$clientName · $previewLabel',
                              style: TextStyle(
                                fontSize: 10.5,
                                color: cs.onSurfaceVariant,
                              ),
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                      metricCard(
                        icon: Icons.format_list_bulleted_rounded,
                        label: _isSpanishLocale ? 'Líneas' : 'Lines',
                        value: '${rows.length}',
                        compact: viewport.maxWidth < 760,
                      ),
                      const SizedBox(width: 6),
                      metricCard(
                        icon: Icons.payments_outlined,
                        label: 'Total',
                        value: money.format(total),
                        accent: cs.secondary,
                        compact: viewport.maxWidth < 760,
                      ),
                      const SizedBox(width: 4),
                      HexoraButton.iconOnly(
                        onPressed:
                            _loadingPreview || _issuing ? null : openPreview,
                        icon: _previewPdfBytes == null
                            ? Icons.refresh_rounded
                            : Icons.open_in_new_rounded,
                        tooltip: l.budgetPreviewOpenCta,
                        size: HexoraButtonSize.compact,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 4),
                Expanded(child: LayoutBuilder(builder: (context, constraints) {
                  final narrow = constraints.maxWidth < 900;
                  return Flex(
                    direction: narrow ? Axis.vertical : Axis.horizontal,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Flexible(
                        fit: narrow ? FlexFit.loose : FlexFit.tight,
                        flex: narrow ? 0 : 3,
                        child: SingleChildScrollView(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Container(
                                padding: const EdgeInsets.all(8),
                                decoration: BoxDecoration(
                                  color: cs.surfaceContainerHighest
                                      .withValues(alpha: 0.14),
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(
                                    color: cs.outlineVariant
                                        .withValues(alpha: 0.25),
                                  ),
                                ),
                                child: Theme(
                                  data: Theme.of(context).copyWith(
                                    dividerColor: Colors.transparent,
                                  ),
                                  child: ExpansionTile(
                                    expansionAnimationStyle:
                                        HexoraMotion.expansionStyle(context),
                                    initiallyExpanded: !narrow,
                                    maintainState: true,
                                    tilePadding: EdgeInsets.zero,
                                    childrenPadding: const EdgeInsets.only(
                                      top: 2,
                                      bottom: 2,
                                    ),
                                    visualDensity: VisualDensity.compact,
                                    leading: Icon(
                                      Icons.receipt_long_outlined,
                                      size: 18,
                                      color: cs.primary,
                                    ),
                                    title: Text(
                                      _isSpanishLocale
                                          ? 'Resumen del contenido'
                                          : 'Content summary',
                                      style: TextStyle(
                                        fontSize: 13,
                                        fontWeight: FontWeight.w900,
                                        color: cs.onSurface,
                                      ),
                                    ),
                                    children: [
                                      if (rows.isEmpty)
                                        Align(
                                          alignment: Alignment.centerLeft,
                                          child: Text(
                                            _isSpanishLocale
                                                ? 'Sin líneas para previsualizar.'
                                                : 'No lines to preview.',
                                            style: TextStyle(
                                                color: cs.onSurfaceVariant),
                                          ),
                                        )
                                      else
                                        ...rows.take(6).map((row) {
                                          final label =
                                              row['label']?.toString() ?? '-';
                                          final qty = row['qty'];
                                          final unitPrice = row['unitPrice'];
                                          final discountRate =
                                              (row['discountRate'] as num?) ??
                                                  0;
                                          final lineTotal = row['total'];
                                          return Padding(
                                            padding: const EdgeInsets.only(
                                                bottom: 5),
                                            child: Row(
                                              children: [
                                                Expanded(
                                                  child: Column(
                                                    crossAxisAlignment:
                                                        CrossAxisAlignment
                                                            .start,
                                                    children: [
                                                      Text(
                                                        label,
                                                        maxLines: 1,
                                                        overflow: TextOverflow
                                                            .ellipsis,
                                                        style: TextStyle(
                                                          fontWeight:
                                                              FontWeight.w800,
                                                          color: cs.onSurface,
                                                        ),
                                                      ),
                                                      const SizedBox(height: 2),
                                                      Text(
                                                        '$qty x ${money.format(unitPrice)}'
                                                        '${discountRate > 0 ? ' · Dto. $discountRate%' : ''}',
                                                        style: TextStyle(
                                                          fontSize: 11,
                                                          color: cs
                                                              .onSurfaceVariant,
                                                        ),
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                                const SizedBox(width: 12),
                                                Text(
                                                  money.format(lineTotal),
                                                  style: TextStyle(
                                                    fontWeight: FontWeight.w900,
                                                    color: cs.onSurface,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          );
                                        }),
                                      if (rows.length > 6)
                                        Align(
                                          alignment: Alignment.centerLeft,
                                          child: Text(
                                            '+${rows.length - 6}',
                                            style: TextStyle(
                                                color: cs.onSurfaceVariant),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                              const SizedBox(height: 6),
                              if (_previewError != null &&
                                  _previewError!.isNotEmpty)
                                Container(
                                  padding: const EdgeInsets.all(12),
                                  decoration: BoxDecoration(
                                    color: cs.errorContainer
                                        .withValues(alpha: 0.18),
                                    borderRadius: BorderRadius.circular(14),
                                    border: Border.all(
                                        color:
                                            cs.error.withValues(alpha: 0.32)),
                                  ),
                                  child: Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Icon(Icons.error_outline_rounded,
                                          size: 18, color: cs.error),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Text(
                                          _previewError!,
                                          style: TextStyle(color: cs.error),
                                        ),
                                      ),
                                      TextButton.icon(
                                        onPressed: () =>
                                            _loadPreviewPdf(force: true),
                                        icon:
                                            const Icon(Icons.refresh, size: 16),
                                        label: Text(l.tryAgain),
                                      ),
                                    ],
                                  ),
                                ),
                            ],
                          ),
                        ),
                      ),
                      SizedBox(width: narrow ? 0 : 8, height: narrow ? 8 : 0),
                      Flexible(
                        fit: FlexFit.tight,
                        flex: narrow ? 1 : 7,
                        child: Container(
                          padding: const EdgeInsets.all(6),
                          decoration: BoxDecoration(
                            color: cs.surfaceContainerHighest
                                .withValues(alpha: 0.10),
                            borderRadius: BorderRadius.circular(18),
                            border: Border.all(
                              color: cs.outlineVariant.withValues(alpha: 0.28),
                            ),
                          ),
                          child: LayoutBuilder(
                            builder: (context, pdfConstraints) =>
                                _loadingPreview
                                    ? const Center(
                                        child: SizedBox(
                                          width: 24,
                                          height: 24,
                                          child: CircularProgressIndicator(
                                              strokeWidth: 2),
                                        ),
                                      )
                                    : _previewPdfBytes != null
                                        ? PdfInlinePreview(
                                            bytes: Uint8List.fromList(
                                                _previewPdfBytes!),
                                            height: pdfConstraints.maxHeight,
                                          )
                                        : _budgetPreviewWidget(l),
                          ),
                        ),
                      ),
                    ],
                  );
                })),
              ],
            ));
  }

  Widget _buildBudgetClientDetails(
    ColorScheme cs,
    GroupClient selectedClient,
  ) {
    final t = AppTypography.of(context);
    final billing = selectedClient.billing;
    final billingName = (billing?.legalName ?? '').trim();
    final taxId = (billing?.taxId ?? '').trim();
    final billingEmail = (billing?.email ?? '').trim();
    final email = billingEmail.isNotEmpty
        ? billingEmail
        : (selectedClient.email ?? '').trim();
    final address = <String>[
      (billing?.addressStreet ?? '').trim(),
      (billing?.addressPostalCode ?? '').trim(),
      (billing?.addressCity ?? '').trim(),
      (billing?.addressProvince ?? '').trim(),
    ].where((value) => value.isNotEmpty).join(', ');
    final classification = <String>[
      (selectedClient.entityType ?? '').trim(),
      (selectedClient.propertyKind ?? '').trim(),
    ].where((value) => value.isNotEmpty).join(' · ');

    Widget metadataLine(IconData icon, String value) => Padding(
          padding: const EdgeInsets.only(top: 5),
          child: Row(
            children: [
              Icon(icon, size: 14, color: cs.onSurfaceVariant),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: t.bodySmall.copyWith(color: cs.onSurfaceVariant),
                ),
              ),
            ],
          ),
        );

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Container(
                width: 36,
                height: 36,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: cs.primary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  selectedClient.name.trim().isEmpty
                      ? '?'
                      : selectedClient.name.trim()[0].toUpperCase(),
                  style: t.bodyMedium.copyWith(
                    color: cs.primary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      selectedClient.name,
                      style: t.bodyMedium.copyWith(
                        fontWeight: FontWeight.w900,
                        color: cs.onSurface,
                      ),
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    if (email.isNotEmpty)
                      Text(
                        email,
                        style: t.bodySmall.copyWith(
                          color: cs.onSurfaceVariant,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                  ],
                ),
              ),
            ],
          ),
          if (billingName.isNotEmpty &&
              billingName.toLowerCase() !=
                  selectedClient.name.trim().toLowerCase())
            metadataLine(Icons.business_outlined, billingName),
          if (taxId.isNotEmpty) metadataLine(Icons.badge_outlined, taxId),
          if (classification.isNotEmpty)
            metadataLine(Icons.category_outlined, classification),
          if (address.isNotEmpty)
            metadataLine(Icons.location_on_outlined, address),
        ],
      ),
    );
  }
}

// ─── Date picker chip ─────────────────────────────────────────────────────────

class _DatePickerChip extends StatefulWidget {
  const _DatePickerChip({
    required this.date,
    required this.locale,
    required this.enabled,
    required this.labelEs,
    required this.labelEn,
    required this.onPicked,
    required this.cs,
  });

  final DateTime? date;
  final String locale;
  final bool enabled;
  final String labelEs;
  final String labelEn;
  final ValueChanged<DateTime> onPicked;
  final ColorScheme cs;

  @override
  State<_DatePickerChip> createState() => _DatePickerChipState();
}

class _DatePickerChipState extends State<_DatePickerChip> {
  bool _hovered = false;

  bool get _isEs => Localizations.localeOf(context)
      .languageCode
      .toLowerCase()
      .startsWith('es');

  Future<void> _pick() async {
    if (!widget.enabled) return;
    final picked = await showDatePicker(
      context: context,
      initialDate: widget.date ?? DateTime.now(),
      firstDate: DateTime(2000),
      lastDate: DateTime(2100),
    );
    if (picked == null || !mounted) return;
    widget.onPicked(picked);
  }

  @override
  Widget build(BuildContext context) {
    final cs = widget.cs;
    final hasDate = widget.date != null;
    final label = _isEs ? widget.labelEs : widget.labelEn;
    final dateText = hasDate
        ? DateFormat.yMMMd(widget.locale).format(widget.date!.toLocal())
        : null;

    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: GestureDetector(
        onTap: widget.enabled ? _pick : null,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 150),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          decoration: BoxDecoration(
            color: hasDate
                ? cs.secondary.withValues(alpha: _hovered ? 0.12 : 0.07)
                : (_hovered && widget.enabled
                    ? cs.surfaceContainerHighest.withValues(alpha: 0.25)
                    : Colors.transparent),
            borderRadius: BorderRadius.circular(9),
            border: Border.all(
              color: hasDate
                  ? cs.secondary.withValues(alpha: _hovered ? 0.6 : 0.4)
                  : cs.outlineVariant
                      .withValues(alpha: widget.enabled ? 0.35 : 0.2),
              width: hasDate ? 1.5 : 1,
            ),
          ),
          child: Row(
            children: [
              // Calendar icon box
              Container(
                width: 28,
                height: 28,
                decoration: BoxDecoration(
                  color: hasDate
                      ? cs.secondary.withValues(alpha: 0.12)
                      : cs.surfaceContainerHighest.withValues(alpha: 0.3),
                  borderRadius: BorderRadius.circular(7),
                ),
                child: Icon(
                  Icons.calendar_today_rounded,
                  size: 13,
                  color: hasDate
                      ? cs.secondary
                      : cs.onSurfaceVariant.withValues(alpha: 0.5),
                ),
              ),
              const SizedBox(width: 10),
              // Label + value
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      label,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w600,
                        color: hasDate
                            ? cs.secondary.withValues(alpha: 0.8)
                            : cs.onSurfaceVariant.withValues(alpha: 0.5),
                        letterSpacing: 0.2,
                      ),
                    ),
                    const SizedBox(height: 1),
                    Text(
                      dateText ?? (_isEs ? 'Seleccionar fecha' : 'Select date'),
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: hasDate ? FontWeight.w700 : FontWeight.w400,
                        color: hasDate
                            ? cs.secondary
                            : cs.onSurfaceVariant.withValues(alpha: 0.45),
                      ),
                    ),
                  ],
                ),
              ),
              // Edit indicator
              if (widget.enabled)
                Icon(
                  Icons.edit_calendar_outlined,
                  size: 14,
                  color: hasDate
                      ? cs.secondary.withValues(alpha: 0.6)
                      : cs.onSurfaceVariant.withValues(alpha: 0.3),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

// ─── Budget client panel helpers ──────────────────────────────────────────────

String _budgetMonthLabel(DateTime dt, String locale) {
  final formatter = DateFormat.yMMMM(locale);
  final raw = formatter.format(dt.toLocal());
  return raw[0].toUpperCase() + raw.substring(1);
}

class _BudgetClientStatsBox extends StatefulWidget {
  final int issuedCount;
  final int draftCount;
  final bool loading;
  final List<Map<String, dynamic>> pastBudgets;
  final Future<void> Function(Map<String, dynamic>)? onPreview;

  const _BudgetClientStatsBox({
    required this.issuedCount,
    required this.draftCount,
    required this.loading,
    required this.pastBudgets,
    this.onPreview,
  });

  @override
  State<_BudgetClientStatsBox> createState() => _BudgetClientStatsBoxState();
}

class _BudgetClientStatsBoxState extends State<_BudgetClientStatsBox>
    with SingleTickerProviderStateMixin {
  late final TabController _tab;
  Map<String, dynamic>? _previewingBudget;
  final Set<String> _collapsedBudgetMonths = <String>{};
  bool _historyNewestFirst = true;

  @override
  void initState() {
    super.initState();
    _tab = TabController(length: 2, vsync: this);
  }

  @override
  void didUpdateWidget(covariant _BudgetClientStatsBox oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (!identical(oldWidget.pastBudgets, widget.pastBudgets)) {
      _collapsedBudgetMonths.clear();
    }
  }

  @override
  void dispose() {
    _tab.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final isEs = l.localeName.toLowerCase().startsWith('es');

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(8, 6, 8, 0),
          child: TabBar(
            controller: _tab,
            dividerColor: Colors.transparent,
            splashFactory: NoSplash.splashFactory,
            overlayColor:
                WidgetStatePropertyAll(cs.primary.withValues(alpha: 0.06)),
            indicatorSize: TabBarIndicatorSize.tab,
            indicator: BoxDecoration(
              color: cs.primaryContainer,
              borderRadius: BorderRadius.circular(999),
            ),
            indicatorPadding: const EdgeInsets.symmetric(vertical: 3),
            labelColor: cs.onPrimaryContainer,
            unselectedLabelColor: cs.onSurfaceVariant,
            labelStyle:
                t.bodySmall.copyWith(fontWeight: FontWeight.w800, fontSize: 11),
            unselectedLabelStyle:
                t.bodySmall.copyWith(fontWeight: FontWeight.w700, fontSize: 11),
            tabs: [
              Tab(text: isEs ? 'Este mes' : 'This month'),
              Tab(text: isEs ? 'Historial' : 'History'),
            ],
          ),
        ),
        Divider(height: 1, color: cs.outlineVariant.withValues(alpha: 0.3)),
        Expanded(
          child: TabBarView(
            controller: _tab,
            children: [
              _buildThisMonthTab(isEs, t, cs),
              _buildHistoryTab(context, isEs, t, cs),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildThisMonthTab(bool isEs, AppTypography t, ColorScheme cs) {
    return Padding(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                isEs ? 'Presupuestos este mes' : 'Budgets this month',
                style: t.bodySmall.copyWith(
                  color: cs.onSurfaceVariant,
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(width: 7),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: BoxDecoration(
                  color: cs.tertiary.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(999),
                  border:
                      Border.all(color: cs.tertiary.withValues(alpha: 0.25)),
                ),
                child: Text(
                  isEs ? 'Mes recurrente' : 'Recurrent month',
                  style: t.bodySmall.copyWith(
                    fontSize: 9,
                    color: cs.tertiary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (widget.loading)
            const Center(
              child: SizedBox(
                  height: 18,
                  width: 18,
                  child: CircularProgressIndicator(strokeWidth: 2)),
            )
          else
            Row(
              children: [
                Expanded(
                  child: _BudgetStatCell(
                    label: isEs ? 'Emitidos' : 'Issued',
                    count: widget.issuedCount,
                    icon: Icons.check_circle_outline_rounded,
                    color: cs.primary,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: _BudgetStatCell(
                    label: isEs ? 'Borradores' : 'Drafts',
                    count: widget.draftCount,
                    icon: Icons.edit_note_rounded,
                    color: cs.onSurfaceVariant,
                  ),
                ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildHistoryTab(
      BuildContext context, bool isEs, AppTypography t, ColorScheme cs) {
    final locale = Localizations.localeOf(context).toString();

    if (widget.loading) {
      return const Center(
        child: SizedBox(
            height: 18,
            width: 18,
            child: CircularProgressIndicator(strokeWidth: 2)),
      );
    }

    if (widget.pastBudgets.isEmpty) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Text(
            isEs ? 'Sin presupuestos anteriores' : 'No previous budgets',
            style: t.bodySmall.copyWith(
              color: cs.onSurfaceVariant.withValues(alpha: 0.6),
            ),
            textAlign: TextAlign.center,
          ),
        ),
      );
    }

    DateTime? budgetDate(Map<String, dynamic> b) {
      final v = b['issueDate'] ?? b['registeredAt'] ?? b['createdAt'];
      if (v == null) return null;
      if (v is DateTime) return v;
      return DateTime.tryParse(v.toString());
    }

    final sortedBudgets = List<Map<String, dynamic>>.of(widget.pastBudgets)
      ..sort((a, b) {
        final da = budgetDate(a);
        final db = budgetDate(b);
        if (da == null && db == null) return 0;
        if (da == null) return 1;
        if (db == null) return -1;
        return _historyNewestFirst ? db.compareTo(da) : da.compareTo(db);
      });
    final groups = <_BudgetMonthGroup>[];
    for (final b in sortedBudgets) {
      final date = budgetDate(b);
      final key = date == null
          ? '__none__'
          : '${date.year}-${date.month.toString().padLeft(2, '0')}';
      if (groups.isEmpty || groups.last.key != key) {
        groups.add(_BudgetMonthGroup(
          key: key,
          label: date == null ? '—' : _budgetMonthLabel(date, locale),
        ));
      }
      groups.last.budgets.add(b);
    }
    final items = <Object>[];
    for (final group in groups) {
      items.add(group);
      if (!_collapsedBudgetMonths.contains(group.key)) {
        items.addAll(group.budgets);
      }
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(12, 6, 12, 4),
          child: Row(
            children: [
              Expanded(
                child: Text.rich(
                  TextSpan(
                    text:
                        isEs ? 'Historial de presupuestos ' : 'Budget history ',
                    children: [
                      TextSpan(
                        text: '(${widget.pastBudgets.length})',
                        style: TextStyle(
                          color: cs.onSurfaceVariant,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    ],
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: t.bodyMedium.copyWith(fontWeight: FontWeight.w900),
                ),
              ),
              OutlinedButton.icon(
                onPressed: () => setState(
                  () => _historyNewestFirst = !_historyNewestFirst,
                ),
                icon: const Icon(Icons.sort_rounded, size: 15),
                label: Text(
                  _historyNewestFirst
                      ? (isEs ? 'Más recientes' : 'Most recent')
                      : (isEs ? 'Más antiguos' : 'Oldest'),
                ),
                style: OutlinedButton.styleFrom(
                  visualDensity: VisualDensity.compact,
                  minimumSize: const Size(0, 34),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  textStyle: t.bodySmall.copyWith(fontWeight: FontWeight.w700),
                ),
              ),
            ],
          ),
        ),
        Expanded(
          child: ListView.builder(
            padding: const EdgeInsets.fromLTRB(12, 2, 12, 8),
            itemCount: items.length,
            itemBuilder: (_, i) {
              final item = items[i];
              if (item is _BudgetMonthGroup) {
                final count = item.budgets.length;
                final collapsible = count > 1;
                final collapsed = _collapsedBudgetMonths.contains(item.key);
                return InkWell(
                  onTap: collapsible
                      ? () => setState(() {
                            if (collapsed) {
                              _collapsedBudgetMonths.remove(item.key);
                            } else {
                              _collapsedBudgetMonths.add(item.key);
                            }
                          })
                      : null,
                  child: Container(
                    height: 30,
                    margin: EdgeInsets.only(top: i == 0 ? 0 : 8),
                    alignment: Alignment.centerLeft,
                    decoration: BoxDecoration(
                      border: Border(
                        bottom: BorderSide(
                          color: cs.outlineVariant.withValues(alpha: .45),
                        ),
                      ),
                    ),
                    child: Row(
                      children: [
                        Text(
                          item.label,
                          style: t.bodySmall.copyWith(
                            color: cs.onSurface,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(width: 6),
                        Text(
                          '· $count ${isEs ? (count == 1 ? 'presupuesto' : 'presupuestos') : (count == 1 ? 'budget' : 'budgets')}',
                          style: t.bodySmall.copyWith(
                            color: cs.onSurfaceVariant,
                            fontSize: 10,
                          ),
                        ),
                        const Spacer(),
                        if (collapsible)
                          Icon(
                            collapsed
                                ? Icons.keyboard_arrow_right_rounded
                                : Icons.keyboard_arrow_down_rounded,
                            size: 18,
                            color: cs.onSurfaceVariant,
                          ),
                      ],
                    ),
                  ),
                );
              }
              final b = item as Map<String, dynamic>;
              final id = (b['_id'] ?? b['id'] ?? '').toString();
              return _BudgetHistoryItem(
                budget: b,
                isPreviewing:
                    (_previewingBudget?['_id'] ?? _previewingBudget?['id']) ==
                        id,
                onPreview: widget.onPreview == null
                    ? null
                    : () async {
                        setState(() => _previewingBudget = b);
                        try {
                          await widget.onPreview!(b);
                        } finally {
                          if (mounted) setState(() => _previewingBudget = null);
                        }
                      },
              );
            },
          ),
        ),
      ],
    );
  }
}

class _BudgetMonthGroup {
  _BudgetMonthGroup({required this.key, required this.label});

  final String key;
  final String label;
  final List<Map<String, dynamic>> budgets = <Map<String, dynamic>>[];
}

class _BudgetStatCell extends StatelessWidget {
  final String label;
  final int count;
  final IconData icon;
  final Color color;

  const _BudgetStatCell({
    required this.label,
    required this.count,
    required this.icon,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
      child: Row(
        children: [
          Icon(icon, size: 14, color: color.withValues(alpha: 0.7)),
          const SizedBox(width: 6),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label,
                  style: t.bodySmall.copyWith(
                    fontSize: 10,
                    color: cs.onSurfaceVariant,
                    fontWeight: FontWeight.w700,
                  )),
              Text('$count',
                  style: t.bodyMedium.copyWith(
                    fontWeight: FontWeight.w900,
                    color: cs.onSurface,
                  )),
            ],
          ),
        ],
      ),
    );
  }
}

num? _budgetHistoryTotal(Map<String, dynamic> budget) {
  final totals = budget['totals'];
  final candidates = <dynamic>[
    budget['total'],
    budget['grandTotal'],
    budget['amountTotal'],
    if (totals is Map) totals['total'],
    if (totals is Map) totals['grandTotal'],
    if (totals is Map) totals['amount'],
  ];
  for (final value in candidates) {
    if (value is num) return value;
    final parsed = num.tryParse((value ?? '').toString().replaceAll(',', '.'));
    if (parsed != null) return parsed;
  }
  return null;
}

List<String> _budgetHistoryConcepts(Map<String, dynamic> budget) {
  final concepts = <String>[];
  for (final key in const ['description', 'concept', 'subject', 'title']) {
    final value =
        (budget[key] ?? '').toString().trim().replaceAll(RegExp(r'\s+'), ' ');
    if (value.isNotEmpty && !concepts.contains(value)) concepts.add(value);
  }
  for (final rawGroup in <dynamic>[
    budget['lines'],
    budget['blocks'],
    budget['items'],
  ]) {
    if (rawGroup is! List) continue;
    for (final raw in rawGroup.whereType<Map>()) {
      final value = (raw['conceptTitle'] ??
              raw['description'] ??
              raw['concept'] ??
              raw['title'] ??
              raw['name'] ??
              raw['text'] ??
              '')
          .toString()
          .trim()
          .replaceAll(RegExp(r'\s+'), ' ');
      if (value.isNotEmpty && !concepts.contains(value)) concepts.add(value);
    }
  }
  return concepts;
}

String _budgetHistoryCurrencySymbol(Map<String, dynamic> budget) {
  final raw = (budget['currency'] ?? 'EUR').toString().trim().toUpperCase();
  return switch (raw) {
    '' || 'EUR' || '€' => '€',
    'USD' || r'$' => r'$',
    'GBP' || '£' => '£',
    _ => raw,
  };
}

class _BudgetHistoryItem extends StatelessWidget {
  final Map<String, dynamic> budget;
  final VoidCallback? onPreview;
  final bool isPreviewing;

  const _BudgetHistoryItem({
    required this.budget,
    this.onPreview,
    this.isPreviewing = false,
  });

  @override
  Widget build(BuildContext context) {
    final t = AppTypography.of(context);
    final cs = Theme.of(context).colorScheme;
    final l = AppLocalizations.of(context)!;
    final isEs = l.localeName.toLowerCase().startsWith('es');

    final rawDate =
        budget['issueDate'] ?? budget['registeredAt'] ?? budget['createdAt'];
    DateTime? date;
    if (rawDate is DateTime) {
      date = rawDate;
    } else if (rawDate is String) {
      date = DateTime.tryParse(rawDate);
    }
    final dateLabel = date != null
        ? DateFormat.yMMMd(l.localeName).format(date.toLocal())
        : '—';

    final number = (budget['presupuestoNumber'] ?? budget['budgetNumber'] ?? '')
        .toString()
        .trim();
    final displayNumber =
        number.isNotEmpty ? number : (isEs ? 'Borrador' : 'Draft');
    final concepts = _budgetHistoryConcepts(budget);
    final concept = concepts.isEmpty
        ? (isEs ? 'Sin concepto' : 'No concept')
        : concepts.first;
    final extraConcepts = concepts.length - 1;
    final total = _budgetHistoryTotal(budget);
    final amount = total == null
        ? '—'
        : NumberFormat.currency(
            locale: l.localeName,
            symbol: _budgetHistoryCurrencySymbol(budget),
            decimalDigits: 2,
          ).format(total);
    final amountWidth = MediaQuery.sizeOf(context).width < 360 ? 74.0 : 94.0;

    return Material(
      color: Colors.transparent,
      child: Ink(
        decoration: BoxDecoration(
          border: Border(
            bottom: BorderSide(
              color: cs.outlineVariant.withValues(alpha: .24),
            ),
          ),
        ),
        child: InkWell(
          onTap: onPreview,
          child: ConstrainedBox(
            constraints: const BoxConstraints(minHeight: 48),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Flexible(
                              child: Text(
                                displayNumber,
                                style: t.bodySmall.copyWith(
                                  fontWeight: FontWeight.w800,
                                  fontSize: 12,
                                  color: cs.onSurface,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                            const SizedBox(width: 6),
                            Flexible(
                              child: Text(
                                dateLabel,
                                style: t.bodySmall.copyWith(
                                  fontSize: 10,
                                  color: cs.onSurfaceVariant,
                                ),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ),
                          ],
                        ),
                        Tooltip(
                          message:
                              concepts.isEmpty ? concept : concepts.join('\n'),
                          child: Text(
                            extraConcepts > 0
                                ? '$concept +$extraConcepts ${isEs ? 'conceptos' : 'concepts'}'
                                : concept,
                            style: t.bodySmall.copyWith(
                              fontSize: 10,
                              color: cs.onSurfaceVariant,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    width: amountWidth,
                    child: Text(
                      amount,
                      textAlign: TextAlign.end,
                      maxLines: 1,
                      overflow: TextOverflow.fade,
                      softWrap: false,
                      style: t.bodySmall.copyWith(
                        fontWeight: FontWeight.w800,
                        fontSize: 11,
                        color: cs.onSurface,
                      ),
                    ),
                  ),
                  if (onPreview != null)
                    isPreviewing
                        ? SizedBox.square(
                            dimension: 40,
                            child: Center(
                              child: SizedBox.square(
                                dimension: 16,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: cs.primary,
                                ),
                              ),
                            ),
                          )
                        : IconButton(
                            onPressed: onPreview,
                            icon: const Icon(Icons.visibility_outlined),
                            iconSize: 16,
                            tooltip: isEs ? 'Vista previa' : 'Preview',
                            color: cs.primary,
                            padding: EdgeInsets.zero,
                            constraints: const BoxConstraints.tightFor(
                              width: 40,
                              height: 40,
                            ),
                          ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}
