import 'package:flutter/material.dart';
import 'package:hexora/services/invoicing/billing_profile_api.dart';

import 'document_design_preview.dart';

export 'document_design_preview.dart'
    show DocumentPreviewIssuer, DocumentDesignPreview, DocumentPreviewKind;

/// Available width from which the design controls and the document preview
/// sit side by side (about 40% / 60%). Below it they stack vertically.
const double kDocumentDesignTwoColumnMinWidth = 720;

/// Document design settings: optional logo block, design style, accent color,
/// a live A4 preview and the historical-documents notice.
///
/// Lays out in two columns when there is room and stacks on narrow widths.
class InvoiceAppearanceFields extends StatelessWidget {
  final String groupId;
  final BillingProfileApi previewApi;
  final TextEditingController colorController;
  final TextEditingController layoutController;
  final TextEditingController? fontController;
  final TextEditingController? sizeController;
  final bool enabled;

  /// Logo configuration shown first in the controls column.
  final Widget? logo;

  /// Business details for the sample document.
  final DocumentPreviewIssuer issuer;

  const InvoiceAppearanceFields({
    super.key,
    required this.groupId,
    required this.previewApi,
    required this.colorController,
    required this.layoutController,
    this.fontController,
    this.sizeController,
    this.enabled = true,
    this.logo,
    this.issuer = const DocumentPreviewIssuer(),
  });

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;

