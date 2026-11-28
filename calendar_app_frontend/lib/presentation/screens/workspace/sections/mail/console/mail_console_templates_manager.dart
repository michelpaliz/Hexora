part of '../mail_console_screen.dart';

bool _templateManagerIsSpanish(BuildContext c) =>
    Localizations.localeOf(c).languageCode.startsWith('es');
String _tt(BuildContext c, String es, String en) =>
    _templateManagerIsSpanish(c) ? es : en;
String _typeLabel(BuildContext c, String? v) => switch (v) {
      'invoice' => _tt(c, 'Factura', 'Invoice'),
      'receipt' => _tt(c, 'Recibo', 'Receipt'),
      'presupuesto' => _tt(c, 'Presupuesto', 'Quote'),
      _ => _tt(c, 'General', 'General')
    };
String _modeLabel(BuildContext c, String? v) => switch (v) {
      'single' => _tt(c, 'Único', 'Single'),
      'multiple' => _tt(c, 'Múltiple', 'Multiple'),
      _ => ''
    };
IconData _typeIcon(String? v) => switch (v) {
      'invoice' => Icons.request_quote_outlined,
      'receipt' => Icons.receipt_long_outlined,
      'presupuesto' => Icons.description_outlined,
      _ => Icons.article_outlined
    };

void _insertTemplateText(TextEditingController ctrl, String value) {
  final selection = ctrl.selection;
  final start = selection.isValid ? selection.start : ctrl.text.length;
  final end = selection.isValid ? selection.end : ctrl.text.length;
  ctrl.value = ctrl.value.copyWith(
      text: ctrl.text.replaceRange(start, end, value),
      selection: TextSelection.collapsed(offset: start + value.length));
}

