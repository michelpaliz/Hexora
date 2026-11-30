part of '../../presupuesto_template_editor_screen.dart';

extension _TemplateEditorControls on _PresupuestoTemplateEditorScreenState {
  Widget _card({
    required String title,
    required Widget child,
    String? subtitle,
    IconData? icon,
    Widget? trailing,
  }) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          LayoutBuilder(
            builder: (context, constraints) {
              final titleArea = Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (icon != null) ...[
                    Icon(icon, color: theme.colorScheme.primary, size: 20),
                    const SizedBox(width: 8),
                  ],
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          title,
                          style: theme.textTheme.titleSmall?.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        if (subtitle != null) ...[
                          const SizedBox(height: 2),
                          Text(
                            subtitle,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.bodySmall?.copyWith(
                              color: theme.colorScheme.onSurfaceVariant,
                              height: 1.35,
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              );
              if (trailing != null && constraints.maxWidth < 560) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    titleArea,
                    const SizedBox(height: 6),
                    Align(
                      alignment: AlignmentDirectional.centerEnd,
                      child: trailing,
                    ),
                  ],
                );
              }
              return Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(child: titleArea),
                  if (trailing != null) trailing,
                ],
              );
            },
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    Key? fieldKey,
    int maxLines = 1,
    int? minLines,
    String? hint,
    bool dense = false,
    IconData? prefixIcon,
    TextInputType? keyboardType,
    TextCapitalization textCapitalization = TextCapitalization.none,
    bool markdown = false,
    bool enabled = true,
    bool readOnly = false,
    VoidCallback? onTap,
    ValueChanged<String>? onChanged,
    String? disabledMessage,
    bool showLabel = true,
  }) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;

    return Padding(
      padding: EdgeInsets.only(bottom: dense ? 6 : 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (showLabel)
            Padding(
              padding: const EdgeInsets.only(left: 2, bottom: 4),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      label,
                      style: theme.textTheme.labelMedium?.copyWith(
                        color: cs.onSurfaceVariant,
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.15,
                      ),
                    ),
                  ),
                  if (disabledMessage != null)
                    Flexible(
                      child: Padding(
                        padding: const EdgeInsets.only(left: 8),
                        child: Text(
                          disabledMessage,
                          textAlign: TextAlign.end,
                          style: theme.textTheme.labelSmall?.copyWith(
                            color: cs.onSurfaceVariant.withValues(alpha: 0.7),
                            fontStyle: FontStyle.italic,
                          ),
                        ),
                      ),
                    ),
                  if (markdown)
                    _markdownToolbar(
                      theme,
                      controller,
                      allowLineBreak: maxLines != 1,
                    ),
                ],
              ),
            ),
          TextField(
            key: fieldKey,
            controller: controller,
            enabled: enabled,
            readOnly: readOnly,
            onTap: onTap,
            maxLines: maxLines,
            minLines: minLines,
            keyboardType: keyboardType,
            textCapitalization: textCapitalization,
            onChanged: (value) {
              onChanged?.call(value);
              _updateEditorState(() {});
            },
            decoration: InputDecoration(
              hintText: hint,
              hintStyle: theme.textTheme.bodyMedium?.copyWith(
                color: cs.onSurfaceVariant.withValues(alpha: 0.62),
              ),
              prefixIcon: prefixIcon == null
                  ? null
                  : Padding(
                      padding: EdgeInsets.only(
                        left: 14,
                        right: 11,
                        bottom: maxLines > 3
                            ? 70
                            : maxLines > 1
                                ? 18
                                : 0,
                      ),
                      child: Icon(prefixIcon, size: 20, color: cs.primary),
                    ),
              prefixIconConstraints: const BoxConstraints(minWidth: 46),
              filled: true,
              fillColor: _editorInsetBg(theme),
              isDense: dense,
              contentPadding: EdgeInsets.symmetric(
                horizontal: 16,
                vertical: dense ? 11 : (maxLines > 1 ? 16 : 15),
              ),
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: _editorBorder(theme)),
              ),
              enabledBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: _editorBorder(theme)),
              ),
              focusedBorder: OutlineInputBorder(
                borderRadius: BorderRadius.circular(10),
                borderSide: BorderSide(color: cs.primary, width: 1.6),
              ),
              hoverColor: cs.primary.withValues(alpha: 0.025),
            ),
          ),
        ],
      ),
    );
  }

  Widget _markdownToolbar(
    ThemeData theme,
    TextEditingController controller, {
    required bool allowLineBreak,
  }) {
    final cs = theme.colorScheme;
    return Container(
      height: 32,
      padding: const EdgeInsets.all(2),
      decoration: BoxDecoration(
        color: _isDark(theme)
            ? const Color(0xFF16263A)
            : cs.surfaceContainerHighest.withValues(alpha: 0.55),
        borderRadius: BorderRadius.circular(9),
        border: Border.all(
          color: _editorBorder(theme, alpha: 0.7),
        ),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _formatButton(
            tooltip: 'Negrita',
            icon: Icons.format_bold_rounded,
            onPressed: () => _wrapSelection(controller, '**'),
          ),
          _formatButton(
            tooltip: 'Cursiva',
            icon: Icons.format_italic_rounded,
            onPressed: () => _wrapSelection(controller, '*'),
          ),
          if (allowLineBreak)
            _formatButton(
              tooltip: 'Salto de linea',
              icon: Icons.keyboard_return_rounded,
              onPressed: () => _insertLineBreak(controller),
            ),
          if (_variableFieldDefinitions.isNotEmpty)
            PopupMenuButton<String>(
              tooltip: 'Insertar variable',
              onSelected: (key) => _insertVariableToken(controller, key),
              itemBuilder: (context) => [
                for (final field in _variableFieldDefinitions.values)
                  PopupMenuItem(
                    value: field.key,
                    child: Row(
                      children: [
                        Icon(field.icon, size: 17),
                        const SizedBox(width: 9),
                        Expanded(child: Text(_variableDisplayLabel(field))),
                        Text(
                          '[${field.key}]',
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: Theme.of(context)
                                        .colorScheme
                                        .onSurfaceVariant,
                                    fontFamily: 'monospace',
                                  ),
                        ),
                      ],
                    ),
                  ),
              ],
              child: const Padding(
                padding: EdgeInsets.symmetric(horizontal: 6),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(Icons.data_object_rounded, size: 17),
                    SizedBox(width: 4),
                    Text('Insertar variable'),
                    Icon(Icons.arrow_drop_down_rounded, size: 17),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _formatButton({
    required String tooltip,
    required IconData icon,
    required VoidCallback onPressed,
  }) {
    return IconButton(
      tooltip: tooltip,
      onPressed: onPressed,
      icon: Icon(icon, size: 18),
      padding: EdgeInsets.zero,
      visualDensity: VisualDensity.compact,
      constraints: const BoxConstraints.tightFor(width: 28, height: 28),
    );
  }
}