    final header = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          es ? 'Diseño de documentos' : 'Document design',
          style: textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        Text(
          es
              ? 'Elige el formato, color, tipografía y tamaño del texto para facturas, recibos y presupuestos.'
              : 'Choose the format, color, font and text size for invoices, receipts and quotations.',
          style: textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
        ),
      ],
    );

    final controls = <Widget>[
      if (logo != null) ...[logo!, const SizedBox(height: 18)],
      header,
      const SizedBox(height: 12),
      DocumentStyleSelector(
        controller: layoutController,
        enabled: enabled,
      ),
      const SizedBox(height: 16),
      DocumentAccentColorField(
        controller: colorController,
        enabled: enabled,
      ),
      if (fontController != null) ...[
        const SizedBox(height: 16),
        ValueListenableBuilder<TextEditingValue>(valueListenable: fontController!,
          builder: (context, value, _) => DropdownButtonFormField<String>(
            key: ValueKey('document-font-${value.text}'),
            initialValue: value.text,
            isExpanded: true,
            decoration: InputDecoration(labelText: es ? 'Tipografía' : 'Font'),
            items: [for (final font in const ['Inter', 'Lato', 'DejaVu Serif'])
              DropdownMenuItem(value: font, child: Text(font, style: TextStyle(fontFamily: font)))],
            onChanged: !enabled ? null : (font) { if (font != null) fontController!.text = font; },
          )),
      ],
      if (sizeController != null) ...[
        const SizedBox(height: 16),
        ValueListenableBuilder<TextEditingValue>(valueListenable: sizeController!,
          builder: (context, value, _) => DropdownButtonFormField<double>(
            key: ValueKey('document-text-size-${value.text}'),
            initialValue: double.tryParse(value.text) ?? 1,
            isExpanded: true,
            decoration: InputDecoration(labelText: es ? 'Tamaño del texto' : 'Text size',
              helperText: es ? 'Los tamaños mayores pueden añadir páginas.' : 'Larger text may add pages.'),
            items: [for (final size in const [0.9, 1.0, 1.1, 1.2])
              DropdownMenuItem(value: size, child: Text('${(size * 100).round()}%'))],
            onChanged: !enabled ? null : (size) { if (size != null) sizeController!.text = size.toString(); },
          )),
      ],
    ];

    return LayoutBuilder(
      builder: (context, constraints) {
        final twoColumns =
            constraints.maxWidth >= kDocumentDesignTwoColumnMinWidth;
        if (!twoColumns) {
          return Column(
            key: const ValueKey('document-design-stacked'),
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              ...controls,
              const SizedBox(height: 16),
              _PreviewSurface(
                child: DocumentDesignPreview(
                  groupId: groupId,
                  previewApi: previewApi,
                  colorController: colorController,
                  layoutController: layoutController,
                  fontController: fontController,
                  sizeController: sizeController,
                  issuer: issuer,
                  maxPageHeight: 560,
                ),
              ),
              const SizedBox(height: 12),
              const DocumentDesignNotice(),
            ],
          );
        }
        return Row(
          key: const ValueKey('document-design-two-columns'),
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            SizedBox(
              width: ((constraints.maxWidth - 20) * .4).clamp(0, 420),
              child: Column(
                key: const ValueKey('document-design-controls'),
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  ...controls,
                  const SizedBox(height: 16),
                  const DocumentDesignNotice(),
                ],
              ),
            ),
            const SizedBox(width: 20),
            Expanded(
              child: _PreviewSurface(
                child: DocumentDesignPreview(
                  groupId: groupId,
                  previewApi: previewApi,
                  colorController: colorController,
                  layoutController: layoutController,
                  fontController: fontController,
                  sizeController: sizeController,
                  issuer: issuer,
                  maxPageHeight: 620,
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

/// Soft-blue backdrop that sets the white page apart from the white card.
class _PreviewSurface extends StatelessWidget {
  const _PreviewSurface({required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final isLight = Theme.of(context).brightness == Brightness.light;
    return Container(
      padding: const EdgeInsets.fromLTRB(12, 6, 12, 12),
      decoration: BoxDecoration(
        color: isLight
            ? Color.alphaBlend(cs.primary.withValues(alpha: 0.05), cs.surface)
            : cs.surfaceContainerHighest.withValues(alpha: 0.35),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: cs.outlineVariant.withValues(alpha: 0.6)),
      ),
      child: child,
    );
  }
}

/// Clásico / Moderno / Compacto selector. The selected option uses a soft-blue
/// fill with primary-blue text and icon; all options share one size.
class DocumentStyleSelector extends StatelessWidget {
  const DocumentStyleSelector({
    super.key,
    required this.controller,
    this.enabled = true,
  });

  final TextEditingController controller;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final layouts = [
      ('classic', es ? 'Clásico' : 'Classic', Icons.description_outlined),
      ('modern', es ? 'Moderno' : 'Modern', Icons.auto_awesome_mosaic_outlined),
      ('compact', es ? 'Compacto' : 'Compact', Icons.view_compact_outlined),
    ];
    final selectedFill =
        Color.alphaBlend(cs.primary.withValues(alpha: 0.10), cs.surface);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          es ? 'Estilo' : 'Style',
          style: textTheme.labelMedium?.copyWith(
            fontWeight: FontWeight.w700,
            color: cs.onSurfaceVariant,
          ),
        ),
        const SizedBox(height: 6),
        LayoutBuilder(
          builder: (context, constraints) {
            // Very narrow: icon above the label so names never truncate.
            final stacked = constraints.maxWidth < 300;
            return ValueListenableBuilder<TextEditingValue>(
              valueListenable: controller,
              builder: (_, value, __) => Row(
                children: [
                  for (final (i, layout) in layouts.indexed) ...[
                    if (i > 0) const SizedBox(width: 8),
                    Expanded(
                      child: _StyleOption(
                        key: ValueKey('document-style-${layout.$1}'),
                        label: layout.$2,
                        icon: layout.$3,
                        selected: value.text == layout.$1,
                        stacked: stacked,
                        selectedFill: selectedFill,
                        onTap:
                            enabled ? () => controller.text = layout.$1 : null,
                      ),
                    ),
                  ],
                ],
              ),
            );
          },
        ),
      ],
    );
  }
}

class _StyleOption extends StatelessWidget {
  const _StyleOption({
    super.key,
    required this.label,
    required this.icon,
    required this.selected,
    required this.stacked,
    required this.selectedFill,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final bool stacked;
  final Color selectedFill;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final foreground = selected ? cs.primary : cs.onSurfaceVariant;
    final labelText = Text(
      label,
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      textAlign: TextAlign.center,
      style: Theme.of(context).textTheme.labelLarge?.copyWith(
            color: foreground,
            fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
          ),
    );
    final iconWidget = Icon(
      selected ? Icons.check_circle_rounded : icon,
      size: 17,
      color: foreground,
    );
    return Semantics(
      button: true,
      selected: selected,
      enabled: onTap != null,
      child: Material(
        color: selected ? selectedFill : cs.surface,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(10),
          side: BorderSide(
            color: selected
                ? cs.primary
                : cs.outlineVariant.withValues(alpha: 0.9),
            width: selected ? 1.5 : 1,
          ),
        ),
        child: InkWell(
          borderRadius: BorderRadius.circular(10),
          onTap: onTap,
          child: SizedBox(
            height: stacked ? 56 : 44,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 6),
              child: stacked
                  ? Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        iconWidget,
                        const SizedBox(height: 3),
                        labelText
                      ],
                    )
                  : Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        iconWidget,
                        const SizedBox(width: 6),
                        Flexible(child: labelText),
                      ],
                    ),
            ),
          ),
        ),
      ),
    );
  }
}