class _TemplatesManagerPanel extends StatelessWidget {
  const _TemplatesManagerPanel({required this.state});
  final _MailConsoleScreenState state;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return LayoutBuilder(builder: (_, constraints) {
      final compact = constraints.maxWidth < 760;
      final list = _list(context, cs);
      final editor = _editor(context, cs);
      return Padding(
        padding: EdgeInsets.all(compact ? 8 : 12),
        child: compact
            ? Column(children: [
                SizedBox(height: 280, child: list),
                const SizedBox(height: 8),
                Expanded(child: editor)
              ])
            : Row(children: [
                SizedBox(width: constraints.maxWidth * .30, child: list),
                const SizedBox(width: 12),
                Expanded(child: editor)
              ]),
      );
    });
  }

  Widget _list(BuildContext context, ColorScheme cs) {
    final ty = AppTypography.of(context);
    final query = state._templateSearchCtrl.text.trim().toLowerCase();
    final rows = state._templates.where((row) {
      final text = '${row['name'] ?? ''} ${row['subject'] ?? ''}'.toLowerCase();
      return (state._templateCategoryFilter == null ||
              row['documentType']?.toString() ==
                  state._templateCategoryFilter) &&
          (query.isEmpty || text.contains(query));
    }).toList();
    return Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: [
      Row(children: [
        Expanded(
            child:
                Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
          Text(_tt(context, 'Plantillas de correo', 'Email templates'),
              style: ty.accentHeading.copyWith(fontWeight: FontWeight.w800)),
          Text(
              '${state._templates.length} ${_tt(context, 'plantillas', 'templates')}',
              style: ty.bodySmall.copyWith(color: cs.onSurfaceVariant))
        ])),
        FilledButton.icon(
            onPressed: state._templateSaving
                ? null
                : _asyncCallback(state._startNewTemplate),
            icon: const Icon(Icons.add, size: 18),
            label: Text(_tt(context, 'Nueva', 'New')))
      ]),
      const SizedBox(height: 10),
      TextField(
          controller: state._templateSearchCtrl,
          decoration: _templateInput(context).copyWith(
              isDense: true,
              hintText: _tt(context, 'Buscar plantillas', 'Search templates'),
              prefixIcon: const Icon(Icons.search, size: 20))),
      const SizedBox(height: 8),
      DropdownButtonFormField<String?>(
          value: state._templateCategoryFilter,
          decoration: _templateInput(context).copyWith(isDense: true),
          hint: Text(_tt(context, 'Todos los documentos', 'All documents')),
          items: [
            DropdownMenuItem<String?>(
                value: null,
                child: Text(
                    _tt(context, 'Todos los documentos', 'All documents'))),
            ...const ['invoice', 'receipt', 'presupuesto'].map((v) =>
                DropdownMenuItem<String?>(
                    value: v, child: Text(_typeLabel(context, v))))
          ],
          onChanged: (v) =>
              state.setState(() => state._templateCategoryFilter = v)),
      const SizedBox(height: 8),
      Expanded(
          child: state._templatesLoading
              ? const Center(child: CircularProgressIndicator())
              : rows.isEmpty
                  ? Center(
                      child: Column(mainAxisSize: MainAxisSize.min, children: [
                      Icon(
                          query.isEmpty
                              ? Icons.article_outlined
                              : Icons.search_off_outlined,
                          color: cs.onSurfaceVariant),
                      const SizedBox(height: 8),
                      Text(_tt(
                          context,
                          query.isEmpty
                              ? 'Aún no hay plantillas'
                              : 'No hay resultados',
                          query.isEmpty ? 'No templates yet' : 'No results'))
                    ]))
                  : ListView.separated(
                      padding: EdgeInsets.zero,
                      itemCount: rows.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 3),
                      itemBuilder: (_, i) => _row(context, rows[i], cs))),
    ]);
  }

  Widget _row(BuildContext context, Map<String, dynamic> row, ColorScheme cs) {
    final ty = AppTypography.of(context);
    final id = (row['id'] ?? row['_id'])?.toString().trim() ?? '';
    final selected = id == state._selectedTemplateId;
    final type = row['documentType']?.toString();
    final mode = row['documentMode']?.toString();
    final name = (row['name'] ?? '').toString().trim();
    final subject = (row['subject'] ?? '').toString().trim();
    return InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: () => unawaited(state._selectTemplate(id)),
        child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            padding: const EdgeInsets.fromLTRB(8, 9, 8, 9),
            decoration: BoxDecoration(
                color: selected
                    ? cs.primaryContainer.withValues(alpha: .48)
                    : Colors.transparent,
                borderRadius: BorderRadius.circular(8),
                border: Border(
                    left: BorderSide(
                        color: selected ? cs.primary : Colors.transparent,
                        width: 3))),
            child: Row(children: [
              Icon(_typeIcon(type),
                  color: selected ? cs.primary : cs.onSurfaceVariant, size: 21),
              const SizedBox(width: 9),
              Expanded(
                  child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                    Row(children: [
                      Expanded(
                          child: Text(
                              name.isEmpty
                                  ? _tt(context, 'Sin nombre', 'Untitled')
                                  : name,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: ty.bodyMedium
                                  .copyWith(fontWeight: FontWeight.w700))),
                      if (row['isDefault'] == true)
                        Icon(Icons.star_rounded, size: 17, color: cs.primary)
                    ]),
                    if (subject.isNotEmpty)
                      Text(subject,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: ty.bodySmall
                              .copyWith(color: cs.onSurfaceVariant)),
                    if (type != null && type.isNotEmpty)
                      Padding(
                          padding: const EdgeInsets.only(top: 3),
                          child: Text(
                              '${_typeLabel(context, type)}${mode == null || mode.isEmpty ? '' : ' · ${_modeLabel(context, mode)}'} · ${switch (row['locale']) {
                                'es' => 'Español',
                                'en' => 'English',
                                _ => _tt(
                                    context, 'Cualquier idioma', 'Any language')
                              }}',
                              style: ty.caption.copyWith(color: cs.secondary)))
                  ]))
            ])));
  }

  Widget _editor(BuildContext context, ColorScheme cs) {
    final ty = AppTypography.of(context);
    final hasTemplate = state._creatingTemplate ||
        state._selectedTemplateId != null ||
        state._templateNameCtrl.text.isNotEmpty;
    if (!hasTemplate)
      return Card(
          margin: EdgeInsets.zero,
          elevation: 0,
          child: Center(
              child: Column(mainAxisSize: MainAxisSize.min, children: [
            Icon(Icons.mark_email_read_outlined,
                size: 42, color: cs.onSurfaceVariant),
            const SizedBox(height: 10),
            Text(_tt(context, 'Selecciona o crea una plantilla',
                'Select or create a template'))
          ])));
    return Card(
        margin: EdgeInsets.zero,
        elevation: 0,
        color: cs.surface,
        shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(12),
            side: BorderSide(color: cs.outlineVariant.withValues(alpha: .65))),
        child: Column(children: [
          Padding(
              padding: const EdgeInsets.fromLTRB(16, 14, 8, 0),
              child: Row(children: [
                Expanded(
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                      Text(
                          state._templateNameCtrl.text.trim().isEmpty
                              ? _tt(context, 'Nueva plantilla', 'New template')
                              : state._templateNameCtrl.text.trim(),
                          style: ty.accentHeading
                              .copyWith(fontWeight: FontWeight.w800)),
                      Text(
                          _tt(
                              context,
                              'Personaliza el correo que recibirán tus clientes',
                              'Personalize the email your customers will receive'),
                          style:
                              ty.bodySmall.copyWith(color: cs.onSurfaceVariant))
                    ])),
                if (state._templateDefault) _badge(context, cs),
                _menu(context)
              ])),
          const SizedBox(height: 6),
          Row(children: [
            _tab(context, cs, false, _tt(context, 'Editar', 'Edit')),
            _tab(context, cs, true, _tt(context, 'Vista previa', 'Preview'))
          ]),
          const Divider(height: 1),
          Expanded(
              child: state._templatePreviewing
                  ? _preview(context, cs)
                  : _form(context, cs)),
          _footer(context, cs),
        ]));
  }

  Widget _badge(BuildContext c, ColorScheme cs) => Container(
      margin: const EdgeInsets.only(right: 4),
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
          color: cs.primaryContainer, borderRadius: BorderRadius.circular(20)),
      child: Text(_tt(c, 'Predeterminada', 'Default'),
          style: AppTypography.of(c)
              .caption
              .copyWith(color: cs.primary, fontWeight: FontWeight.w700)));
  Widget _tab(BuildContext c, ColorScheme cs, bool preview, String label) {
    final active = state._templatePreviewing == preview;
    return InkWell(
        onTap: () => state.setState(() => state._templatePreviewing = preview),
        child: Container(
            padding: const EdgeInsets.fromLTRB(16, 9, 16, 7),
            decoration: BoxDecoration(
                border: Border(
                    bottom: BorderSide(
                        color: active ? cs.primary : Colors.transparent,
                        width: 2))),
            child: Text(label,
                style: AppTypography.of(c).bodySmall.copyWith(
                    color: active ? cs.primary : cs.onSurfaceVariant,
                    fontWeight: active ? FontWeight.w700 : FontWeight.w500))));
  }

  Widget _form(BuildContext context, ColorScheme cs) => SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(_tt(context, 'Configuración', 'Configuration'),
            style: AppTypography.of(context)
                .bodyLarge
                .copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 10),
        _label(
            context, _tt(context, 'Nombre de la plantilla', 'Template name')),
        TextField(
            controller: state._templateNameCtrl,
            decoration: _templateInput(context)),
        const SizedBox(height: 10),
        _label(context, _tt(context, 'Idioma del mensaje', 'Message language')),
        DropdownButtonFormField<String>(
          key: ValueKey(
              'template-locale-${state._selectedTemplateId}-${state._templateLocale}'),
          initialValue: state._templateLocale ?? 'all',
          isExpanded: true,
          decoration: _templateInput(context),
          items: [
            DropdownMenuItem(
                value: 'all',
                child: Text(_tt(context, 'Cualquier idioma', 'Any language'))),
            const DropdownMenuItem(value: 'es', child: Text('Español')),
            const DropdownMenuItem(value: 'en', child: Text('English')),
          ],
          onChanged: (value) =>
              state._setTemplateLocale(value == 'all' ? null : value),
        ),
        const SizedBox(height: 10),
        LayoutBuilder(
            builder: (c, box) => box.maxWidth < 500
                ? Column(children: [
                    _typeField(context),
                    const SizedBox(height: 10),
                    _modeField(context)
                  ])
                : Row(children: [
                    Expanded(child: _typeField(context)),
                    const SizedBox(width: 10),
                    Expanded(child: _modeField(context))
                  ])),
        const SizedBox(height: 10),
        _label(context, _tt(context, 'Asunto del correo', 'Email subject')),
        TextField(
            controller: state._templateSubjectCtrl,
            decoration: _templateInput(context)),
        const SizedBox(height: 18),
        Text(_tt(context, 'Contenido del correo', 'Email content'),
            style: AppTypography.of(context)
                .bodyLarge
                .copyWith(fontWeight: FontWeight.w800)),
        const SizedBox(height: 7),
        _toolbar(context, cs),
        TextField(
            controller: state._templateTextCtrl,
            minLines: 10,
            maxLines: null,
            keyboardType: TextInputType.multiline,
            decoration: _templateInput(context).copyWith(
                hintText: _tt(
                    context,
                    'Escribe el mensaje que recibirá tu cliente…',
                    'Write the message your customer will receive…'))),
        const SizedBox(height: 8),
        ExpansionTile(
            tilePadding: EdgeInsets.zero,
            visualDensity: VisualDensity.compact,
            initiallyExpanded: state._templateHtmlExpanded,
            onExpansionChanged: (v) =>
                state.setState(() => state._templateHtmlExpanded = v),
            title: Text(
                _tt(context, 'Edición HTML avanzada', 'Advanced HTML editing'),
                style: AppTypography.of(context)
                    .bodySmall
                    .copyWith(fontWeight: FontWeight.w700)),
            children: [
              TextField(
                  controller: state._templateHtmlCtrl,
                  minLines: 7,
                  maxLines: null,
                  keyboardType: TextInputType.multiline,
                  decoration:
                      _templateInput(context).copyWith(hintText: '<p>...</p>'))
            ]),
        if (state._templateError != null)
          Padding(
              padding: const EdgeInsets.only(top: 6),
              child: Text(state._templateError!,
                  style: AppTypography.of(context)
                      .bodySmall
                      .copyWith(color: cs.error))),
      ]));
  Widget _label(BuildContext c, String value) => Padding(
      padding: const EdgeInsets.only(bottom: 4),
      child: Text(value, style: AppTypography.of(c).bodySmall));
  Widget _typeField(BuildContext c) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _label(c, _tt(c, 'Tipo de documento', 'Document type')),
        DropdownButtonFormField<String>(
            key: ValueKey(
                'template-type-${state._selectedTemplateId}-${state._templateDocumentType}'),
            value: state._templateDocumentType,
            decoration: _templateInput(c),
            items: const ['invoice', 'receipt', 'presupuesto']
                .map((v) =>
                    DropdownMenuItem(value: v, child: Text(_typeLabel(c, v))))
                .toList(),
            onChanged: state._setTemplateDocumentType)
      ]);
  Widget _modeField(BuildContext c) =>
      Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        _label(c, _tt(c, 'Cantidad', 'Quantity')),
        DropdownButtonFormField<String>(
            key: ValueKey(
                'template-mode-${state._selectedTemplateId}-${state._templateDocumentMode}'),
            value: state._templateDocumentMode,
            decoration: _templateInput(c),
            items: const ['single', 'multiple']
                .map((v) =>
                    DropdownMenuItem(value: v, child: Text(_modeLabel(c, v))))
                .toList(),
            onChanged: state._setTemplateDocumentMode)
      ]);

  Widget _toolbar(BuildContext c, ColorScheme cs) => Container(
      height: 37,
      padding: const EdgeInsets.symmetric(horizontal: 3),
      decoration: BoxDecoration(
          color: cs.surfaceContainerHighest.withValues(alpha: .38),
          borderRadius: const BorderRadius.vertical(top: Radius.circular(8))),
      child: Row(children: [
        _tool(c, Icons.format_bold, 'Bold', '**'),
        _tool(c, Icons.format_italic, 'Italic', '_'),
        _tool(c, Icons.format_underlined, 'Underline', '<u></u>'),
        _tool(c, Icons.format_list_bulleted, 'List', '• '),
        _tool(c, Icons.format_align_left, 'Align', ''),
        _tool(c, Icons.link, 'Link', '[texto](https://)'),
        PopupMenuButton<String>(
            tooltip: _tt(c, 'Insertar variable', 'Insert variable'),
            icon: const Icon(Icons.data_object_outlined, size: 19),
            onSelected: (v) => _insertTemplateText(state._templateTextCtrl, v),
            itemBuilder: (_) => const [
                  PopupMenuItem(
                      value: '{{client_name}}',
                      child: Text('Nombre del cliente')),
                  PopupMenuItem(
                      value: '{{company_name}}',
                      child: Text('Nombre de la empresa')),
                  PopupMenuItem(
                      value: '{{document_number}}',
                      child: Text('Número de documento')),
                  PopupMenuItem(value: '{{date}}', child: Text('Fecha')),
                  PopupMenuItem(
                      value: '{{total_amount}}', child: Text('Importe total'))
                ])
      ]));
  Widget _tool(BuildContext c, IconData icon, String tooltip, String insert) =>
      IconButton(
          visualDensity: VisualDensity.compact,
          tooltip: tooltip,
          icon: Icon(icon, size: 19),
          onPressed: () =>
              _insertTemplateText(state._templateTextCtrl, insert));

  Widget _preview(BuildContext c, ColorScheme cs) {
    String sample(String v) => v
        .replaceAll('{{client_name}}', 'María García')
        .replaceAll('{{user_name}}', 'María García')
        .replaceAll('{{company_name}}', 'Hexora Studio')
        .replaceAll('{{document_number}}', 'FAC-2026-0042')
        .replaceAll('{{date}}', '28 de noviembre de 2026')
        .replaceAll('{{total_amount}}', '1.250,00 €');
    final html = state._templateHtmlCtrl.text.trim();
    final content =
        sample(html.isEmpty ? state._templateTextCtrl.text.trim() : html);
    final subject = sample(state._templateSubjectCtrl.text.trim());
    return SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Center(
            child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 680),
                child: Card(
                    margin: EdgeInsets.zero,
                    elevation: 0,
                    shape: RoundedRectangleBorder(
                        side: BorderSide(color: cs.outlineVariant),
                        borderRadius: BorderRadius.circular(8)),
                    child: Padding(
                        padding: const EdgeInsets.all(18),
                        child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                  _tt(c, 'De: Hexora Studio <hola@hexora.app>',
                                      'From: Hexora Studio <hello@hexora.app>'),
                                  style: AppTypography.of(c).bodySmall),
                              const SizedBox(height: 4),
                              Text(
                                  _tt(
                                      c,
                                      'Para: María García <maria@example.com>',
                                      'To: María García <maria@example.com>'),
                                  style: AppTypography.of(c).bodySmall),
                              const Divider(height: 22),
                              Text(
                                  subject.isEmpty
                                      ? _tt(c, '(Sin asunto)', '(No subject)')
                                      : subject,
                                  style: AppTypography.of(c)
                                      .accentHeading
                                      .copyWith(fontWeight: FontWeight.w800)),
                              const SizedBox(height: 16),
                              if (html.isNotEmpty)
                                HtmlWidget(content)
                              else
                                Text(
                                    content.isEmpty
                                        ? _tt(c, 'El contenido aparecerá aquí.',
                                            'Your email content will appear here.')
                                        : content,
                                    style: AppTypography.of(c)
                                        .bodyMedium
                                        .copyWith(height: 1.5)),
                              const SizedBox(height: 20),
                              Container(
                                  padding: const EdgeInsets.all(10),
                                  decoration: BoxDecoration(
                                      color: cs.surfaceContainerHighest
                                          .withValues(alpha: .45),
                                      borderRadius: BorderRadius.circular(6)),
                                  child: Row(children: [
                                    const Icon(Icons.attach_file, size: 18),
                                    const SizedBox(width: 5),
                                    Text(
                                        _tt(c, 'Factura FAC-2026-0042.pdf',
                                            'Invoice INV-2026-0042.pdf'),
                                        style: AppTypography.of(c).bodySmall)
                                  ])),
                              const SizedBox(height: 20),
                              Text('Hexora Studio',
                                  style: AppTypography.of(c)
                                      .bodySmall
                                      .copyWith(fontWeight: FontWeight.w700))
                            ]))))));
  }

  Widget _footer(BuildContext c, ColorScheme cs) => Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
          border: Border(
              top: BorderSide(color: cs.outlineVariant.withValues(alpha: .7)))),
      child: Row(children: [
        Switch(
            value: state._templateDefault,
            onChanged: state._setTemplateDefaultLocal),
        Text(_tt(c, 'Predeterminada', 'Default'),
            style: AppTypography.of(c).bodySmall),
        if (state._templateHasUnsavedChanges)
          Padding(
              padding: const EdgeInsets.only(left: 8),
              child: Text(_tt(c, 'Cambios sin guardar', 'Unsaved changes'),
                  style: AppTypography.of(c).caption.copyWith(
                      color: cs.tertiary, fontWeight: FontWeight.w700))),
        const Spacer(),
        TextButton(
            onPressed: state._templateHasUnsavedChanges
                ? () => state.setState(() =>
                    state._loadTemplateIntoForm(state._selectedTemplateId))
                : null,
            child: Text(_tt(c, 'Cancelar', 'Cancel'))),
        const SizedBox(width: 5),
        FilledButton(
            onPressed:
                state._templateSaving || !state._templateHasUnsavedChanges
                    ? null
                    : _asyncCallback(state._saveTemplate),
            child: state._templateSaving
                ? const SizedBox(
                    height: 16,
                    width: 16,
                    child: CircularProgressIndicator(strokeWidth: 2))
                : Text(_tt(c, 'Guardar cambios', 'Save changes')))
      ]));
  Widget _menu(BuildContext c) => PopupMenuButton<String>(
      tooltip: _tt(c, 'Más acciones', 'More actions'),
      icon: const Icon(Icons.more_vert),
      onSelected: (a) {
        if (a == 'preset') state._applyHexoraTemplatePreset();
        if (a == 'delete') unawaited(state._deleteTemplate());
        if (a == 'duplicate')
          state.setState(() {
            state._selectedTemplateId = null;
            state._creatingTemplate = true;
            state._templateDefault = false;
            state._templateBaseline = '__duplicate__';
          });
        if (a == 'reset')
          state.setState(
              () => state._loadTemplateIntoForm(state._selectedTemplateId));
      },
      itemBuilder: (_) => [
            PopupMenuItem(
                value: 'preset',
                child: Text(
                    _tt(c, 'Usar plantilla de Hexora', 'Use Hexora template'))),
            PopupMenuItem(
                value: 'duplicate',
                child: Text(_tt(c, 'Duplicar', 'Duplicate'))),
            PopupMenuItem(
                value: 'reset', child: Text(_tt(c, 'Restablecer', 'Reset'))),
            const PopupMenuDivider(),
            PopupMenuItem(
                value: 'delete', child: Text(_tt(c, 'Eliminar', 'Delete')))
          ]);
}

InputDecoration _templateInput(BuildContext c) => InputDecoration(
    isDense: false,
    filled: true,
    fillColor: Theme.of(c).colorScheme.surface,
    contentPadding: const EdgeInsets.symmetric(horizontal: 11, vertical: 11),
    border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: BorderSide(color: Theme.of(c).colorScheme.outlineVariant)),
    enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide: BorderSide(color: Theme.of(c).colorScheme.outlineVariant)),
    focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(8),
        borderSide:
            BorderSide(color: Theme.of(c).colorScheme.primary, width: 1.4)));
