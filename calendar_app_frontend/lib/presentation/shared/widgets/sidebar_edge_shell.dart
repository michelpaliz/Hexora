import 'package:flutter/material.dart';
import 'package:hexora/navigation/shell/global_navigation_collapse_scope.dart';
import 'package:hexora/navigation/shell/hexora_nav_components.dart';
import 'package:hexora/presentation/shared/widgets/secondary_sidebar_header.dart';
import 'package:hexora/presentation/utils/logo/hexora_brand.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/themes/navigation_tokens.dart';
import 'package:hexora/theme/themes/theme_variant.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';

abstract final class SidebarEdgeGeometry {
  /// Matches the Chrome-style workspace tab strip.
  static const double globalRestoreHeaderHeight = 36;
}

typedef SidebarFooterBuilder = Widget Function(
  BuildContext context,
  bool collapsed,
);

typedef SidebarHeaderBuilder = Widget Function(
  BuildContext context,
  bool collapsed,
);

/// Aligns contextual module sidebars beneath the primary sidebar controls.
/// The primary module sidebar sits outside this scope, so only secondary
/// navigation receives the inset.
class SecondarySidebarTopInsetScope extends InheritedWidget {
  const SecondarySidebarTopInsetScope({
    super.key,
    required this.topInset,
    this.title,
    this.icon,
    required super.child,
  });

  final double topInset;
  final String? title;
  final IconData? icon;

  static SecondarySidebarTopInsetScope? maybeOf(BuildContext context) => context
      .dependOnInheritedWidgetOfExactType<SecondarySidebarTopInsetScope>();

  @override
  bool updateShouldNotify(SecondarySidebarTopInsetScope oldWidget) =>
      oldWidget.topInset != topInset ||
      oldWidget.title != title ||
      oldWidget.icon != icon;
}

/// Publishes one workspace-level header to every shared module sidebar.
class SidebarHeaderScope extends InheritedWidget {
  const SidebarHeaderScope({
    super.key,
    required this.builder,
    this.enabled = true,
    this.integratesCollapseToggle = false,
    required super.child,
  });

  final SidebarHeaderBuilder builder;
  final bool enabled;
  final bool integratesCollapseToggle;

  static SidebarHeaderScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<SidebarHeaderScope>();

  @override
  bool updateShouldNotify(SidebarHeaderScope oldWidget) =>
      oldWidget.builder != builder ||
      oldWidget.enabled != enabled ||
      oldWidget.integratesCollapseToggle != integratesCollapseToggle;
}

/// Combines the workspace module selector and sidebar density control into one
/// compact navigation surface while keeping both actions independently usable.
class SidebarNavigationHeaderControl extends StatelessWidget {
  const SidebarNavigationHeaderControl({
    super.key,
    required this.collapsed,
    required this.onToggle,
    required this.primaryAction,
    this.expandTooltip,
    this.collapseTooltip,
    this.toggleKey,
  });

  final bool collapsed;
  final VoidCallback? onToggle;
  final Widget primaryAction;
  final String? expandTooltip;
  final String? collapseTooltip;
  final Key? toggleKey;

  static const double primaryHeight =
      NavigationTokens.workspaceNavigationHeight;
  static const double secondaryHeight = 32;
  static const double dividerHeight = 1;
  static const double height = primaryHeight + dividerHeight + secondaryHeight;

