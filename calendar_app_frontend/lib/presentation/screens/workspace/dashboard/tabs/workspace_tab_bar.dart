import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/theme/themes/navigation_tokens.dart';
import 'package:hexora/navigation/shell/hexora_nav_components.dart';

import 'workspace_tab.dart';
import 'workspace_tab_manager.dart';

String _localizedWorkspaceTabTitle(BuildContext context, WorkspaceTab tab) {
  // Document/editor tabs own their user-facing title. Module landing tabs use
  // their stable section identity and must follow the current app locale,
  // including when restored from a session saved in another language.
  if (tab.identity.value != tab.section) return tab.title;
  final l = AppLocalizations.of(context);
  final es = Localizations.localeOf(context).languageCode == 'es';
  return switch (tab.section) {
    Sections.home => es ? 'Inicio' : 'Home',
    Sections.invoices => es ? 'Ingresos' : 'Income',
    Sections.invoiceClients =>
      es ? 'Facturas por cliente' : 'Invoices by client',
    Sections.expenses => es ? 'Gastos' : 'Expenses',
    Sections.enableBanking => es ? 'Banco' : 'Bank',
    Sections.calendar => l?.calendar ?? (es ? 'Calendario' : 'Calendar'),
    Sections.quickNotes => es ? 'Notas rápidas' : 'Quick notes',
    Sections.budgets => es ? 'Propuestas' : 'Proposals',
    Sections.businessChat => es ? 'Chat de empresa' : 'Business Chat',
    Sections.maps => es ? 'Mapa' : 'Map',
    Sections.emails => es ? 'Correos' : 'Emails',
    Sections.workers => es ? 'Trabajadores' : 'Workers',
    Sections.chat => es ? 'Asistente IA' : 'AI assistant',
    Sections.telegram => 'Telegram',
    Sections.settings => es ? 'Ajustes' : 'Settings',
    Sections.notifications =>
      l?.notifications ?? (es ? 'Notificaciones' : 'Notifications'),
    Sections.agenda => 'Agenda',
    Sections.services => es ? 'Clientes' : 'Clients',
    Sections.members => es ? 'Miembros' : 'Members',
    _ => tab.title,
  };
}

class WorkspaceTabBar extends StatefulWidget {
  const WorkspaceTabBar({
    super.key,
    required this.manager,
    required this.onClose,
  });

  final WorkspaceTabManager manager;
  final Future<void> Function(WorkspaceTab tab) onClose;

  @override
  State<WorkspaceTabBar> createState() => _WorkspaceTabBarState();
}

class _WorkspaceTabBarState extends State<WorkspaceTabBar> {
  // Flutter fades a tooltip out in 75 ms. One small frame margin is enough to
  // let its OverlayPortal detach before changing the active IndexedStack tab.
  static const _tooltipExitSettleDuration = Duration(milliseconds: 80);

  final ScrollController _scrollController = ScrollController();
  final MenuController _allTabsMenu = MenuController();
  final Map<String, double> _tabWidthCache = {};
  int _lastActivationRevision = -1;
  WorkspaceTabIdentity? _lastActiveIdentity;
  double? _lastViewportWidth;
  bool _revealScheduled = false;
  bool _hasOverflow = false;
  bool _canScrollBack = false;
  bool _canScrollForward = false;
  bool _scrollStateSyncScheduled = false;
  WorkspaceTabIdentity? _pendingActivation;
  bool _activationScheduled = false;

  @override
  void initState() {
    super.initState();
    // Scroll metrics can change while ReorderableListView is inside layout.
    // Defer the resulting setState until layout and mouse hit testing finish.
    _scrollController.addListener(_scheduleScrollStateSync);
  }

  @override
  void dispose() {
    _scrollController.removeListener(_scheduleScrollStateSync);
    _scrollController.dispose();
    super.dispose();
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    // Locale, text scale and navigation typography all affect measured width.
    _tabWidthCache.clear();
  }

  void _syncScrollState() {
    if (!_scrollController.hasClients) return;
    final position = _scrollController.position;
    final hasOverflow = position.maxScrollExtent > 0.5;
    final canScrollBack = position.pixels > 0.5;
    final canScrollForward = position.pixels < position.maxScrollExtent - 0.5;
    if (_hasOverflow == hasOverflow &&
        _canScrollBack == canScrollBack &&
        _canScrollForward == canScrollForward) {
      return;
    }
    setState(() {
      _hasOverflow = hasOverflow;
      _canScrollBack = canScrollBack;
      _canScrollForward = canScrollForward;
    });
  }

