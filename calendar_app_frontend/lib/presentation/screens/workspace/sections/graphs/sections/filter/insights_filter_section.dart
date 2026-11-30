import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/enum/insights_types.dart';

class InsightsFiltersSection extends StatelessWidget {
  const InsightsFiltersSection({
    super.key,
    required this.preset,
    required this.onPresetChanged,
    required this.onPickCustom,
    required this.rangeText,
  });

  final RangePreset preset;
  final ValueChanged<RangePreset> onPresetChanged;
  final VoidCallback onPickCustom;
  final String rangeText;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;
    final presets = <RangePreset>[
      RangePreset.d7,
      RangePreset.d30,
      RangePreset.m3,
      RangePreset.m6,
      RangePreset.y1,
      RangePreset.custom,
    ];

    String label(RangePreset value) => switch (value) {
          RangePreset.d7 => l.dateRange7d,
          RangePreset.d30 => l.dateRange30d,
          RangePreset.m3 => l.dateRange3m,
          RangePreset.m4 => l.dateRange4m,
          RangePreset.m6 => l.dateRange6m,
          RangePreset.y1 => l.dateRange1y,
          RangePreset.ytd => l.dateRangeYTD,
          RangePreset.custom => l.dateRangeCustom,
        };

    Widget presetButton(RangePreset value) {
      final selected = preset == value;
      return SizedBox(
        height: 38,
        child: TextButton(
          key: ValueKey('insights-period-${value.name}'),
          onPressed: value == RangePreset.custom
              ? onPickCustom
              : () => onPresetChanged(value),
          style: TextButton.styleFrom(
            foregroundColor: selected ? cs.primary : cs.onSurfaceVariant,
            backgroundColor: selected
                ? cs.primaryContainer.withValues(alpha: .55)
                : Colors.transparent,
            padding: const EdgeInsets.symmetric(horizontal: 12),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
            ),
            textStyle: tt.labelMedium?.copyWith(
              fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
            ),
          ),
          child: Text(label(value), maxLines: 1),
        ),
      );
    }

    final rangeButton = SizedBox(
      height: 38,
      child: OutlinedButton(
        key: const ValueKey('insights-date-range'),
        onPressed: onPickCustom,
        style: OutlinedButton.styleFrom(
          foregroundColor: cs.onSurface,
          side: BorderSide(color: cs.outlineVariant),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          textStyle: tt.labelMedium?.copyWith(fontWeight: FontWeight.w600),
        ),
        child: Row(
          children: [
            const Icon(Icons.calendar_month_outlined, size: 17),
            const SizedBox(width: 8),
            Expanded(
              child: Text(
                rangeText,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
              ),
            ),
          ],
        ),
      ),
    );

    return Container(
      key: const ValueKey('insights-period-toolbar'),
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(12),
      ),
      child: LayoutBuilder(builder: (context, constraints) {
        final narrow = constraints.maxWidth < 820;
        final presetStrip = SingleChildScrollView(
          scrollDirection: Axis.horizontal,
          child: Row(
            children: [
              for (var i = 0; i < presets.length; i++) ...[
                if (i > 0) const SizedBox(width: 2),
                presetButton(presets[i]),
              ],
            ],
          ),
        );
        if (narrow) {
          return Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              presetStrip,
              const SizedBox(height: 8),
              rangeButton,
            ],
          );
        }
        return Row(
          children: [
            Expanded(child: presetStrip),
            const SizedBox(width: 10),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 270),
              child: rangeButton,
            ),
          ],
        );
      }),
    );
  }
}