  @override
  Widget build(BuildContext context) {
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final tooltip = collapsed
        ? expandTooltip ?? (isEs ? 'Expandir menú' : 'Expand menu')
        : collapseTooltip ?? (isEs ? 'Compactar menú' : 'Collapse menu');
    // This combined control is intentionally navy even in neutral-light
    // navigation. Resolve its foreground from the same fixed color pair.
    const foreground = HexoraGlobalNavColors.foreground;
    final mutedForeground = foreground.withValues(alpha: .76);

    return Padding(
      padding: EdgeInsetsDirectional.symmetric(horizontal: collapsed ? 4 : 8),
      child: DecoratedBox(
        key: const ValueKey('sidebar-navigation-header-control'),
        decoration: BoxDecoration(
          color: HexoraGlobalNavColors.background,
          borderRadius: BorderRadius.circular(NavigationTokens.radius),
        ),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(NavigationTokens.radius),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SizedBox(height: primaryHeight, child: primaryAction),
              Divider(
                height: dividerHeight,
                thickness: dividerHeight,
                color: foreground.withValues(alpha: .14),
              ),
              SizedBox(
                height: secondaryHeight,
                child: Tooltip(
                  message: tooltip,
                  child: Semantics(
                    button: true,
                    label: tooltip,
                    child: Material(
                      color: Colors.transparent,
                      child: InkWell(
                        key: toggleKey,
                        onTap: onToggle,
                        hoverColor: foreground.withValues(alpha: .07),
                        focusColor: foreground.withValues(alpha: .10),
                        highlightColor: foreground.withValues(alpha: .10),
                        splashColor: foreground.withValues(alpha: .14),
                        child: collapsed
                            ? Center(
                                child: Icon(
                                  LucideIcons.panelLeftOpen,
                                  size: 18,
                                  color: mutedForeground,
                                ),
                              )
                            : Padding(
                                padding: const EdgeInsetsDirectional.symmetric(
                                  horizontal: 12,
                                ),
                                child: Row(
                                  children: [
                                    Icon(
                                      LucideIcons.panelLeftClose,
                                      size: 18,
                                      color: mutedForeground,
                                    ),
                                    const SizedBox(width: 10),
                                    Flexible(
                                      child: Text(
                                        isEs
                                            ? 'Compactar menú'
                                            : 'Collapse menu',
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                        style: NavigationTokens.label(context)
                                            .copyWith(
                                          color: mutedForeground,
                                          fontWeight: FontWeight.w500,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

/// Publishes one workspace-level footer to every shared module sidebar.
class SidebarFooterScope extends InheritedWidget {
  const SidebarFooterScope({
    super.key,
    required this.builder,
    required super.child,
  });

  final SidebarFooterBuilder builder;

  static SidebarFooterScope? maybeOf(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<SidebarFooterScope>();

  @override
  bool updateShouldNotify(SidebarFooterScope oldWidget) =>
      oldWidget.builder != builder;
}

/// Full-height sidebar with a fixed, in-bounds navigation toggle footer.
class SidebarEdgeShell extends StatelessWidget {
  const SidebarEdgeShell({
    super.key,
    required this.collapsed,
    required this.onToggle,
    required this.child,
    this.showHandle = true,
    this.backgroundColor = AppColors.dashboardTopBar,
    this.expandTooltip,
    this.collapseTooltip,
    this.toggleKey,
    this.headerTitle,
    this.collapseInHeader = false,
    this.inheritWorkspaceNavigation = true,
  });

  final bool collapsed;
  final VoidCallback? onToggle;
  final Widget child;
  final bool showHandle;
  final Color backgroundColor;
  final String? expandTooltip;
  final String? collapseTooltip;
  final Key? toggleKey;
  final String? headerTitle;
  final bool collapseInHeader;

  /// Nested filter menus own only their local navigation, not workspace chrome.
  final bool inheritWorkspaceNavigation;

  @override
  Widget build(BuildContext context) {
    final globalNavigation = inheritWorkspaceNavigation
        ? GlobalNavigationCollapseScope.maybeOf(context)
        : null;
    final expansion = globalNavigation?.expansion;
    if (expansion == null) {
      return _buildShell(context, globalNavigation, 1);
    }
    if (!TickerMode.of(context)) {
      return _buildShell(
        context,
        globalNavigation,
        globalNavigation!.collapsed ? 0 : 1,
      );
    }
    return AnimatedBuilder(
      animation: expansion,
      builder: (context, _) =>
          _buildShell(context, globalNavigation, expansion.value),
    );
  }

  Widget _buildShell(
    BuildContext context,
    GlobalNavigationCollapseScope? globalNavigation,
    double globalExpansion,
  ) {
    return LayoutBuilder(builder: (context, constraints) {
      final theme = Theme.of(context);
      final neutralLight =
          theme.extension<HexoraThemeVariant>()?.neutralLight == true;
      // Module sidebars historically defaulted to the navy dashboard surface.
      // In the neutral light variant, make that default follow the primary
      // sidebar surface while preserving explicitly supplied colors.
      final shellBackground =
          neutralLight && backgroundColor == AppColors.dashboardTopBar
              ? theme.colorScheme.surface
              : backgroundColor;
      final footerScope = inheritWorkspaceNavigation
          ? SidebarFooterScope.maybeOf(context)
          : null;
      final footer = footerScope?.builder(context, collapsed);
      final sidebarHeaderScope = inheritWorkspaceNavigation
          ? SidebarHeaderScope.maybeOf(context)
          : null;
      final rawSidebarHeader = sidebarHeaderScope?.enabled == true
          ? sidebarHeaderScope!.builder(context, collapsed)
          : null;
      final integratesCollapseToggle = rawSidebarHeader != null &&
          sidebarHeaderScope!.integratesCollapseToggle &&
          showHandle &&
          onToggle != null;
      final sidebarHeader = integratesCollapseToggle
          ? SidebarNavigationHeaderControl(
              collapsed: collapsed,
              onToggle: onToggle,
              primaryAction: rawSidebarHeader,
              expandTooltip: expandTooltip,
              collapseTooltip: collapseTooltip,
              toggleKey: toggleKey,
            )
          : rawSidebarHeader;
      final globalHeaderExtent =
          SidebarEdgeGeometry.globalRestoreHeaderHeight * (1 - globalExpansion);
      final showGlobalRestoreHeader =
          globalNavigation != null && globalHeaderExtent > 0.01;
      final restoreHeaderVisible =
          globalNavigation?.collapsed == true && globalExpansion <= 0.001;
      final showHeader = !collapsed &&
          onToggle != null &&
          showHandle &&
          (headerTitle ?? '').trim().isNotEmpty;
      final secondaryHeaderExtent = showHeader ? 36.0 : 0.0;
      final contextualScope = inheritWorkspaceNavigation
          ? SecondarySidebarTopInsetScope.maybeOf(context)
          : null;
      final contextualTopInset = contextualScope?.topInset ?? 0;
      final contextualTitle = contextualScope?.title?.trim();
      final showContextualTitle = sidebarHeader == null &&
          contextualTopInset > 0 &&
          !collapsed &&
          !showHeader &&
          contextualTitle != null &&
          contextualTitle.isNotEmpty;
      // The module selector and workspace tabs share one navigation-row
      // height, keeping their top and bottom boundaries aligned.
      final accountHeaderExtent = sidebarHeader == null
          ? 0.0
          : integratesCollapseToggle
              ? SidebarNavigationHeaderControl.height
              : NavigationTokens.workspaceNavigationHeight;
      final headerExtent = globalHeaderExtent +
          accountHeaderExtent +
          secondaryHeaderExtent +
          contextualTopInset;

      return SizedBox.expand(
        child: Stack(
          clipBehavior: Clip.hardEdge,
          children: [
            Positioned.fill(
              child: ColoredBox(color: shellBackground),
            ),
            // Content fills the space above an intrinsically sized footer, so a
            // footer that grows (e.g. the account menu expanding upward) pushes
            // the content up while the footer stays pinned to the bottom.
            Positioned.fill(
              top: headerExtent,
              child: Padding(
                padding: EdgeInsets.zero,
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(
                      child: ClipRect(
                        child: AnimatedSwitcher(
                          duration: MediaQuery.disableAnimationsOf(context)
                              ? Duration.zero
                              : NavigationTokens.motion,
                          switchInCurve: Curves.easeOut,
                          switchOutCurve: Curves.easeIn,
                          layoutBuilder: (currentChild, previousChildren) =>
                              Stack(
                            fit: StackFit.expand,
                            children: [
                              ...previousChildren,
                              if (currentChild != null) currentChild,
                            ],
                          ),
                          child: KeyedSubtree(
                            key: ValueKey('sidebar-content-$collapsed'),
                            child: child,
                          ),
                        ),
                      ),
                    ),
                    if (footer != null) footer,
                    if (showHandle &&
                        onToggle != null &&
                        !integratesCollapseToggle)
                      SafeArea(
                        top: false,
                        child: SidebarCollapseToggle(
                          key: toggleKey,
                          collapsed: collapsed,
                          onPressed: onToggle,
                          expandTooltip: expandTooltip,
                          collapseTooltip: collapseTooltip,
                        ),
                      ),
                  ],
                ),
              ),
            ),
            if (showHeader)
              PositionedDirectional(
                start: 0,
                end: 0,
                top: globalHeaderExtent + accountHeaderExtent,
                height: secondaryHeaderExtent,
                child: SecondarySidebarHeader(
                  title: headerTitle!,
                  onCollapse: onToggle!,
                  showCollapseAction: false,
                ),
              ),
            if (showContextualTitle)
              PositionedDirectional(
                start: 0,
                end: 0,
                top: globalHeaderExtent +
                    accountHeaderExtent +
                    secondaryHeaderExtent,
                height: contextualTopInset,
                child: SecondarySidebarHeader(
                  title: contextualTitle,
                  icon: contextualScope?.icon,
                  emphasized: true,
                  onCollapse: () {},
                  showCollapseAction: false,
                ),
              ),
            if (sidebarHeader != null)
              PositionedDirectional(
                start: 0,
                end: 0,
                top: globalHeaderExtent,
                height: accountHeaderExtent,
                child: sidebarHeader,
              ),
            if (showGlobalRestoreHeader)
              PositionedDirectional(
                start: 0,
                end: 0,
                top: 0,
                height: globalHeaderExtent,
                child: ClipRect(
                  child: OverflowBox(
                    alignment: Alignment.topCenter,
                    minHeight: SidebarEdgeGeometry.globalRestoreHeaderHeight,
                    maxHeight: SidebarEdgeGeometry.globalRestoreHeaderHeight,
                    child: IgnorePointer(
                      ignoring: !restoreHeaderVisible,
                      child: ExcludeFocus(
                        excluding: !restoreHeaderVisible,
                        child: Opacity(
                          opacity: restoreHeaderVisible ? 1 : 0,
                          child: _HexoraGlobalNavigationRestoreHeader(
                            collapsed: collapsed,
                            onRestore: globalNavigation.onRestore,
                            label: globalNavigation.restoreLabel,
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
      );
    });
  }
}

class _HexoraGlobalNavigationRestoreHeader extends StatelessWidget {
  const _HexoraGlobalNavigationRestoreHeader({
    required this.collapsed,
    required this.onRestore,
    this.label,
  });

  final bool collapsed;
  final VoidCallback onRestore;
  final String? label;

  static const DecorationImage _brandedBackground = DecorationImage(
    image: AssetImage('assets/images/home_page/dark_bg_color.png'),
    fit: BoxFit.cover,
    alignment: Alignment.centerLeft,
    opacity: 0.22,
  );

  @override
  Widget build(BuildContext context) {
    final es = Localizations.localeOf(context).languageCode == 'es';
    const spanishTooltip = 'Mostrar menú principal';
    const englishTooltip = 'Show main navigation';
    final tooltip = es ? spanishTooltip : englishTooltip;
    final displayLabel =
        label?.trim().isNotEmpty == true ? label!.trim() : 'Hexora';
    final foreground = HexoraGlobalNavColors.foregroundFor(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        color: HexoraGlobalNavColors.backgroundFor(context),
        image: Theme.of(context).brightness == Brightness.dark
            ? _brandedBackground
            : null,
      ),
      child: Material(
        type: MaterialType.transparency,
        child: Semantics(
          button: true,
          expanded: false,
          label: tooltip,
          child: Tooltip(
            message: tooltip,
            child: InkWell(
              key: const ValueKey('global-navigation-restore-header'),
              onTap: onRestore,
              hoverColor: foreground.withValues(alpha: 0.06),
              focusColor: foreground.withValues(alpha: 0.14),
              child: Padding(
                padding: EdgeInsets.symmetric(horizontal: collapsed ? 12 : 14),
                child: Row(
                  mainAxisAlignment: collapsed
                      ? MainAxisAlignment.center
                      : MainAxisAlignment.start,
                  children: [
                    if (collapsed)
                      const HexoraBrandIcon(
                        size: 24,
                        excludeFromSemantics: true,
                      )
                    else ...[
                      Expanded(
                        child: Tooltip(
                          message: displayLabel,
                          child: Text(
                            displayLabel,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: Theme.of(context)
                                .textTheme
                                .labelLarge
                                ?.copyWith(
                                  color: foreground,
                                  fontSize: 14,
                                  fontWeight: FontWeight.w600,
                                ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Icon(
                        Icons.keyboard_arrow_down_rounded,
                        size: NavigationTokens.iconSize,
                        color: foreground.withValues(alpha: 0.72),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
