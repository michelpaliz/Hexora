part of '../../presupuesto_template_editor_screen.dart';

extension _TemplateSelection on _PresupuestoTemplateEditorScreenState {
  Widget _buildUnifiedTemplateCard({bool allowDelete = true}) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final selectedSaved = _templateById(_templateId);
    final selectedSavedId =
        _string(selectedSaved?['_id']) ?? _string(selectedSaved?['id']);
    final selectedDefault = _selectedDefaultTemplate;
    final selectedName = _selectedTemplateName ?? 'Selecciona una plantilla';
    final canPreview = selectedDefault != null || selectedSavedId != null;

    return _card(
      title: 'Plantilla base',
      subtitle: 'Elige el punto de partida del documento.',
      icon: Icons.account_tree_outlined,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
        decoration: BoxDecoration(
          color: cs.surface,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(color: _editorBorder(theme, alpha: 0.75)),
        ),
        child: Row(
          children: [
            Container(
              width: 34,
              height: 34,
              alignment: Alignment.center,
              decoration: BoxDecoration(
                color: cs.primary.withValues(alpha: 0.09),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Icon(
                _startedBlank
                    ? Icons.note_add_outlined
                    : Icons.description_outlined,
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
                    selectedName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.labelLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${_sections.length} ${_sections.length == 1 ? 'sección' : 'secciones'}',
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Vista previa de la plantilla',
              onPressed: canPreview
                  ? () {
                      if (selectedDefault != null) {
                        _previewDefaultTemplate(selectedDefault);
                      } else {
                        _previewSavedTemplate(selectedSavedId);
                      }
                    }
                  : null,
              icon: const Icon(Icons.visibility_outlined, size: 19),
              visualDensity: VisualDensity.compact,
            ),
            const SizedBox(width: 4),
            OutlinedButton.icon(
              onPressed: _showTemplatePicker,
              icon: const Icon(Icons.swap_horiz_rounded, size: 18),
              label: const Text('Cambiar'),
              style: OutlinedButton.styleFrom(
                minimumSize: const Size(0, 34),
                visualDensity: VisualDensity.compact,
                padding: const EdgeInsets.symmetric(horizontal: 10),
              ),
            ),
            PopupMenuButton<String>(
              tooltip: 'Más acciones de plantilla',
              onSelected: (action) {
                if (action == 'blank') _newTemplate();
                if (action == 'delete' && selectedSaved != null) {
                  _deleteSavedTemplate(selectedSaved);
                }
              },
              itemBuilder: (context) => [
                const PopupMenuItem(
                  value: 'blank',
                  child: ListTile(
                    dense: true,
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(Icons.note_add_outlined),
                    title: Text('Empezar en blanco'),
                  ),
                ),
                if (allowDelete && selectedSaved != null) ...[
                  const PopupMenuDivider(),
                  PopupMenuItem(
                    value: 'delete',
                    child: ListTile(
                      dense: true,
                      contentPadding: EdgeInsets.zero,
                      leading: Icon(Icons.delete_outline, color: cs.error),
                      title: Text(
                        'Eliminar plantilla',
                        style: TextStyle(color: cs.error),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _showTemplatePicker() async {
    final selected = await showHexoraDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Cambiar plantilla'),
        content: SizedBox(
          width: 620,
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxHeight: 480),
            child: ListView(
              shrinkWrap: true,
              children: [
                if (_templates.isNotEmpty) ...[
                  const _TemplatePickerHeading('Plantillas de la empresa'),
                  for (final template in _templates)
                    ListTile(
                      leading: const Icon(Icons.description_outlined),
                      title: Text(
                        _string(template['name']) ?? 'Plantilla sin nombre',
                      ),
                      subtitle: Text(
                        '${(_asMap(template['content'])?['sections'] as List?)?.length ?? (template['sections'] as List?)?.length ?? 0} secciones',
                      ),
                      trailing: (_string(template['_id']) ??
                                  _string(template['id'])) ==
                              _templateId
                          ? const Icon(Icons.check_rounded)
                          : null,
                      onTap: () => Navigator.of(dialogContext).pop(
                        'saved:${_string(template['_id']) ?? _string(template['id'])}',
                      ),
                    ),
                  const Divider(),
                ],
                if (_defaultTemplates.isNotEmpty) ...[
                  const _TemplatePickerHeading('Plantillas recomendadas'),
                  for (final template in _defaultTemplates)
                    ListTile(
                      key: ValueKey(
                        'recommended_template_option_${_string(template['key'])}',
                      ),
                      leading: const Icon(Icons.auto_awesome_outlined),
                      title: Text(
                        _string(template['name']) ?? 'Plantilla recomendada',
                      ),
                      subtitle: Text(
                        _string(template['description']) ??
                            'Preparada para empezar rápidamente.',
                      ),
                      trailing: _string(template['key']) == _selectedDefaultKey
                          ? const Icon(Icons.check_rounded)
                          : null,
                      onTap: () => Navigator.of(dialogContext).pop(
                        'default:${_string(template['key'])}',
                      ),
                    ),
                ],
                const Divider(),
                ListTile(
                  leading: const Icon(Icons.note_add_outlined),
                  title: const Text('Empezar en blanco'),
                  subtitle: const Text('Crea la estructura desde cero.'),
                  onTap: () => Navigator.of(dialogContext).pop('blank'),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Cancelar'),
          ),
        ],
      ),
    );
    if (selected == null || !mounted) return;
    if (selected == 'blank') {
      await _newTemplate();
      return;
    }
    if (selected.startsWith('saved:')) {
      await _selectTemplate(selected.substring('saved:'.length));
      return;
    }
    if (selected.startsWith('default:')) {
      final key = selected.substring('default:'.length);
      final template =
          _defaultTemplates.cast<Map<String, dynamic>?>().firstWhere(
                (item) => _string(item?['key']) == key,
                orElse: () => null,
              );
      if (template != null) await _useDefaultTemplate(template);
    }
  }

  Widget _buildDefaultTemplatesCard() {
    final theme = Theme.of(context);
    final templateCount = _defaultTemplates.length;
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Plantillas recomendadas',
                  style: theme.textTheme.titleSmall?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              if (!widget.templateOnly)
                Text(
                  '$templateCount ${templateCount == 1 ? 'disponible' : 'disponibles'}',
                  style: theme.textTheme.labelSmall?.copyWith(
                    color: theme.colorScheme.onSurfaceVariant,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              if (widget.templateOnly) ...[
                const SizedBox(width: 6),
                TextButton.icon(
                  onPressed: _newTemplate,
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: const Text('En blanco'),
                ),
              ],
            ],
          ),
          const SizedBox(height: 6),
          if (_loadErrorMessage != null)
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: theme.colorScheme.errorContainer.withValues(alpha: 0.35),
                borderRadius: BorderRadius.circular(8),
              ),
              child: Row(
                children: [
                  Expanded(child: Text(_loadErrorMessage!)),
                  TextButton.icon(
                    onPressed: _load,
                    icon: const Icon(Icons.refresh_rounded, size: 18),
                    label: const Text('Reintentar'),
                  ),
                ],
              ),
            )
          else if (_defaultTemplates.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 10),
              child: Text(
                'No hay tipos de presupuesto disponibles. Vuelve a intentarlo mas tarde.',
                style: theme.textTheme.bodySmall?.copyWith(
                  color: theme.colorScheme.onSurfaceVariant,
                ),
              ),
            )
          else
            Column(
              children: [
                for (final template in _defaultTemplates)
                  _defaultTemplateQueueItem(theme, template),
              ],
            ),
        ],
      ),
    );
  }

  Widget _defaultTemplateQueueItem(
    ThemeData theme,
    Map<String, dynamic> template,
  ) {
    final key = _string(template['key']);
    final creating = _creatingDefaultKey == key;
    final previewing = _previewingDefaultKey == key;
    final selected = key != null && key == _selectedDefaultKey;
    final cs = theme.colorScheme;

    return MouseRegion(
      onEnter: (_) => setState(() => _hoveredDefaultTemplateKey = key),
      onExit: (_) {
        if (_hoveredDefaultTemplateKey == key) {
          setState(() => _hoveredDefaultTemplateKey = null);
        }
      },
      child: Container(
        constraints: const BoxConstraints(minHeight: 52),
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 5),
        decoration: BoxDecoration(
          color: selected
              ? cs.primary.withValues(alpha: 0.045)
              : _hoveredDefaultTemplateKey == key
                  ? cs.onSurface.withValues(alpha: 0.035)
                  : null,
          border: Border(
            left: BorderSide(
              color: selected ? cs.primary : Colors.transparent,
              width: 2,
            ),
          ),
        ),
        child: Row(
          children: [
            Icon(
              selected ? Icons.description_rounded : Icons.description_outlined,
              color: selected ? cs.primary : cs.onSurfaceVariant,
              size: 21,
            ),
            const SizedBox(width: 9),
            Expanded(
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    _string(template['name']) ?? 'Plantilla predeterminada',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.labelLarge?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    _string(template['description']) ??
                        'Plantilla preparada para empezar rapidamente.',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            Tooltip(
              message: 'Vista previa',
              child: IconButton(
                onPressed: previewing || creating || key == null
                    ? null
                    : () => _previewDefaultTemplate(template),
                icon: previewing
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Icon(Icons.visibility_outlined, size: 19),
                visualDensity: VisualDensity.compact,
              ),
            ),
            const SizedBox(width: 4),
            TextButton.icon(
              onPressed: creating || previewing || key == null || selected
                  ? null
                  : () => _useDefaultTemplate(template),
              icon: creating
                  ? const SizedBox(
                      width: 14,
                      height: 14,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : Icon(
                      selected ? Icons.check_rounded : Icons.add_rounded,
                      size: 18,
                    ),
              label: Text(
                creating
                    ? 'Preparando...'
                    : selected
                        ? 'Seleccionada'
                        : 'Seleccionar',
              ),
              style: TextButton.styleFrom(
                minimumSize: const Size(0, 34),
                padding: const EdgeInsets.symmetric(horizontal: 10),
                visualDensity: VisualDensity.compact,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildTemplateSelectorCard({bool allowDelete = true}) {
    final selectedSavedTemplate = _templateById(_templateId);
    final selectedSavedTemplateId = selectedSavedTemplate == null
        ? null
        : (_string(selectedSavedTemplate['_id']) ??
            _string(selectedSavedTemplate['id']));
    final previewingSaved = selectedSavedTemplateId != null &&
        _previewingSavedTemplateId == selectedSavedTemplateId;
    final deletingSaved = selectedSavedTemplateId != null &&
        _deletingTemplateId == selectedSavedTemplateId;
    return _card(
      title: 'Plantilla base',
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  key: ValueKey(_templateId ?? 'new-template'),
                  initialValue: selectedSavedTemplate == null
                      ? null
                      : selectedSavedTemplateId,
                  // Let the field own the available width so a long template
                  // name ellipsizes instead of overflowing past the trailing
                  // action buttons on narrow (mobile) screens.
                  isExpanded: true,
                  decoration: const InputDecoration(
                    labelText: 'Plantilla seleccionada',
                    hintText: 'Elige una base para editar',
                  ),
                  items: [
                    for (final template in _templates)
                      DropdownMenuItem(
                        value:
                            _string(template['_id']) ?? _string(template['id']),
                        child: Text(
                          _string(template['name']) ?? 'Plantilla sin nombre',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ),
                  ],
                  onChanged: _selectTemplate,
                ),
              ),
              const SizedBox(width: 10),
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Wrap(
                  spacing: 6,
                  children: [
                    IconButton(
                      tooltip: 'Vista previa de la plantilla',
                      onPressed: selectedSavedTemplateId == null ||
                              previewingSaved
                          ? null
                          : () =>
                              _previewSavedTemplate(selectedSavedTemplateId),
                      icon: previewingSaved
                          ? const SizedBox(
                              width: 15,
                              height: 15,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.visibility_outlined, size: 18),
                    ),
                    if (allowDelete &&
                        selectedSavedTemplate != null &&
                        selectedSavedTemplateId != null)
                      IconButton(
                        tooltip: 'Eliminar plantilla',
                        onPressed: deletingSaved
                            ? null
                            : () => _deleteSavedTemplate(selectedSavedTemplate),
                        icon: deletingSaved
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child:
                                    CircularProgressIndicator(strokeWidth: 2),
                              )
                            : Icon(
                                Icons.delete_outline_rounded,
                                color: Theme.of(context).colorScheme.error,
                              ),
                      ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
