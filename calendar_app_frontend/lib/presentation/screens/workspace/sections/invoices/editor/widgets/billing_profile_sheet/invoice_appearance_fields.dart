import 'package:flutter/material.dart';

class InvoiceAppearanceFields extends StatelessWidget {
  final TextEditingController colorController;
  final TextEditingController layoutController;
  final bool enabled;

  const InvoiceAppearanceFields({
    super.key,
    required this.colorController,
    required this.layoutController,
    this.enabled = true,
  });

  static const _colors = [
    '#2F7D2C',
    '#2563EB',
    '#7C3AED',
    '#C2410C',
    '#BE123C',
    '#334155',
  ];

  Color _parseColor(String value) {
    final normalized = value.trim().toUpperCase();
    if (!RegExp(r'^#[0-9A-F]{6}$').hasMatch(normalized)) {
      return const Color(0xFF2F7D2C);
    }
    return Color(int.parse('FF${normalized.substring(1)}', radix: 16));
  }

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    final layouts = [
      ('classic', es ? 'Clásico' : 'Classic'),
      ('modern', es ? 'Moderno' : 'Modern'),
      ('compact', es ? 'Compacto' : 'Compact'),
    ];

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          es ? 'Diseño de la factura' : 'Invoice design',
          style: Theme.of(context)
              .textTheme
              .titleSmall
              ?.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        Text(
          es
              ? 'Elige el formato y el color que se usarán en las nuevas facturas.'
              : 'Choose the format and color used for new invoices.',
          style: Theme.of(context)
              .textTheme
              .bodySmall
              ?.copyWith(color: cs.onSurfaceVariant),
        ),
        const SizedBox(height: 12),
        ValueListenableBuilder<TextEditingValue>(
          valueListenable: layoutController,
          builder: (_, value, __) => Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final layout in layouts)
                ChoiceChip(
                  avatar: Icon(
                    layout.$1 == 'compact'
                        ? Icons.view_compact_outlined
                        : layout.$1 == 'modern'
                            ? Icons.auto_awesome_mosaic_outlined
                            : Icons.description_outlined,
                    size: 17,
                  ),
                  label: Text(layout.$2),
                  selected: value.text == layout.$1,
                  onSelected: enabled
                      ? (selected) {
                          if (selected) layoutController.text = layout.$1;
                        }
                      : null,
                ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        ValueListenableBuilder<TextEditingValue>(
          valueListenable: colorController,
          builder: (_, value, __) => TextFormField(
            controller: colorController,
            enabled: enabled,
            textCapitalization: TextCapitalization.characters,
            maxLength: 7,
            decoration: InputDecoration(
              labelText: es ? 'Color principal' : 'Accent color',
              helperText: es
                  ? 'Formato hexadecimal, por ejemplo #2563EB'
                  : 'Hex color, for example #2563EB',
              counterText: '',
              prefixIcon: Padding(
                padding: const EdgeInsets.all(12),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    color: _parseColor(value.text),
                    shape: BoxShape.circle,
                    border: Border.all(color: cs.outlineVariant),
                  ),
                  child: const SizedBox(width: 18, height: 18),
                ),
              ),
              border: const OutlineInputBorder(),
              isDense: true,
            ),
            validator: (raw) => RegExp(r'^#[0-9A-Fa-f]{6}$')
                    .hasMatch((raw ?? '').trim())
                ? null
                : (es ? 'Introduce un color válido.' : 'Enter a valid color.'),
            onChanged: (raw) {
              final upper = raw.toUpperCase();
              if (upper != raw) {
                colorController.value = colorController.value.copyWith(
                  text: upper,
                  selection: TextSelection.collapsed(offset: upper.length),
                );
              }
            },
          ),
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 10,
          runSpacing: 8,
          children: [
            for (final value in _colors)
              Tooltip(
                key: ValueKey('invoice-accent-$value'),
                message: value,
                child: InkWell(
                  onTap: enabled ? () => colorController.text = value : null,
                  borderRadius: BorderRadius.circular(999),
                  child: Container(
                    width: 30,
                    height: 30,
                    decoration: BoxDecoration(
                      color: _parseColor(value),
                      shape: BoxShape.circle,
                      border: Border.all(color: cs.outlineVariant, width: 2),
                    ),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }
}
