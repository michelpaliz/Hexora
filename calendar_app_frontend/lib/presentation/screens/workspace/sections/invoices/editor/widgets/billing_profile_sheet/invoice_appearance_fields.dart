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
          es ? 'Diseño de documentos' : 'Document design',
          style: Theme.of(context)
              .textTheme
              .titleSmall
              ?.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        Text(
          es
              ? 'Elige el formato y el color para facturas, recibos y presupuestos.'
              : 'Choose the format and color for invoices, receipts and quotations.',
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
        const SizedBox(height: 14),
        _DocumentAppearancePreview(
          colorController: colorController,
          layoutController: layoutController,
          spanish: es,
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: cs.surfaceContainerHighest.withValues(alpha: 0.55),
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: cs.outlineVariant),
          ),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.info_outline_rounded,
                  size: 18, color: cs.onSurfaceVariant),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  es
                      ? 'Los cambios de diseño se aplicarán únicamente a los nuevos documentos y borradores. Los documentos ya emitidos o enviados conservarán su diseño original.'
                      : 'Design changes will only apply to new documents and drafts. Previously issued or sent documents will retain their original design.',
                  style: Theme.of(context)
                      .textTheme
                      .bodySmall
                      ?.copyWith(color: cs.onSurfaceVariant, height: 1.35),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _DocumentAppearancePreview extends StatefulWidget {
  const _DocumentAppearancePreview({
    required this.colorController,
    required this.layoutController,
    required this.spanish,
  });

  final TextEditingController colorController;
  final TextEditingController layoutController;
  final bool spanish;

  @override
  State<_DocumentAppearancePreview> createState() =>
      _DocumentAppearancePreviewState();
}

class _DocumentAppearancePreviewState
    extends State<_DocumentAppearancePreview> {
  String documentType = 'invoice';

  @override
  Widget build(BuildContext context) {
    final labels = widget.spanish
        ? const {'invoice': 'Factura', 'receipt': 'Recibo', 'quotation': 'Presupuesto'}
        : const {'invoice': 'Invoice', 'receipt': 'Receipt', 'quotation': 'Quotation'};

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(widget.spanish ? 'Vista previa' : 'Preview',
            style: Theme.of(context)
                .textTheme
                .labelLarge
                ?.copyWith(fontWeight: FontWeight.w700)),
        const SizedBox(height: 8),
        Wrap(
          spacing: 7,
          runSpacing: 7,
          children: labels.entries
              .map((entry) => ChoiceChip(
                    label: Text(entry.value),
                    selected: documentType == entry.key,
                    onSelected: (_) => setState(() => documentType = entry.key),
                  ))
              .toList(),
        ),
        const SizedBox(height: 10),
        AnimatedBuilder(
          animation: Listenable.merge(
              [widget.colorController, widget.layoutController]),
          builder: (context, _) {
            final raw = widget.colorController.text.trim().toUpperCase();
            final accent = RegExp(r'^#[0-9A-F]{6}$').hasMatch(raw)
                ? Color(int.parse('FF${raw.substring(1)}', radix: 16))
                : const Color(0xFF2F7D2C);
            final layout = widget.layoutController.text;
            final compact = layout == 'compact';
            final modern = layout == 'modern';
            return Container(
              height: compact ? 145 : 168,
              padding: EdgeInsets.all(compact ? 10 : 14),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(modern ? 10 : 14),
                border: Border.all(color: Theme.of(context).colorScheme.outlineVariant),
              ),
              child: Column(
                children: [
                  Container(
                    height: compact ? 28 : 36,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    decoration: BoxDecoration(
                      color: modern ? accent.withValues(alpha: 0.08) : Colors.transparent,
                      border: Border(left: BorderSide(color: accent, width: modern ? 5 : 2)),
                    ),
                    child: Row(
                      children: [
                        Container(width: 24, height: 18, color: accent.withValues(alpha: 0.18)),
                        const Spacer(),
                        Text(labels[documentType]!.toUpperCase(),
                            style: TextStyle(color: accent, fontSize: compact ? 10 : 12,
                                fontWeight: FontWeight.w800)),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(children: [
                    Expanded(child: _previewBlock(accent.withValues(alpha: 0.08), compact ? 34 : 42)),
                    const SizedBox(width: 8),
                    Expanded(child: _previewBlock(accent.withValues(alpha: 0.08), compact ? 34 : 42)),
                  ]),
                  const SizedBox(height: 9),
                  Container(height: compact ? 18 : 23, color: modern ? accent : const Color(0xFFF1F3F5)),
                  const SizedBox(height: 5),
                  ...List.generate(compact ? 2 : 3, (_) => Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Container(height: 5, color: const Color(0xFFE5E7EB)),
                  )),
                ],
              ),
            );
          },
        ),
      ],
    );
  }

  Widget _previewBlock(Color color, double height) => Container(
        height: height,
        decoration: BoxDecoration(
          color: color,
          borderRadius: BorderRadius.circular(7),
          border: Border.all(color: const Color(0xFFE5E7EB)),
        ),
      );
}
