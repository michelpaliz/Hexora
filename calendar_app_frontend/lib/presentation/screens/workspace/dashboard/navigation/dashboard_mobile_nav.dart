import 'package:flutter/material.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/theme/themes/navigation_tokens.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:provider/provider.dart';

import '../state/group_dashboard_state.dart';
import 'dashboard_sections.dart';
import 'mobile_nav_registry.dart';

/// Compact business-dashboard navigation for mobile screens.
///
/// Destinations open the existing dashboard sections. The dashboard itself is
/// always the selected destination because pushed sections provide their own
/// navigation state when visible.
class DashboardMobileNav extends StatefulWidget {
  const DashboardMobileNav({
    super.key,
    required this.state,
  });

  final GroupDashboardState state;

  @override
  State<DashboardMobileNav> createState() => _DashboardMobileNavState();
}

class _DashboardMobileNavState extends State<DashboardMobileNav> {
  String? _loadedFor;

  @override
  Widget build(BuildContext context) {
    final state = widget.state;
    final userId = state.user?.id;
    final businessId = state.group.id;
    final loadKey = '$userId:$businessId';
    if (userId != null && _loadedFor != loadKey) {
      _loadedFor = loadKey;
      final preferences = context.read<UserPreferencesProvider>();
      Future.microtask(() async {
        await preferences.bindUser(userId);
        await preferences.loadMobileNavigation(businessId);
      }).catchError((Object error) {
        debugPrint('[DashboardMobileNav] preference load failed: $error');
      });
    }
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final activeSection = state.activeSection;
    final preferences = context.watch<UserPreferencesProvider>();
    final modules = MobileNavRegistry.visibleModules(
      preferences.mobileNavigationFor(businessId), state.canSeeAdmin,
      state.group,
    );

    void select(String section) => state.selectSection(section);

    return Material(
      color: cs.surface,
      elevation: 8,
      shadowColor: Colors.black.withValues(alpha: .08),
      child: SafeArea(
        top: false,
        child: Container(
          height: 64,
          decoration: BoxDecoration(
            border: Border(
              top: BorderSide(
                color: cs.outlineVariant.withValues(alpha: .45),
              ),
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: _DashboardNavItem(
                  icon: LucideIcons.house,
                  label: l.home,
                  selected: activeSection == Sections.home,
                  onTap: () => select(Sections.home),
                ),
              ),
              for (final module in modules)
                Expanded(
                  child: _DashboardNavItem(
                    icon: module.icon,
                    label: module.label(context),
                    tooltip: module.id == Sections.chat
                        ? l.insightsChatFabTooltip : null,
                    selected: activeSection == module.id,
                    onTap: () => select(module.id),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DashboardNavItem extends StatelessWidget {
  const _DashboardNavItem({
    required this.label,
    required this.icon,
    this.tooltip,
    this.selected = false,
    this.onTap,
  });

  final String label;
  final IconData icon;
  final String? tooltip;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final color = selected ? cs.primary : cs.onSurfaceVariant;

    return Semantics(
      button: true,
      selected: selected,
      label: label,
      child: Tooltip(
        message: tooltip ?? label,
        child: InkWell(
          onTap: onTap,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 7),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: NavigationTokens.iconSize, color: color),
                const SizedBox(height: 3),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: color,
                    fontSize: 10,
                    fontWeight: selected ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
