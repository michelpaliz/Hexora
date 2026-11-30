part of '../../presupuesto_template_editor_screen.dart';

extension _TemplateDocumentPreview on _PresupuestoTemplateEditorScreenState {
  Widget _buildLivePreviewCard() {
    final theme = Theme.of(context);
    final client = _variableValue('CLIENTE');
    final price = _primaryPriceValue();
    final titleTemplate = _title.text.trim().isEmpty
        ? 'Presupuesto para ${client.isEmpty ? '[CLIENTE]' : client}'
        : _title.text.trim();
    final title = _resolvePreviewTags(titleTemplate);
    final subtitle = _resolvePreviewTags(_subtitle.text.trim());
    final intro = _resolvePreviewTags(_intro.text.trim());
    final enabledSections =
        _sections.where((section) => section.enabled).toList(growable: false);
    final visibleImages = _images
        .where((image) => image.enabled && image.url.trim().isNotEmpty)
        .take(3)
        .toList(growable: false);
    final sectionPages = <List<_TemplateSectionState>>[];
    for (var index = 0; index < enabledSections.length; index += 3) {
      sectionPages.add(
        enabledSections.sublist(
          index,
          (index + 3).clamp(0, enabledSections.length),
        ),
      );
    }
    final pageCount = 1 + sectionPages.length;
    if (_previewPage >= pageCount) {
      _previewPage = pageCount - 1;
    }

    return _card(
      title: 'Vista previa rápida',
      subtitle:
          'Representación aproximada. El PDF exacto se genera bajo demanda.',
      icon: Icons.picture_as_pdf_outlined,
      trailing: Wrap(
        spacing: 2,
        children: [
          IconButton(
            tooltip: 'Alejar',
            onPressed: _previewZoom <= 0.62
                ? null
                : () => setState(
                      () => _previewZoom = (_previewZoom - 0.1).clamp(0.6, 1.4),
                    ),
            icon: const Icon(Icons.zoom_out_rounded, size: 19),
            visualDensity: VisualDensity.compact,
          ),
          IconButton(
            tooltip: 'Ajustar al ancho',
            onPressed: () => setState(() => _previewZoom = 0.86),
            icon: const Icon(Icons.fit_screen_outlined, size: 19),
            visualDensity: VisualDensity.compact,
          ),
          IconButton(
            tooltip: 'Acercar',
            onPressed: _previewZoom >= 1.38
                ? null
                : () => setState(
                      () => _previewZoom = (_previewZoom + 0.1).clamp(0.6, 1.4),
                    ),
            icon: const Icon(Icons.zoom_in_rounded, size: 19),
            visualDensity: VisualDensity.compact,
          ),
          FilledButton.tonalIcon(
            onPressed:
                _previewing || _mustSelectDefaultTemplate ? null : _previewPdf,
            icon: _previewing
                ? const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.fullscreen_rounded, size: 18),
            label: const Text('PDF exacto'),
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 34),
              padding: const EdgeInsets.symmetric(horizontal: 9),
              visualDensity: VisualDensity.compact,
            ),
          ),
          FilledButton.icon(
            onPressed: _downloading || _mustSelectDefaultTemplate
                ? null
                : _downloadPdf,
            icon: _downloading
                ? const SizedBox(
                    width: 14,
                    height: 14,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.download_rounded, size: 18),
            label: const Text('Descargar PDF'),
            style: FilledButton.styleFrom(
              minimumSize: const Size(0, 34),
              padding: const EdgeInsets.symmetric(horizontal: 10),
              visualDensity: VisualDensity.compact,
            ),
          ),
        ],
      ),
      child: Container(
        height: 720,
        decoration: BoxDecoration(
          color: _isDark(theme)
              ? const Color(0xFF111C2B)
              : const Color(0xFFE8EEF7),
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: _editorBorder(theme, alpha: 0.55)),
        ),
        child: Column(
          children: [
            Expanded(
              child: PageView.builder(
                controller: _previewPageController,
                physics: const NeverScrollableScrollPhysics(),
                itemCount: pageCount,
                onPageChanged: (page) => setState(() => _previewPage = page),
                itemBuilder: (context, page) => SingleChildScrollView(
                  scrollDirection: Axis.horizontal,
                  padding: const EdgeInsets.all(18),
                  child: Center(
                    child: SizedBox(
                      width: 560 * _previewZoom,
                      height: 792 * _previewZoom,
                      child: FittedBox(
                        fit: BoxFit.fill,
                        child: SizedBox(
                          width: 560,
                          height: 792,
                          child: _a4PreviewPage(
                            theme: theme,
                            page: page,
                            pageCount: pageCount,
                            client: client,
                            price: price,
                            title: title,
                            subtitle: subtitle,
                            intro: intro,
                            image: visibleImages.isEmpty
                                ? null
                                : visibleImages.first,
                            sections:
                                page == 0 ? const [] : sectionPages[page - 1],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
            Container(
              height: 38,
              padding: const EdgeInsets.symmetric(horizontal: 10),
              decoration: BoxDecoration(
                color: theme.colorScheme.surface,
                border: Border(
                  top: BorderSide(color: _editorBorder(theme, alpha: 0.55)),
                ),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  IconButton(
                    tooltip: 'Página anterior',
                    onPressed: _previewPage <= 0
                        ? null
                        : () => _previewPageController.previousPage(
                              duration: HexoraMotion.duration(
                                context,
                                HexoraMotion.normal,
                              ),
                              curve: HexoraMotion.enter,
                            ),
                    icon: const Icon(Icons.chevron_left_rounded, size: 20),
                    visualDensity: VisualDensity.compact,
                  ),
                  Text(
                    'Página ${_previewPage + 1} de $pageCount · ${(_previewZoom * 100).round()}%',
                    style: theme.textTheme.labelSmall?.copyWith(
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  IconButton(
                    tooltip: 'Página siguiente',
                    onPressed: _previewPage >= pageCount - 1
                        ? null
                        : () => _previewPageController.nextPage(
                              duration: HexoraMotion.duration(
                                context,
                                HexoraMotion.normal,
                              ),
                              curve: HexoraMotion.enter,
                            ),
                    icon: const Icon(Icons.chevron_right_rounded, size: 20),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _a4PreviewPage({
    required ThemeData theme,
    required int page,
    required int pageCount,
    required String client,
    required String price,
    required String title,
    required String subtitle,
    required String intro,
    required _TemplateImageState? image,
    required List<_TemplateSectionState> sections,
  }) {
    final header = _asMap(_sourceContent['header']) ?? const {};
    final businessName = _string(_sourceContent['businessName']) ??
        _string(header['businessName']) ??
        'Hexora';
    return DecoratedBox(
      decoration: BoxDecoration(
        color: Colors.white,
        border: Border.all(color: const Color(0xFFD0D5DD)),
        boxShadow: const [
          BoxShadow(
            color: Color(0x22000000),
            blurRadius: 14,
            offset: Offset(0, 4),
          ),
        ],
      ),
      child: DefaultTextStyle(
        style: theme.textTheme.bodySmall!.copyWith(
          color: const Color(0xFF20242A),
          height: 1.38,
        ),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(42, 34, 42, 24),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  if ((_logoUrl ?? '').trim().isNotEmpty)
                    SizedBox(
                      width: 40,
                      height: 40,
                      child: Image.network(
                        _logoUrl!,
                        fit: BoxFit.contain,
                        errorBuilder: (_, __, ___) => const Icon(
                          Icons.business_rounded,
                        ),
                      ),
                    )
                  else
                    Icon(
                      Icons.business_rounded,
                      color: theme.colorScheme.primary,
                      size: 28,
                    ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      businessName,
                      style: theme.textTheme.titleSmall?.copyWith(
                        color: const Color(0xFF111827),
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ),
                  Text(
                    widget.presupuestoNumber ?? 'PROPUESTA',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: const Color(0xFF667085),
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                    ),
                  ),
                ],
              ),
              const Divider(height: 24, color: Color(0xFFE4E7EC)),
              Expanded(
                child: ClipRect(
                  child: SingleChildScrollView(
                    physics: const NeverScrollableScrollPhysics(),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (page == 0) ...[
                          Text(
                            client.isEmpty ? 'Nombre del cliente' : client,
                            style: theme.textTheme.labelLarge?.copyWith(
                              color: theme.colorScheme.primary,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 18),
                          _RestrictedMarkdownText(
                            data: title,
                            style: theme.textTheme.headlineSmall?.copyWith(
                              color: const Color(0xFF111827),
                              fontWeight: FontWeight.w900,
                              height: 1.12,
                            ),
                          ),
                          if (subtitle.isNotEmpty) ...[
                            const SizedBox(height: 7),
                            _RestrictedMarkdownText(
                              data: subtitle,
                              style: theme.textTheme.titleSmall?.copyWith(
                                color: const Color(0xFF667085),
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                          ],
                          if (price.isNotEmpty) ...[
                            const SizedBox(height: 16),
                            Text(
                              price,
                              style: theme.textTheme.headlineSmall?.copyWith(
                                color: theme.colorScheme.primary,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                          ],
                          if (intro.isNotEmpty) ...[
                            const SizedBox(height: 18),
                            _RestrictedMarkdownText(data: intro),
                          ],
                          if (image != null) ...[
                            const SizedBox(height: 20),
                            ClipRRect(
                              borderRadius: BorderRadius.circular(6),
                              child: SizedBox(
                                height: 240,
                                child: Image.network(
                                  image.url,
                                  fit: BoxFit.cover,
                                  errorBuilder: (_, __, ___) => const Center(
                                    child: Icon(Icons.broken_image_outlined),
                                  ),
                                ),
                              ),
                            ),
                          ],
                          if (intro.isEmpty && image == null)
                            Padding(
                              padding: const EdgeInsets.only(top: 28),
                              child: Text(
                                'Añade contenido o secciones para completar la propuesta.',
                                style: theme.textTheme.bodySmall?.copyWith(
                                  color: const Color(0xFF667085),
                                ),
                              ),
                            ),
                        ] else ...[
                          for (final section in sections)
                            _previewSection(theme, section),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
              const Divider(height: 18, color: Color(0xFFE4E7EC)),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      businessName,
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: const Color(0xFF667085),
                      ),
                    ),
                  ),
                  Text(
                    '${page + 1} / $pageCount',
                    style: theme.textTheme.labelSmall?.copyWith(
                      color: const Color(0xFF667085),
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _previewSection(ThemeData theme, _TemplateSectionState section) {
    final title = _resolvePreviewTags(section.title.text.trim());
    final body = _resolvePreviewTags(section.body.text.trim());
    final items = [
      if (section.generatedFrequency) ..._generatedFrequencyItems(),
      ...section.itemControllers
          .map((controller) => controller.text.trim())
          .where((line) => line.isNotEmpty)
          .map(_resolvePreviewTags),
    ];
    final selected = _selectedPreviewSectionKey == section.key;
    return AnimatedContainer(
      duration: HexoraMotion.duration(context, HexoraMotion.fast),
      padding: const EdgeInsets.fromLTRB(8, 7, 8, 9),
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: selected
            ? theme.colorScheme.primary.withValues(alpha: 0.07)
            : Colors.transparent,
        borderRadius: BorderRadius.circular(5),
        border: Border.all(
          color: selected
              ? theme.colorScheme.primary.withValues(alpha: 0.32)
              : Colors.transparent,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _RestrictedMarkdownText(
            data: title.isEmpty ? 'Seccion' : title,
            style: theme.textTheme.titleSmall?.copyWith(
              color: const Color(0xFF111827),
              fontWeight: FontWeight.w900,
            ),
          ),
          if (body.isNotEmpty) ...[
            const SizedBox(height: 4),
            _RestrictedMarkdownText(data: body),
          ],
          if (items.isNotEmpty) ...[
            const SizedBox(height: 6),
            for (final item in items)
              Padding(
                padding: const EdgeInsets.only(bottom: 3),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text('\u2022  '),
                    Expanded(child: _RestrictedMarkdownText(data: item)),
                  ],
                ),
              ),
          ],
          if (section.table != null) ...[
            const SizedBox(height: 8),
            _previewTable(theme, section.table!),
          ],
        ],
      ),
    );
  }

  Widget _previewTable(ThemeData theme, _TemplateTableState table) {
    if (table.columns.isEmpty) return const SizedBox.shrink();
    final rows = <TableRow>[
      TableRow(
        decoration: BoxDecoration(
          color: theme.colorScheme.primary.withValues(alpha: 0.08),
        ),
        children: [
          for (final column in table.columns)
            Padding(
              padding: const EdgeInsets.all(6),
              child: Text(
                _resolvePreviewTags(column.text),
                style: theme.textTheme.labelSmall?.copyWith(
                  color: const Color(0xFF111827),
                  fontWeight: FontWeight.w800,
                ),
              ),
            ),
        ],
      ),
      for (final row in table.rows)
        TableRow(
          children: [
            for (var i = 0; i < table.columns.length; i++)
              Padding(
                padding: const EdgeInsets.all(6),
                child: Text(
                  _resolvePreviewTags(i < row.length ? row[i].text : ''),
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: const Color(0xFF344054),
                  ),
                ),
              ),
          ],
        ),
    ];
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: SizedBox(
        width: table.columns.length * 135,
        child: Table(
          border: TableBorder.all(color: const Color(0xFFD0D5DD)),
          defaultVerticalAlignment: TableCellVerticalAlignment.middle,
          children: rows,
        ),
      ),
    );
  }
}