/// HEX accent color input with the swatch inside the field and the preset
/// colors directly below it.
class DocumentAccentColorField extends StatelessWidget {
  const DocumentAccentColorField({
    super.key,
    required this.controller,
    this.enabled = true,
  });

  final TextEditingController controller;
  final bool enabled;

  static const presets = [
    '#2F7D2C',
    '#2563EB',
    '#7C3AED',
    '#C2410C',
    '#BE123C',
    '#334155',
  ];

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    return ValueListenableBuilder<TextEditingValue>(
      valueListenable: controller,
      builder: (_, value, __) {
        final current = value.text.trim().toUpperCase();
        final swatch = parseDocumentAccent(current);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 260),
              child: TextFormField(
                key: const ValueKey('document-accent-input'),
                controller: controller,
                enabled: enabled,
                textCapitalization: TextCapitalization.characters,
                maxLength: 7,
                decoration: InputDecoration(
                  labelText: es ? 'Color principal' : 'Accent color',
                  helperText: es
                      ? 'Hexadecimal, p. ej. #2563EB'
                      : 'Hex color, e.g. #2563EB',
                  counterText: '',
                  prefixIcon: Padding(
                    padding: const EdgeInsets.all(12),
                    child: DecoratedBox(
                      decoration: BoxDecoration(
                        color: swatch ?? cs.surface,
                        shape: BoxShape.circle,
                        border: Border.all(color: cs.outlineVariant),
                      ),
                      child: SizedBox(
                        width: 18,
                        height: 18,
                        child: swatch == null
                            ? Icon(Icons.question_mark_rounded,
                                size: 12, color: cs.onSurfaceVariant)
                            : null,
                      ),
                    ),
                  ),
                  border: const OutlineInputBorder(),
                  isDense: true,
                ),
                validator: (raw) => parseDocumentAccent(raw ?? '') != null
                    ? null
                    : (es
                        ? 'Introduce un color válido.'
                        : 'Enter a valid color.'),
                onChanged: (raw) {
                  final upper = raw.toUpperCase();
                  if (upper != raw) {
                    controller.value = controller.value.copyWith(
                      text: upper,
                      selection: TextSelection.collapsed(offset: upper.length),
                    );
                  }
                },
              ),
            ),
            const SizedBox(height: 8),
            Wrap(
              spacing: 4,
              runSpacing: 4,
              children: [
                for (final preset in presets)
                  _PresetSwatch(
                    key: ValueKey('invoice-accent-$preset'),
                    hex: preset,
                    selected: current == preset,
                    onTap: enabled ? () => controller.text = preset : null,
                  ),
              ],
            ),
          ],
        );
      },
    );
  }
}

class _PresetSwatch extends StatelessWidget {
  const _PresetSwatch({
    super.key,
    required this.hex,
    required this.selected,
    required this.onTap,
  });

  final String hex;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final color = parseDocumentAccent(hex)!;
    final checkColor =
        ThemeData.estimateBrightnessForColor(color) == Brightness.dark
            ? Colors.white
            : Colors.black87;
    return Tooltip(
      message: hex,
      child: Semantics(
        button: true,
        selected: selected,
        label: hex,
        child: InkWell(
          onTap: onTap,
          customBorder: const CircleBorder(),
          child: SizedBox(
            width: 40,
            height: 40,
            child: Center(
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 150),
                width: 30,
                height: 30,
                decoration: BoxDecoration(
                  color: color,
                  shape: BoxShape.circle,
                  border: Border.all(
                    color: selected ? cs.primary : cs.outlineVariant,
                    width: 2,
                  ),
                  boxShadow: selected
                      ? [
                          BoxShadow(
                            color: cs.primary.withValues(alpha: 0.30),
                            blurRadius: 0,
                            spreadRadius: 2,
                          ),
                        ]
                      : null,
                ),
                child: selected
                    ? Icon(
                        Icons.check_rounded,
                        key: ValueKey('invoice-accent-check-$hex'),
                        size: 18,
                        color: checkColor,
                      )
                    : null,
              ),
            ),
          ),
        ),
      ),
    );
  }
}

/// Explains that design changes never alter issued or sent documents.
class DocumentDesignNotice extends StatelessWidget {
  const DocumentDesignNotice({super.key});

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    final cs = Theme.of(context).colorScheme;
    return Container(
      key: const ValueKey('document-design-notice'),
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
    );
  }
}