  void _scheduleScrollStateSync() {
    if (_scrollStateSyncScheduled) return;
    _scrollStateSyncScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _scrollStateSyncScheduled = false;
      if (mounted) _syncScrollState();
    });
  }

  void _scrollBy(BuildContext context, double delta) {
    if (!_scrollController.hasClients) return;
    final position = _scrollController.position;
    final target = (position.pixels + delta)
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    if ((target - position.pixels).abs() < 0.5) return;
    _scrollController.animateTo(
      target,
      duration: MediaQuery.disableAnimationsOf(context)
          ? Duration.zero
          : const Duration(milliseconds: 160),
      curve: Curves.easeOut,
    );
  }

  void _activateAfterPointerUpdate(WorkspaceTabIdentity identity) {
    // Do not mutate the active IndexedStack child from a pointer or post-frame
    // callback. Flutter's MouseTracker itself runs during the frame-finalizing
    // phase, so a post-frame activation can still recursively enter its device
    // update. A zero-delay timer runs in the next event-loop turn, after the
    // complete pointer update and frame have returned.
    _pendingActivation = identity;
    if (_activationScheduled) return;
    _activationScheduled = true;
    Timer.run(() {
      if (!mounted) {
        _activationScheduled = false;
        return;
      }
      // Tooltip overlays animate out through an OverlayPortal/LayoutBuilder.
      // Activating a different cached tab before that exit completes reparents
      // render objects while the portal is laying itself out. Wait only when a
      // tooltip was open; ordinary tab changes remain immediate.
      final dismissedTooltip = Tooltip.dismissAllToolTips();
      if (dismissedTooltip) {
        Timer(_tooltipExitSettleDuration, _commitPendingActivation);
      } else {
        _commitPendingActivation();
      }
    });
  }

  void _commitPendingActivation() {
    _activationScheduled = false;
    if (!mounted) return;
    final pending = _pendingActivation;
    _pendingActivation = null;
    if (pending != null) widget.manager.activateTab(pending);
  }

  void _handlePointerScroll(PointerScrollEvent event) {
    if (!_hasOverflow || !_scrollController.hasClients) return;
    // Native horizontal trackpad input is already handled by the horizontal
    // Scrollable. Translate only vertical wheel input so it never scrolls
    // twice on devices that report a horizontal delta.
    if (event.scrollDelta.dx.abs() > 0.1) return;
    final wheelDelta = event.scrollDelta.dy;
    if (wheelDelta.abs() < 0.1) return;
    final position = _scrollController.position;
    final target = (position.pixels + wheelDelta)
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    if ((target - position.pixels).abs() < 0.1) return;
    _scrollController.jumpTo(target);
  }

  void _keepActiveVisible(
    WorkspaceTabIdentity? active,
    int activationRevision,
  ) {
    if (active == null ||
        (activationRevision == _lastActivationRevision &&
            active == _lastActiveIdentity)) {
      return;
    }
    _lastActivationRevision = activationRevision;
    _lastActiveIdentity = active;
    _scheduleActiveReveal();
  }

  void _scheduleActiveReveal() {
    if (_revealScheduled) return;
    _revealScheduled = true;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _revealScheduled = false;
      if (!mounted) return;
      final active = widget.manager.activeIdentity;
      if (active != null) _revealTab(active);
    });
    WidgetsBinding.instance.ensureVisualUpdate();
  }

  bool _revealTab(WorkspaceTabIdentity active) {
    // Lazy horizontal lists do not reliably expose a BuildContext for a
    // distant item, so reveal it using the strip's exact tab geometry.
    if (!_scrollController.hasClients) return false;
    if (!_scrollController.position.hasContentDimensions) return false;
    final tabs = widget.manager.tabs;
    final activeIndex = tabs.indexWhere((tab) => tab.identity == active);
    if (activeIndex < 0) return true;
    final leading = tabs
        .take(activeIndex)
        .fold<double>(0, (width, tab) => width + _tabWidth(context, tab));
    final width = _tabWidth(context, tabs[activeIndex]);
    final position = _scrollController.position;
    final trailing = leading + width;
    if (position.maxScrollExtent <= 0.5 &&
        trailing > position.viewportDimension) {
      return false;
    }
    final visibleLeading = position.pixels;
    final visibleTrailing = visibleLeading + position.viewportDimension;
    // Cancel a previous activation's animation, including when the latest
    // selected tab is already visible. User scrolling never schedules this.
    if (position.isScrollingNotifier.value) {
      _scrollController.jumpTo(position.pixels);
    }
    if (leading >= visibleLeading && trailing <= visibleTrailing) return true;
    const edgeMargin = 8.0;
    final target = (leading < visibleLeading
            ? leading - edgeMargin
            : trailing - position.viewportDimension + edgeMargin)
        .clamp(position.minScrollExtent, position.maxScrollExtent)
        .toDouble();
    if (MediaQuery.disableAnimationsOf(context)) {
      _scrollController.jumpTo(target);
      return true;
    }
    _scrollController.animateTo(
      target,
      duration: const Duration(milliseconds: 240),
      curve: Curves.easeInOutCubic,
    );
    return true;
  }

  double _tabWidth(BuildContext context, WorkspaceTab tab) {
    final title = _localizedWorkspaceTabTitle(context, tab);
    final cached = _tabWidthCache[title];
    if (cached != null) return cached;
    final labelPainter = TextPainter(
      text: TextSpan(
        text: title,
        style: NavigationTokens.label(context, selected: true),
      ),
      textDirection: Directionality.of(context),
      textScaler: MediaQuery.textScalerOf(context),
      maxLines: 1,
    )..layout();
    final width = (labelPainter.width + 62).clamp(140.0, 165.0).toDouble();
    labelPainter.dispose();
    _tabWidthCache[title] = width;
    return width;
  }

  @override
  Widget build(BuildContext context) {
    final manager = widget.manager;
    final tabs = manager.tabs;
    final active = manager.activeIdentity;
    _keepActiveVisible(active, manager.activationRevision);
    _scheduleScrollStateSync();

    final locale = Localizations.localeOf(context).languageCode;
    return LayoutBuilder(
      builder: (context, constraints) {
        final tabSurface = HexoraGlobalNavColors.backgroundFor(context);
        return Material(
          key: const ValueKey('workspace-tab-bar-background'),
          // Match the surface behind the rounded outer clip so its corner
          // cut-outs cannot reveal the darker navigation canvas.
          color: tabSurface,
          child: ClipRRect(
            borderRadius: const BorderRadius.only(
              topLeft: Radius.circular(12),
              topRight: Radius.circular(12),
            ),
            child: Container(
              key: const ValueKey('workspace-tab-bar-surface'),
              height: NavigationTokens.workspaceNavigationHeight,
              decoration: BoxDecoration(
                color: tabSurface,
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(12),
                  topRight: Radius.circular(12),
                ),
              ),
              child: Row(
                children: [
                  if (tabs.isNotEmpty) ...[
                    const SizedBox(width: 4),
                    _AllTabsButton(
                      controller: _allTabsMenu,
                      manager: manager,
                      locale: locale,
                      showLabel: false,
                      onClose: widget.onClose,
                      onSelected: (identity) {
                        _allTabsMenu.close();
                        _activateAfterPointerUpdate(identity);
                      },
                    ),
                    const SizedBox(width: 2),
                  ],
                  if (_hasOverflow)
                    _TabScrollButton(
                      key: const ValueKey('workspace-tab-scroll-left'),
                      icon: Icons.chevron_left_rounded,
                      tooltip: locale == 'es'
                          ? 'Desplazar pestañas a la izquierda'
                          : 'Scroll tabs left',
                      enabled: _canScrollBack,
                      onPressed: () => _scrollBy(context, -220),
                    ),
                  Expanded(
                    child: Listener(
                      onPointerSignal: (event) {
                        if (event is PointerScrollEvent) {
                          _handlePointerScroll(event);
                        }
                      },
                      child: NotificationListener<ScrollMetricsNotification>(
                        onNotification: (notification) {
                          final width = notification.metrics.viewportDimension;
                          if (_lastViewportWidth != width) {
                            _lastViewportWidth = width;
                            _scheduleActiveReveal();
                          }
                          _scheduleScrollStateSync();
                          return false;
                        },
                        child: ScrollConfiguration(
                          behavior: const _WorkspaceTabScrollBehavior(),
                          child: ReorderableListView.builder(
                            key: const PageStorageKey<String>(
                              'workspace-tab-strip-scroll',
                            ),
                            scrollController: _scrollController,
                            scrollDirection: Axis.horizontal,
                            physics: const ClampingScrollPhysics(),
                            padding: EdgeInsets.zero,
                            buildDefaultDragHandles: false,
                            proxyDecorator: (child, _, animation) =>
                                AnimatedBuilder(
                              animation: animation,
                              child: child,
                              builder: (context, child) => Transform.scale(
                                scale: 1 + (animation.value * 0.015),
                                child: Material(
                                  color: Colors.transparent,
                                  elevation: 0,
                                  child: child,
                                ),
                              ),
                            ),
                            onReorder: (oldIndex, newIndex) {
                              // ReorderableListView reports the insertion point
                              // before removing the dragged item.
                              if (newIndex > oldIndex) newIndex -= 1;
                              manager.reorderTab(
                                tabs[oldIndex].identity,
                                newIndex,
                              );
                            },
                            itemCount: tabs.length,
                            itemExtentBuilder: (index, _) =>
                                _tabWidth(context, tabs[index]),
                            itemBuilder: (context, index) {
                              final tab = tabs[index];
                              // Preserve readable names as tabs accumulate;
                              // the existing strip scrolls instead of squeezing.
                              // Icon (18), close target (24), compact gaps and
                              // the curved shoulders. Keep ordinary tabs dense;
                              // longer titles truncate rather than stretching
                              // the whole strip.
                              final tabWidth = _tabWidth(context, tab);
                              return KeyedSubtree(
                                key: ValueKey(
                                  'workspace-tab-item-${tab.identity.value}',
                                ),
                                child: ReorderableDragStartListener(
                                  index: index,
                                  child: _WorkspaceTabButton(
                                    key: ValueKey(
                                      'workspace-tab-${tab.identity.value}',
                                    ),
                                    tab: tab,
                                    active: active == tab.identity,
                                    showSeparator: index < tabs.length - 1 &&
                                        active != tab.identity &&
                                        active != tabs[index + 1].identity,
                                    dirty: manager.isDirty(tab.identity),
                                    width: tabWidth,
                                    onActivate: () =>
                                        _activateAfterPointerUpdate(
                                            tab.identity),
                                    onClose: () => widget.onClose(tab),
                                  ),
                                ),
                              );
                            },
                          ),
                        ),
                      ),
                    ),
                  ),
                  if (_hasOverflow)
                    _TabScrollButton(
                      key: const ValueKey('workspace-tab-scroll-right'),
                      icon: Icons.chevron_right_rounded,
                      tooltip: locale == 'es'
                          ? 'Desplazar pestañas a la derecha'
                          : 'Scroll tabs right',
                      enabled: _canScrollForward,
                      onPressed: () => _scrollBy(context, 220),
                    ),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

class _WorkspaceTabScrollBehavior extends MaterialScrollBehavior {
  const _WorkspaceTabScrollBehavior();

  @override
  Set<PointerDeviceKind> get dragDevices => {
        PointerDeviceKind.touch,
        PointerDeviceKind.mouse,
        PointerDeviceKind.trackpad,
        PointerDeviceKind.stylus,
        PointerDeviceKind.unknown,
      };
}

class _TabScrollButton extends StatelessWidget {
  const _TabScrollButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.enabled,
    required this.onPressed,
  });

  final IconData icon;
  final String tooltip;
  final bool enabled;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    final foreground = HexoraGlobalNavColors.foregroundFor(context);
    return Tooltip(
      message: tooltip,
      child: IconButton(
        onPressed: enabled ? onPressed : null,
        icon: Icon(icon, size: NavigationTokens.iconSize),
        color: foreground,
        disabledColor: foreground.withValues(alpha: 0.35),
        splashRadius: 14,
        padding: EdgeInsets.zero,
        constraints: const BoxConstraints.tightFor(width: 26, height: 34),
      ),
    );
  }
}

class _WorkspaceTabButton extends StatefulWidget {
  const _WorkspaceTabButton({
    super.key,
    required this.tab,
    required this.active,
    required this.showSeparator,
    required this.dirty,
    required this.width,
    required this.onActivate,
    required this.onClose,
  });

  final WorkspaceTab tab;
  final bool active;
  final bool showSeparator;
  final bool dirty;
  final double width;
  final VoidCallback onActivate;
  final VoidCallback onClose;

  @override
  State<_WorkspaceTabButton> createState() => _WorkspaceTabButtonState();
}

class _WorkspaceTabButtonState extends State<_WorkspaceTabButton> {
  bool _hovered = false;
  bool _focused = false;

  void _handlePointerDown(PointerDownEvent event) {
    // Middle-click closes a tab, matching desktop browser behaviour.
    if (event.kind == PointerDeviceKind.mouse &&
        (event.buttons & kMiddleMouseButton) != 0) {
      widget.onClose();
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final title = _localizedWorkspaceTabTitle(context, widget.tab);
    final showClose = widget.active || _hovered || _focused;
    final tabForeground = HexoraGlobalNavColors.foregroundFor(context);
    final tabSurface = HexoraGlobalNavColors.backgroundFor(context);

    // The active surface reaches the workspace edge without an underline.
    final Color background;
    if (widget.active) {
      background = Theme.of(context).scaffoldBackgroundColor;
    } else if (_hovered || _focused) {
      background = Color.alphaBlend(
        cs.primary.withValues(alpha: 0.06),
        tabSurface,
      );
    } else {
      background = tabSurface;
    }

    return Listener(
      onPointerDown: _handlePointerDown,
      child: MouseRegion(
        cursor: SystemMouseCursors.grab,
        onEnter: (_) => setState(() => _hovered = true),
        onExit: (_) => setState(() => _hovered = false),
        child: Focus(
          onFocusChange: (focused) => setState(() => _focused = focused),
          child: Tooltip(
            message: title,
            waitDuration: const Duration(milliseconds: 500),
            child: Semantics(
              selected: widget.active,
              button: true,
              label: title,
              child: ClipPath(
                clipper: const _ChromeWorkspaceTabClipper(),
                child: Material(
                  color: background,
                  child: InkWell(
                    onTap: widget.onActivate,
                    child: SizedBox(
                      width: widget.width,
                      child: Stack(
                        alignment: Alignment.center,
                        children: [
                          Padding(
                            padding: const EdgeInsets.fromLTRB(14, 7, 10, 0),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Icon(
                                  widget.tab.icon,
                                  size: NavigationTokens.iconSize,
                                  color: widget.active
                                      ? cs.primary
                                      : tabForeground,
                                ),
                                const SizedBox(width: 6),
                                Flexible(
                                  fit: FlexFit.loose,
                                  child: Text(
                                    title,
                                    maxLines: 1,
                                    softWrap: false,
                                    overflow: TextOverflow.ellipsis,
                                    style: NavigationTokens.label(
                                      context,
                                      selected: widget.active,
                                    ).copyWith(
                                      fontWeight: FontWeight.w500,
                                      color: widget.active
                                          ? cs.primary
                                          : tabForeground,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 4),
                                if (widget.dirty && !showClose)
                                  Icon(Icons.circle, size: 7, color: cs.primary)
                                else
                                  SizedBox(
                                    width: 24,
                                    height: 24,
                                    child: showClose
                                        ? IconButton(
                                            padding: EdgeInsets.zero,
                                            splashRadius: 11,
                                            iconSize: 14,
                                            color: widget.active
                                                ? cs.onSurfaceVariant
                                                : tabForeground,
                                            visualDensity:
                                                VisualDensity.compact,
                                            tooltip: MaterialLocalizations.of(
                                                    context)
                                                .closeButtonTooltip,
                                            icon: const Icon(
                                                Icons.close_rounded,
                                                size: 14),
                                            onPressed: widget.onClose,
                                          )
                                        : null,
                                  ),
                              ],
                            ),
                          ),
                          if (widget.showSeparator && !_hovered && !_focused)
                            PositionedDirectional(
                              end: 1,
                              top: 14,
                              bottom: 10,
                              width: 1,
                              child: IgnorePointer(
                                child: ColoredBox(
                                  color:
                                      cs.outlineVariant.withValues(alpha: .5),
                                ),
                              ),
                            ),
                          if (_focused)
                            Positioned.fill(
                              child: IgnorePointer(
                                child: CustomPaint(
                                  painter: _ChromeWorkspaceTabFocusPainter(
                                    color: cs.primary,
                                  ),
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
        ),
      ),
    );
  }
}

class _ChromeWorkspaceTabClipper extends CustomClipper<Path> {
  const _ChromeWorkspaceTabClipper();

  static Path pathFor(Size size) {
    final width = size.width;
    final height = size.height;
    // A small navigation strip stays visible above each tab. The lower shoulders
    // curve out into the workspace, giving the active tab an open base.
    const shoulder = 1.0;
    const topRadius = 10.0;
    const bottomRadius = 5.0;
    const top = 6.0;

    return Path()
      ..moveTo(0, height)
      ..quadraticBezierTo(shoulder, height, shoulder, height - bottomRadius)
      ..lineTo(shoulder, top + topRadius)
      ..quadraticBezierTo(shoulder, top, shoulder + topRadius, top)
      ..lineTo(width - shoulder - topRadius, top)
      ..quadraticBezierTo(
          width - shoulder, top, width - shoulder, top + topRadius)
      ..lineTo(width - shoulder, height - bottomRadius)
      ..quadraticBezierTo(width - shoulder, height, width, height)
      ..close();
  }

  @override
  Path getClip(Size size) => pathFor(size);

  @override
  bool shouldReclip(covariant _ChromeWorkspaceTabClipper oldClipper) => false;
}

class _ChromeWorkspaceTabFocusPainter extends CustomPainter {
  const _ChromeWorkspaceTabFocusPainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.drawPath(
      _ChromeWorkspaceTabClipper.pathFor(size),
      Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.5
        ..color = color,
    );
  }

  @override
  bool shouldRepaint(covariant _ChromeWorkspaceTabFocusPainter oldDelegate) =>
      color != oldDelegate.color;
}

class _AllTabsButton extends StatelessWidget {
  const _AllTabsButton({
    required this.controller,
    required this.manager,
    required this.locale,
    this.showLabel = false,
    required this.onClose,
    required this.onSelected,
  });

  final MenuController controller;
  final WorkspaceTabManager manager;
  final String locale;
  final bool showLabel;
  final Future<void> Function(WorkspaceTab tab) onClose;
  final ValueChanged<WorkspaceTabIdentity> onSelected;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final lightTheme = Theme.of(context).brightness != Brightness.dark;
    final buttonForeground = HexoraGlobalNavColors.foregroundFor(context);
    final viewport = MediaQuery.sizeOf(context);
    final width = (viewport.width - 16).clamp(1.0, 340.0).toDouble();
    final maxHeight = (viewport.height * 0.68).clamp(180.0, 560.0).toDouble();
    final tooltip = locale == 'es' ? 'Todas las pestañas' : 'All tabs';

    return MenuAnchor(
      controller: controller,
      alignmentOffset: const Offset(0, 2),
      style: MenuStyle(
        alignment: AlignmentDirectional.bottomEnd,
        backgroundColor: WidgetStatePropertyAll(cs.surface),
        surfaceTintColor: const WidgetStatePropertyAll(Colors.transparent),
        elevation: const WidgetStatePropertyAll(8),
        shadowColor: WidgetStatePropertyAll(cs.shadow.withValues(alpha: 0.18)),
        padding: const WidgetStatePropertyAll(EdgeInsets.zero),
        fixedSize: WidgetStatePropertyAll(Size.fromWidth(width)),
        maximumSize: WidgetStatePropertyAll(Size(width, maxHeight)),
        side: WidgetStatePropertyAll(
          BorderSide(color: cs.outlineVariant.withValues(alpha: 0.7)),
        ),
        shape: const WidgetStatePropertyAll(
          RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(10)),
          ),
        ),
      ),
      menuChildren: [
        SizedBox(
          width: width,
          child: _AllTabsMenu(
            manager: manager,
            locale: locale,
            maxHeight: maxHeight,
            onClose: onClose,
            onSelected: onSelected,
          ),
        ),
      ],
      builder: (context, menuController, _) {
        void toggleMenu() {
          menuController.isOpen
              ? menuController.close()
              : menuController.open();
        }

        if (!showLabel) {
          return Tooltip(
            message: tooltip,
            child: IconButton(
              key: const ValueKey('workspace-all-tabs-button'),
              onPressed: toggleMenu,
              icon: Icon(
                Icons.folder_open_outlined,
                size: 18,
                color: menuController.isOpen ? cs.primary : buttonForeground,
              ),
              style: IconButton.styleFrom(
                backgroundColor: menuController.isOpen
                    ? cs.primary.withValues(alpha: lightTheme ? 0.12 : 0.18)
                    : Colors.transparent,
                hoverColor: buttonForeground.withValues(alpha: 0.10),
                shape: const RoundedRectangleBorder(
                  borderRadius: BorderRadius.all(Radius.circular(9)),
                ),
              ),
              padding: EdgeInsets.zero,
              splashRadius: 16,
              constraints: const BoxConstraints.tightFor(width: 32, height: 34),
            ),
          );
        }

        return Tooltip(
          message: tooltip,
          child: Material(
            color: Colors.transparent,
            child: InkWell(
              key: const ValueKey('workspace-all-tabs-button'),
              onTap: toggleMenu,
              borderRadius: BorderRadius.circular(10),
              child: Container(
                height: 40,
                padding: const EdgeInsets.symmetric(horizontal: 10),
                decoration: BoxDecoration(
                  color: Colors.white.withValues(
                    alpha: menuController.isOpen ? .14 : .08,
                  ),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(
                      Icons.folder_open_outlined,
                      size: 18,
                      color: Colors.white,
                    ),
                    const SizedBox(width: 7),
                    Text(
                      tooltip,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(width: 6),
                    const Icon(
                      Icons.keyboard_arrow_down_rounded,
                      size: 18,
                      color: Colors.white,
                    ),
                  ],
                ),
              ),
            ),
          ),
        );
      },
    );
  }
}

class _AllTabsMenu extends StatefulWidget {
  const _AllTabsMenu({
    required this.manager,
    required this.locale,
    required this.maxHeight,
    required this.onClose,
    required this.onSelected,
  });

  final WorkspaceTabManager manager;
  final String locale;
  final double maxHeight;
  final Future<void> Function(WorkspaceTab tab) onClose;
  final ValueChanged<WorkspaceTabIdentity> onSelected;

  @override
  State<_AllTabsMenu> createState() => _AllTabsMenuState();
}

class _AllTabsMenuState extends State<_AllTabsMenu> {
  final TextEditingController _search = TextEditingController();
  final FocusNode _searchFocus = FocusNode(debugLabel: 'workspaceTabSearch');
  String _query = '';
  int _keyboardIndex = 0;

  @override
  void dispose() {
    _search.dispose();
    _searchFocus.dispose();
    super.dispose();
  }

  bool _matches(BuildContext context, WorkspaceTab tab) {
    final query = _query.trim().toLowerCase();
    return query.isEmpty ||
        _localizedWorkspaceTabTitle(context, tab).toLowerCase().contains(query);
  }

  List<_TabMenuSection> _sections(BuildContext context) {
    final manager = widget.manager;
    final recent = manager.recentlyUsedTabs
        .where((tab) => _matches(context, tab))
        .map((tab) => _TabMenuEntry.open(
              tab,
              timestamp: manager.lastActivatedAt(tab.identity),
            ))
        .toList(growable: false);
    final recentIdentities = recent.map((entry) => entry.tab.identity).toSet();
    final other = manager.tabs
        .where((tab) =>
            !recentIdentities.contains(tab.identity) && _matches(context, tab))
        .map(_TabMenuEntry.open)
        .toList(growable: false);
    final closed = manager.recentlyClosedTabs
        .where((entry) => entry.tab != null && _matches(context, entry.tab!))
        .map((entry) => _TabMenuEntry.closed(
              entry.tab!,
              timestamp: entry.closedAt,
            ))
        .toList(growable: false);
    final es = widget.locale == 'es';
    return [
      if (recent.isNotEmpty)
        _TabMenuSection(
          es ? 'Usadas recientemente' : 'Recently used',
          recent,
        ),
      if (other.isNotEmpty)
        _TabMenuSection(
          es ? 'Otras pestañas abiertas' : 'Other open tabs',
          other,
        ),
      if (closed.isNotEmpty)
        _TabMenuSection(
          es ? 'Cerradas recientemente' : 'Recently closed',
          closed,
        ),
    ];
  }

  List<_TabMenuEntry> _entries(List<_TabMenuSection> sections) =>
      sections.expand((section) => section.entries).toList(growable: false);

  void _moveSelection(int delta, List<_TabMenuEntry> entries) {
    if (entries.isEmpty) return;
    setState(() {
      _keyboardIndex = (_keyboardIndex + delta) % entries.length;
      if (_keyboardIndex < 0) _keyboardIndex += entries.length;
    });
  }

  void _activate(_TabMenuEntry entry) {
    if (entry.closed) {
      final restored = widget.manager.reopenRecentlyClosed(entry.tab.identity);
      if (restored != null) widget.onSelected(restored.identity);
      return;
    }
    widget.onSelected(entry.tab.identity);
  }

  KeyEventResult _handleSearchKey(
    KeyEvent event,
    List<_TabMenuEntry> entries,
  ) {
    if (event is! KeyDownEvent) return KeyEventResult.ignored;
    if (event.logicalKey == LogicalKeyboardKey.arrowDown) {
      _moveSelection(1, entries);
      return KeyEventResult.handled;
    }
    if (event.logicalKey == LogicalKeyboardKey.arrowUp) {
      _moveSelection(-1, entries);
      return KeyEventResult.handled;
    }
    if (event.logicalKey == LogicalKeyboardKey.enter) {
      if (entries.isNotEmpty) {
        _activate(entries[_keyboardIndex.clamp(0, entries.length - 1)]);
      }
      return KeyEventResult.handled;
    }
    if (event.logicalKey == LogicalKeyboardKey.escape) {
      MenuController.maybeOf(context)?.close();
      return KeyEventResult.handled;
    }
    return KeyEventResult.ignored;
  }

  Widget _buildMenu(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final es = widget.locale == 'es';
    final sections = _sections(context);
    final entries = _entries(sections);
    if (_keyboardIndex >= entries.length) _keyboardIndex = 0;
    const headerHeight = 42.0;
    const searchHeight = 44.0;
    final naturalListHeight = sections.isEmpty
        ? 52.0
        : sections.fold<double>(
            0,
            (height, section) => height + 27 + section.entries.length * 40 + 5,
          );
    final availableListHeight = (widget.maxHeight - headerHeight - searchHeight)
        .clamp(52.0, 460.0)
        .toDouble();
    final listHeight = math.min(naturalListHeight, availableListHeight);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        SizedBox(
          height: headerHeight,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    es ? 'Pestañas abiertas' : 'Open tabs',
                    style: Theme.of(context).textTheme.labelLarge?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                  ),
                ),
                Container(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(
                    color: cs.surfaceContainerHighest,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    '${widget.manager.tabs.length}',
                    style: Theme.of(context).textTheme.labelSmall,
                  ),
                ),
              ],
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(10, 0, 10, 8),
          child: SizedBox(
            height: 36,
            child: Focus(
              onKeyEvent: (_, event) => _handleSearchKey(event, entries),
              child: TextField(
                controller: _search,
                focusNode: _searchFocus,
                autofocus: true,
                onChanged: (value) => setState(() {
                  _query = value;
                  _keyboardIndex = 0;
                }),
                onSubmitted: (_) {
                  if (entries.isNotEmpty) {
                    _activate(
                      entries[_keyboardIndex.clamp(0, entries.length - 1)],
                    );
                  }
                },
                textInputAction: TextInputAction.go,
                style: Theme.of(context).textTheme.bodySmall,
                decoration: InputDecoration(
                  hintText: es ? 'Buscar pestaña...' : 'Search tabs...',
                  prefixIcon: const Icon(
                    Icons.search_rounded,
                    size: NavigationTokens.iconSize,
                  ),
                  prefixIconConstraints:
                      const BoxConstraints.tightFor(width: 34),
                  suffixIcon: _query.isEmpty
                      ? null
                      : IconButton(
                          tooltip: es ? 'Limpiar búsqueda' : 'Clear search',
                          onPressed: () {
                            _search.clear();
                            setState(() {
                              _query = '';
                              _keyboardIndex = 0;
                            });
                            _searchFocus.requestFocus();
                          },
                          icon: const Icon(Icons.close_rounded, size: 15),
                        ),
                  contentPadding:
                      const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  filled: true,
                  fillColor: cs.surfaceContainerLow,
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(7),
                    borderSide: BorderSide(color: cs.outlineVariant),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(7),
                    borderSide: BorderSide(color: cs.outlineVariant),
                  ),
                ),
              ),
            ),
          ),
        ),
        SizedBox(
          height: listHeight,
          child: sections.isEmpty
              ? Center(
                  child: Text(
                    es ? 'No hay resultados' : 'No matching tabs',
                    style: Theme.of(context)
                        .textTheme
                        .bodySmall
                        ?.copyWith(color: cs.onSurfaceVariant),
                  ),
                )
              : ListView(
                  primary: false,
                  padding: const EdgeInsets.fromLTRB(6, 0, 6, 6),
                  children: [
                    for (var sectionIndex = 0;
                        sectionIndex < sections.length;
                        sectionIndex++) ...[
                      if (sectionIndex > 0)
                        Divider(
                          height: 5,
                          thickness: 1,
                          color: cs.outlineVariant.withValues(alpha: .55),
                        ),
                      _TabSectionHeading(sections[sectionIndex].label),
                      for (final entry in sections[sectionIndex].entries)
                        _TabManagementRow(
                          key: ValueKey(
                            entry.closed
                                ? 'workspace-closed-tab-${entry.tab.identity.value}'
                                : 'workspace-all-tabs-${entry.tab.identity.value}',
                          ),
                          tab: entry.tab,
                          active: !entry.closed &&
                              entry.tab.identity ==
                                  widget.manager.activeIdentity,
                          dirty: !entry.closed &&
                              widget.manager.isDirty(entry.tab.identity),
                          restore: entry.closed,
                          keyboardSelected:
                              entries.indexOf(entry) == _keyboardIndex,
                          timestamp: entry.timestamp,
                          locale: widget.locale,
                          onActivate: () => _activate(entry),
                          onClose: entry.closed
                              ? null
                              : () => widget.onClose(entry.tab),
                        ),
                    ],
                  ],
                ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) => AnimatedBuilder(
        animation: widget.manager,
        builder: (context, _) => _buildMenu(context),
      );
}

class _TabMenuSection {
  const _TabMenuSection(this.label, this.entries);

  final String label;
  final List<_TabMenuEntry> entries;
}

class _TabMenuEntry {
  const _TabMenuEntry.open(this.tab, {this.timestamp}) : closed = false;
  const _TabMenuEntry.closed(this.tab, {this.timestamp}) : closed = true;

  final WorkspaceTab tab;
  final DateTime? timestamp;
  final bool closed;
}

class _TabSectionHeading extends StatelessWidget {
  const _TabSectionHeading(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 27,
        child: Padding(
          padding: const EdgeInsetsDirectional.fromSTEB(9, 7, 9, 3),
          child: Text(
            label.toUpperCase(),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: NavigationTokens.section(context).copyWith(
              color: Theme.of(context).colorScheme.onSurfaceVariant,
              fontSize: 10,
            ),
          ),
        ),
      );
}

class _TabManagementRow extends StatefulWidget {
  const _TabManagementRow({
    super.key,
    required this.tab,
    required this.active,
    required this.dirty,
    required this.restore,
    required this.keyboardSelected,
    required this.timestamp,
    required this.locale,
    required this.onActivate,
    required this.onClose,
  });

  final WorkspaceTab tab;
  final bool active;
  final bool dirty;
  final bool restore;
  final bool keyboardSelected;
  final DateTime? timestamp;
  final String locale;
  final VoidCallback onActivate;
  final Future<void> Function()? onClose;

  @override
  State<_TabManagementRow> createState() => _TabManagementRowState();
}

class _TabManagementRowState extends State<_TabManagementRow> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final navigationColors = NavigationColors(cs);
    final title = _localizedWorkspaceTabTitle(context, widget.tab);
    final highlighted = widget.active || widget.keyboardSelected;
    final background = widget.active
        ? navigationColors.selectedBackground
        : (_hovered || widget.keyboardSelected)
            ? navigationColors.hover
            : Colors.transparent;
    return MouseRegion(
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: Material(
        color: background,
        borderRadius: BorderRadius.circular(7),
        child: SizedBox(
          height: 40,
          child: Row(
            children: [
              Expanded(
                child: InkWell(
                  onTap: widget.onActivate,
                  borderRadius: BorderRadius.circular(7),
                  child: Padding(
                    padding: const EdgeInsetsDirectional.only(start: 9),
                    child: Row(
                      children: [
                        Icon(
                          widget.tab.icon,
                          size: 16,
                          color:
                              widget.active ? cs.primary : cs.onSurfaceVariant,
                        ),
                        const SizedBox(width: 8),
                        Expanded(
                          child: Text(
                            title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: NavigationTokens.label(
                              context,
                              selected: widget.active,
                            ).copyWith(
                              color: widget.active ? cs.primary : cs.onSurface,
                            ),
                          ),
                        ),
                        if (widget.dirty)
                          Padding(
                            padding: const EdgeInsets.symmetric(horizontal: 5),
                            child:
                                Icon(Icons.circle, size: 7, color: cs.primary),
                          ),
                        if (widget.timestamp != null)
                          Padding(
                            padding: const EdgeInsetsDirectional.only(start: 5),
                            child: Text(
                              _relativeTabTime(
                                  widget.timestamp!, widget.locale),
                              style: Theme.of(context)
                                  .textTheme
                                  .labelSmall
                                  ?.copyWith(
                                    color: cs.onSurfaceVariant,
                                    fontSize: 10,
                                  ),
                            ),
                          ),
                        if (widget.active)
                          Padding(
                            padding: const EdgeInsetsDirectional.only(start: 5),
                            child: Icon(
                              Icons.check_rounded,
                              size: 17,
                              color: cs.primary,
                            ),
                          ),
                      ],
                    ),
                  ),
                ),
              ),
              if (widget.restore)
                IconButton(
                  tooltip:
                      widget.locale == 'es' ? 'Reabrir pestaña' : 'Reopen tab',
                  onPressed: widget.onActivate,
                  icon: const Icon(Icons.restore_rounded, size: 16),
                  visualDensity: VisualDensity.compact,
                  padding: EdgeInsets.zero,
                  constraints:
                      const BoxConstraints.tightFor(width: 30, height: 30),
                )
              else if (widget.onClose != null)
                AnimatedOpacity(
                  opacity: _hovered || highlighted ? 1 : .45,
                  duration: const Duration(milliseconds: 100),
                  child: IconButton(
                    tooltip:
                        MaterialLocalizations.of(context).closeButtonTooltip,
                    onPressed: widget.onClose,
                    icon: const Icon(Icons.close_rounded, size: 15),
                    visualDensity: VisualDensity.compact,
                    padding: EdgeInsets.zero,
                    constraints:
                        const BoxConstraints.tightFor(width: 30, height: 30),
                  ),
                ),
              const SizedBox(width: 4),
            ],
          ),
        ),
      ),
    );
  }
}

String _relativeTabTime(DateTime timestamp, String locale) {
  final difference = DateTime.now().toUtc().difference(timestamp.toUtc());
  final es = locale == 'es';
  if (difference.inMinutes < 1) return es ? 'Ahora' : 'Now';
  if (difference.inMinutes < 60) return '${difference.inMinutes} min';
  if (difference.inHours < 24) return '${difference.inHours} h';
  if (difference.inDays == 1) return es ? 'Ayer' : 'Yesterday';
  return '${difference.inDays} d';
}
