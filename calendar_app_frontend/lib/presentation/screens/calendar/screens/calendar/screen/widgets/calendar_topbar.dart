import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/mobile_navigation_components.dart';

class CalendarTopBar extends StatelessWidget implements PreferredSizeWidget {
  final String title;
  final List<Tab> tabs;
  final bool showTabs;
  final ValueChanged<int>? onTabChanged;
  final List<Widget>? actions;
  final bool showWeatherToggle;
  final bool weatherIconsEnabled;
  final ValueChanged<bool>? onWeatherToggle;
  final VoidCallback? onToggleLeftPanel;
  final bool leftPanelCollapsed;

  const CalendarTopBar({
    super.key,
    required this.title,
    this.tabs = const [],
    this.showTabs = true,
    this.onTabChanged,
    this.actions,
    this.showWeatherToggle = false,
    this.weatherIconsEnabled = true,
    this.onWeatherToggle,
    this.onToggleLeftPanel,
    this.leftPanelCollapsed = false,
  });

  @override
  Size get preferredSize => showTabs && tabs.isNotEmpty
      ? const Size.fromHeight(kToolbarHeight + 48)
      : const Size.fromHeight(kToolbarHeight);

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final trailing = <Widget>[
      if (actions != null) ...actions!,
      if (onToggleLeftPanel != null)
        IconButton(
          tooltip:
              leftPanelCollapsed ? 'Expand left panel' : 'Collapse left panel',
          icon: Icon(
            leftPanelCollapsed
                ? Icons.chevron_right_rounded
                : Icons.chevron_left_rounded,
            color: cs.onSurface,
          ),
          onPressed: onToggleLeftPanel,
        ),
      if (showWeatherToggle)
        IconButton(
          tooltip:
              weatherIconsEnabled ? 'Hide weather icons' : 'Show weather icons',
          icon: Icon(
            weatherIconsEnabled ? Icons.wb_sunny_rounded : Icons.cloud_rounded,
            color: cs.primary,
          ),
          onPressed: onWeatherToggle == null
              ? null
              : () => onWeatherToggle!.call(!weatherIconsEnabled),
        ),
    ];

    return HexoraMobileAppBar(
      desktopBackgroundColor: cs.surface,
      title: title,
      actions: trailing,
      bottom: showTabs && tabs.isNotEmpty
          ? PreferredSize(
              preferredSize: const Size.fromHeight(48),
              child: HexoraMobileTabs(
                tabs: tabs,
                onTap: onTabChanged,
              ),
            )
          : null,
    );
  }
}
