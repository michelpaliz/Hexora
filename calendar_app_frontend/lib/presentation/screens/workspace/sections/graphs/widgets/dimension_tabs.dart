import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/enum/insights_types.dart';

class DimensionTabs extends StatelessWidget {
  const DimensionTabs({
    super.key,
    required this.value,
    required this.onChanged,
  });

  final Dimension value;
  final ValueChanged<Dimension> onChanged;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;

    Widget tab(
      Dimension dimension,
      IconData icon,
      String label, {
      bool fill = false,
    }) {
      final selected = value == dimension;
      return InkWell(
        key: ValueKey('insights-dimension-${dimension.name}'),
        onTap: selected ? null : () => onChanged(dimension),
        borderRadius: BorderRadius.circular(8),
        child: Container(
          height: 38,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: selected
                ? cs.primaryContainer.withValues(alpha: .42)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(8),
            border: Border(
              bottom: BorderSide(
                color: selected ? cs.primary : Colors.transparent,
                width: 2,
              ),
            ),
          ),
          child: Row(
            mainAxisSize: fill ? MainAxisSize.max : MainAxisSize.min,
            mainAxisAlignment:
                fill ? MainAxisAlignment.center : MainAxisAlignment.start,
            children: [
              Icon(icon,
                  size: 17, color: selected ? cs.primary : cs.onSurfaceVariant),
              const SizedBox(width: 7),
              if (fill)
                Flexible(
                  child: Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          color: selected ? cs.primary : cs.onSurfaceVariant,
                          fontWeight:
                              selected ? FontWeight.w700 : FontWeight.w600,
                        ),
                  ),
                )
              else
                Text(
                  label,
                  style: Theme.of(context).textTheme.labelLarge?.copyWith(
                        color: selected ? cs.primary : cs.onSurfaceVariant,
                        fontWeight:
                            selected ? FontWeight.w700 : FontWeight.w600,
                      ),
                ),
            ],
          ),
        ),
      );
    }

    return LayoutBuilder(builder: (context, constraints) {
      final fill = constraints.hasBoundedWidth && constraints.maxWidth < 440;
      final clients = tab(
        Dimension.clients,
        Icons.people_outline_rounded,
        l.filterDimensionClients,
        fill: fill,
      );
      final services = tab(
        Dimension.services,
        Icons.home_repair_service_outlined,
        l.filterDimensionServices,
        fill: fill,
      );
      return Row(
        mainAxisSize: fill ? MainAxisSize.max : MainAxisSize.min,
        children: [
          if (fill) Expanded(child: clients) else clients,
          const SizedBox(width: 4),
          if (fill) Expanded(child: services) else services,
        ],
      );
    });
  }
}
