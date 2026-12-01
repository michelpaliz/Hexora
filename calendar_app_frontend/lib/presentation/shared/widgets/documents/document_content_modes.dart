import 'package:flutter/material.dart';
import 'package:hexora/theme/typography/typography_extension.dart';

/// Shared creation methods; document-specific actions remain in each editor.
class DocumentContentModes extends StatelessWidget {
  const DocumentContentModes(
      {super.key,
      required this.value,
      required this.onChanged,
      this.keyPrefix = 'document-content-mode'});
  final String value;
  final ValueChanged<String> onChanged;
  final String keyPrefix;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final es = Localizations.localeOf(context).languageCode == 'es';
    return Center(
        child: Wrap(
            spacing: 8,
            runSpacing: 8,
            alignment: WrapAlignment.center,
            children: [
          for (final entry in {
            'manual': 'Manual',
            'photo': es ? 'Chat IA' : 'AI chat',
            'json': 'JSON'
          }.entries)
            Semantics(
                selected: value == entry.key,
                button: true,
                child: InkWell(
                    key: ValueKey('$keyPrefix-${entry.key}'),
                    onTap: () => onChanged(entry.key),
                    borderRadius: BorderRadius.circular(10),
                    child: Container(
                      constraints: const BoxConstraints(minHeight: 44),
                      padding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 10),
                      decoration: BoxDecoration(
                          color: value == entry.key
                              ? cs.primaryContainer
                              : Colors.transparent,
                          borderRadius: BorderRadius.circular(10),
                          border: Border.all(
                              color: value == entry.key
                                  ? Colors.transparent
                                  : cs.outlineVariant.withValues(alpha: .35))),
                      child: Text(entry.value,
                          style: AppTypography.of(context).bodySmall.copyWith(
                              fontWeight: FontWeight.w700,
                              color: value == entry.key
                                  ? cs.onPrimaryContainer
                                  : cs.onSurfaceVariant)),
                    )))
        ]));
  }
}
