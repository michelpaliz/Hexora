import 'package:flutter/material.dart';

/// A customer-visible note for the whole invoice.
class InvoiceNoteEditor extends StatefulWidget {
  const InvoiceNoteEditor({
    super.key,
    required this.controller,
    this.onChanged,
    this.enabled = true,
    this.pending = false,
  });

  final TextEditingController controller;
  final ValueChanged<String>? onChanged;
  final bool enabled;
  final bool pending;

  @override
  State<InvoiceNoteEditor> createState() => _InvoiceNoteEditorState();
}

class _InvoiceNoteEditorState extends State<InvoiceNoteEditor> {
  String? _removedText;

  @override
  Widget build(BuildContext context) {
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final theme = Theme.of(context);
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: widget.controller,
      builder: (context, value, _) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.notes_rounded, size: 18, color: theme.colorScheme.primary),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  isEs ? 'Nota general de la factura' : 'Invoice-wide note',
                  style: theme.textTheme.titleSmall,
                ),
              ),
              if (value.text.isNotEmpty || _removedText != null)
                TextButton(
                  onPressed: !widget.enabled ? null : () {
                    final restoring = value.text.isEmpty && _removedText != null;
                    final next = restoring ? _removedText! : '';
                    setState(() => _removedText = restoring ? null : value.text);
                    widget.controller.value = TextEditingValue(
                      text: next,
                      selection: TextSelection.collapsed(offset: next.length),
                    );
                    widget.onChanged?.call(next);
                  },
                  child: Text(value.text.isEmpty && _removedText != null
                      ? (isEs ? 'Deshacer' : 'Undo')
                      : (isEs ? 'Quitar nota' : 'Remove note')),
                ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            isEs
                ? 'Opcional · Visible para el cliente. Se aplica a toda la factura.'
                : 'Optional · Visible to the customer. Applies to the entire invoice.',
            style: theme.textTheme.bodySmall?.copyWith(
              color: theme.colorScheme.onSurfaceVariant,
            ),
          ),
          const SizedBox(height: 10),
          TextFormField(
            controller: widget.controller,
            enabled: widget.enabled,
            minLines: 2,
            maxLines: 4,
            maxLength: 5000,
            textCapitalization: TextCapitalization.sentences,
            onChanged: (text) {
              if (_removedText != null) setState(() => _removedText = null);
              widget.onChanged?.call(text);
            },
            decoration: InputDecoration(
              hintText: isEs
                  ? 'Añade una referencia, el contexto del trabajo o un mensaje para el cliente…'
                  : 'Add a reference, work context, or a message for the customer…',
              helperText: widget.pending
                  ? (value.text.trim().isEmpty
                      ? (isEs ? 'La nota se quitará al guardar.' : 'The note will be removed when saved.')
                      : (isEs ? 'Cambio pendiente de guardar' : 'Unsaved change'))
                  : null,
              filled: true,
              fillColor: theme.colorScheme.surfaceContainerLow,
              border: OutlineInputBorder(borderRadius: BorderRadius.circular(8)),
            ),
          ),
        ],
      ),
    );
  }
}
