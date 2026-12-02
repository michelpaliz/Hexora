// presentation/c-group-calendar-section/screens/calendar/screen/main_calendar_view.dart
import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:hexora/presentation/shared/widgets/chat/hexora_chat_style.dart';
import 'package:intl/intl.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:hexora/presentation/shared/widgets/hexora_segmented_control.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user_preferences.dart';
import 'package:hexora/models/weather/day_summary.dart';
import 'package:hexora/services/groups/event/domain/event_domain.dart';
import 'package:hexora/services/groups/event/repository/i_event_repository.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/insights/right_panel_insights_inline.dart';
import 'package:hexora/presentation/shared/widgets/insights_chat/insights_chat_runtime.dart';
import 'package:hexora/presentation/shared/widgets/insights_chat/insights_chat_sheet.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_access.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/business_hours/edit_business_hours_dialog.dart';
import 'package:hexora/presentation/screens/workspace/sections/undone_events/group_undone_events/group_undone_events_screen.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/presentation/coordinator/calendar_screen_coordinator.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/screen/widgets/calendar_side_menu.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/screen/widgets/calendar_tasks_screen.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/screen/widgets/calendar_tabs.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/screen/widgets/calendar_topbar.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/screen/widgets/refresh_button.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/utils/add_event_cta.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/utils/group_permissions_helper.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/utils/presence_status_strip.dart';
import 'package:hexora/presentation/screens/events/utils/color_manager.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_dialog.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_screen.dart';
import 'package:hexora/presentation/screens/events/screens/actions/edit_screen/screen/edit_event_screen.dart';
import 'package:hexora/presentation/screens/events/screens/event_screen/event_detail/event_detail_screen.dart';
import 'package:hexora/presentation/screens/agenda/agenda_screen.dart';
import 'package:hexora/presentation/shared/widgets/folder_panel.dart';
import 'package:hexora/presentation/shared/widgets/hexora_menu_content_transition.dart';
import 'package:hexora/presentation/shared/widgets/avatars/avatar_utils.dart';
import 'package:hexora/presentation/shared/widgets/avatars/pulsing_ring_avatar.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';
import 'package:hexora/presentation/shared/utils/weather/weather_summary_localizer.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:provider/provider.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/screen/widgets/calendar_workspace_surfaces.dart';

class CalendarDashboardActions {
  final Future<void> Function() onAddEvent;
  final VoidCallback onToggleLeftPanel;
  final ValueNotifier<bool> leftPanelCollapsed;
  final bool canAddEvents;

  const CalendarDashboardActions({
    required this.onAddEvent,
    required this.onToggleLeftPanel,
    required this.leftPanelCollapsed,
    required this.canAddEvents,
  });
}

@visibleForTesting
String calendarViewModeForSideMenu(String menu) {
  switch (menu) {
    case 'day':
    case 'week':
    case 'agenda':
    case 'month':
      return menu;
    default:
      return 'week';
  }
}

class MainCalendarView extends StatefulWidget {
  final Group? group;
  final bool embedded;
  final String? initialEventId;
  final int navigationRevision;
  final ValueChanged<CalendarDashboardActions?>? onActionsReady;

  const MainCalendarView({
    super.key,
    this.group,
    this.embedded = false,
    this.initialEventId,
    this.navigationRevision = 0,
    this.onActionsReady,
  });

  @override
  State<MainCalendarView> createState() => _MainCalendarViewState();
}

enum _SidePanelView {
  upcoming,
  completed,
  insights,
  addEvent,
  viewEvent,
  editEvent,
  miniCalendar
}

class _MainCalendarViewState extends State<MainCalendarView> {
  late final CalendarScreenCoordinator _c;
  bool _isBootstrapped = false;
  bool _weatherIconsEnabled = true;
  String? _selectedUserFilter;
  bool _calendarChatOpen = false;
  String _calendarChatDraft = '';
  String? _calendarChatDraftScope;
  _SidePanelView _panelView = _SidePanelView.upcoming;
  bool _leftCollapsed = false;
  bool _rightPanelCollapsed = false;
  final ValueNotifier<bool> _leftCollapsedNotifier = ValueNotifier(false);
  bool _canAddEvents = false;
  Event? _editingEvent;
  Event? _viewingEvent;
  bool _viewsExpanded = true;
  bool _eventsExpanded = true;
  bool _insightsExpanded = false;
  String _selectedSideMenu = 'week';
  DateTime? _pendingAddEventStart;
  DateTime? _pendingAddEventEnd;

  @override
  void initState() {
    super.initState();
    _c = CalendarScreenCoordinator(context: context);
    _emitActions();
    WidgetsBinding.instance.addPostFrameCallback((_) => _bootstrap());
  }

  Future<void> _bootstrap() async {
    if (_isBootstrapped) return;
    try {
      _selectedUserFilter = null;
      // Socket authentication and calendar hydration are independent startup
      // work. Running them together avoids delaying the first calendar frame
      // on the websocket connection path.
      await Future.wait([
        _c.initSockets(),
        _c.loadData(initialGroup: widget.group),
      ]);
      _c.calendarUI?.setShowWeatherIcons(_weatherIconsEnabled);
      _c.calendarUI?.setEventFilter(userId: _selectedUserFilter);
      // If your coordinator exposes current view, you can map it to initialIndex here.
      _isBootstrapped = true;
      await _openRequestedEvent();
    } finally {
      if (mounted) setState(() {});
    }
  }

  @override
  void didUpdateWidget(MainCalendarView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group?.id != widget.group?.id) {
      _isBootstrapped = false;
      _bootstrap();
    } else if (oldWidget.initialEventId != widget.initialEventId ||
        oldWidget.navigationRevision != widget.navigationRevision) {
      _openRequestedEvent();
    }
  }

  Future<void> _openRequestedEvent() async {
    final eventId = widget.initialEventId?.trim();
    if (eventId == null || eventId.isEmpty || !_isBootstrapped) return;
    final event = await context.read<IEventRepository>().getEventById(eventId);
    if (!mounted) return;
    setState(() {
      _viewingEvent = event;
      _editingEvent = null;
      _rightPanelCollapsed = false;
      _panelView = _SidePanelView.viewEvent;
    });
  }

  void _toggleWeatherIcons(bool value) {
    _weatherIconsEnabled = value;
    _c.calendarUI?.setShowWeatherIcons(value);
    setState(() {});
  }

  Future<void> _openAddEvent(
    Group group, {
    DateTime? start,
    DateTime? end,
  }) async {
    final initialStart = start ?? DateTime.now();
    final initialEnd = end ?? initialStart.add(const Duration(hours: 1));
    final isWideNow = MediaQuery.sizeOf(context).width >= 1440;
    if (isWideNow && widget.embedded && kIsWeb) {
      setState(() {
        _rightPanelCollapsed = false;
        _panelView = _SidePanelView.addEvent;
        _pendingAddEventStart = initialStart;
        _pendingAddEventEnd = initialEnd;
      });
      return;
    }

    if (kIsWeb) {
      await _showAddEventEditor(
        group,
        start: initialStart,
        end: initialEnd,
        quickInitially: false,
      );
      return;
    }

    final added = await Navigator.of(context).push<bool>(
      MaterialPageRoute(
        builder: (_) => AddEventScreen(
          group: group,
          initialStartDate: initialStart,
          initialEndDate: initialEnd,
        ),
      ),
    );
    if (added == true) {
      await _refreshCalendarOnly();
    }
  }

  Future<void> _showAddEventEditor(
    Group group, {
    required DateTime start,
    required DateTime end,
    required bool quickInitially,
  }) async {
    final added = await showAddEventDialog(
      context,
      group: group,
      start: start,
      end: end,
      quickInitially: quickInitially,
    );
    if (added == true) await _refreshCalendarOnly();
  }

  Future<void> _refreshCalendarOnly() async {
    if (!mounted) return;
    await context.read<EventDomain>().manualRefresh(context, silent: true);
  }

  Future<void> _openCalendarChat(Group group) async {
    if (_calendarChatOpen) return;
    final userId = context.read<UserDomain>().user?.id;
    final allowed =
        canManagePremiumFeature(group, userId, PremiumFeature.aiChat);
    final scope = '$userId::${group.id}';
    if (_calendarChatDraftScope != scope) {
      _calendarChatDraftScope = scope;
      _calendarChatDraft = '';
    }
    final date = _c.calendarUI?.selectedDateNotifier.value ?? DateTime.now();
    final isEs = Localizations.localeOf(context).languageCode == 'es';
    final renderObject = context.findRenderObject();
    final availableWidth = renderObject is RenderBox && renderObject.hasSize
        ? renderObject.size.width
        : MediaQuery.sizeOf(context).width;
    final wide = availableWidth >= 1100;
    var expanded = false;
    _calendarChatOpen = true;
    try {
      await showGeneralDialog<void>(
        context: context,
        barrierDismissible: true,
        barrierLabel:
            MaterialLocalizations.of(context).modalBarrierDismissLabel,
        barrierColor: Colors.black.withValues(alpha: .12),
        pageBuilder: (panelContext, _, __) => StatefulBuilder(
          builder: (panelContext, setPanelState) => SafeArea(
            child: Align(
              alignment: Alignment.centerRight,
              child: SizedBox(
                width: wide && !expanded
                    ? 520
                    : MediaQuery.sizeOf(panelContext).width,
                child: Material(
                  color: HexoraChatStyle.canvas(panelContext),
                  child: Column(children: [
                    HexoraChatHeader(
                      leading: const HexoraAIAvatar(),
                      title: isEs ? 'Planificar con IA' : 'Plan with AI',
                      subtitle:
                          DateFormat.yMMMd(isEs ? 'es' : 'en').format(date),
                      actions: [
                        if (wide)
                          IconButton(
                            tooltip: expanded
                                ? (isEs
                                    ? 'Contraer asistente'
                                    : 'Collapse assistant')
                                : (isEs
                                    ? 'Expandir asistente'
                                    : 'Expand assistant'),
                            onPressed: () =>
                                setPanelState(() => expanded = !expanded),
                            icon: Icon(expanded
                                ? Icons.close_fullscreen
                                : Icons.open_in_full),
                          ),
                        IconButton(
                          tooltip:
                              isEs ? 'Cerrar asistente' : 'Close assistant',
                          onPressed: () => Navigator.pop(panelContext),
                          icon: const Icon(Icons.close),
                        ),
                      ],
                    ),
                    Expanded(
                        child: allowed
                            ? InsightsChatSheet(
                                key: ValueKey('calendar-ai::$scope'),
                                groupId: group.id,
                                runtime: InsightsChatRuntime.instanceFor(
                                    'panel::${group.id}'),
                                voiceEnabled: true,
                                embedded: true,
                                planningDate: date,
                                initialInput: _calendarChatDraft,
                                onInputChanged: (value) =>
                                    _calendarChatDraft = value,
                              )
                            : PremiumFeatureRequestScreen(
                                group: group,
                                feature: PremiumFeatureRequest.aiChat,
                                embedded: true,
                              )),
                  ]),
                ),
              ),
            ),
          ),
        ),
      );
    } finally {
      _calendarChatOpen = false;
    }
  }

  void _openAddEventForRange(DateTime start, DateTime end) {
    _pendingAddEventStart = start;
    _pendingAddEventEnd = end;
    final group = widget.group;
    if (group == null) return;
    if (kIsWeb) {
      unawaited(_showAddEventEditor(
        group,
        start: start,
        end: end,
        quickInitially: true,
      ));
      return;
    }
    unawaited(_openAddEvent(group, start: start, end: end));
  }

  void _openAddEventForSlot(DateTime slot) {
    _openAddEventForRange(slot, slot.add(const Duration(hours: 1)));
  }

  void _onUserFilterChanged(String? userId) {
    setState(() => _selectedUserFilter = userId);
    _c.calendarUI?.setEventFilter(userId: userId);
  }

  void _setPanelView(_SidePanelView view) {
    if (_panelView == view) return;
    setState(() => _panelView = view);
  }

  void _toggleLeftPanel() {
    setState(() => _leftCollapsed = !_leftCollapsed);
    _leftCollapsedNotifier.value = _leftCollapsed;
  }

  void _onSideMenuChanged(String menu) {
    setState(() => _selectedSideMenu = menu);
    // Handle menu changes - switch views or navigate
    switch (menu) {
      case 'week':
      case 'day':
      case 'agenda':
      case 'month':
        _c.calendarUI?.setViewMode(menu);
        break;
      case 'upcoming':
        _setPanelView(_SidePanelView.upcoming);
        break;
      case 'completed':
        _setPanelView(_SidePanelView.completed);
        break;
      case 'insights':
        _setPanelView(_SidePanelView.insights);
        break;
      case 'mini_calendar':
        _setPanelView(_SidePanelView.miniCalendar);
        break;
      case 'tasks':
        break;
    }
  }

  void _openViewEventInline(Event event) {
    setState(() {
      _viewingEvent = event;
      _rightPanelCollapsed = false;
      _panelView = _SidePanelView.viewEvent;
    });
  }

  void _openEditEventInline(Event event) {
    setState(() {
      _editingEvent = event;
      _rightPanelCollapsed = false;
      _panelView = _SidePanelView.editEvent;
    });
  }

  void _emitActions() {
    widget.onActionsReady?.call(
      CalendarDashboardActions(
        onAddEvent: _openAddEventFromMenu,
        onToggleLeftPanel: _toggleLeftPanel,
        leftPanelCollapsed: _leftCollapsedNotifier,
        canAddEvents: _canAddEvents,
      ),
    );
  }

  Future<void> _openAddEventFromMenu() async {
    final groupDomain = context.read<GroupDomain>();
    final targetGroup = widget.group ?? groupDomain.currentGroup;
    if (targetGroup == null) return;
    await _openAddEvent(targetGroup);
  }

  void _syncInlineEditHandler() {
    final isWide = MediaQuery.of(context).size.width >= 1000;
    _c.setInlineEditHandler(
      kIsWeb && isWide ? _openViewEventInline : null,
    );
  }

  Future<void> _editBusinessHours(Group group) async {
    final l = AppLocalizations.of(context)!;
    final hours = await showBusinessHoursDialog(
      context,
      initial: group.businessHours,
    );
    if (hours == null || !mounted) return;

    final domain = context.read<GroupDomain>();
    final updated = await domain.setBusinessHours(
      groupId: group.id,
      hours: hours,
    );
    if (!mounted) return;

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          updated != null
              ? l.businessHoursUpdateSuccess
              : l.businessHoursUpdateError,
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final groupDomain = context.watch<GroupDomain>();
    final userDomain = context.watch<UserDomain>();
    final cs = Theme.of(context).colorScheme;
    final typo = AppTypography.of(context);
    final loc = AppLocalizations.of(context)!;
    final screenWidth = MediaQuery.of(context).size.width;
    final isWide = screenWidth >= 1000;
    final workspaceCanvas = Theme.of(context).brightness == Brightness.dark
        ? Theme.of(context).scaffoldBackgroundColor
        : AppColors.workspaceCanvas;

    return ValueListenableBuilder<bool>(
      valueListenable: _c.loading,
      builder: (_, isLoading, __) {
        if (isLoading) {
          return Scaffold(
            backgroundColor: workspaceCanvas,
            body: const Center(child: CircularProgressIndicator()),
          );
        }

        final currentUser = userDomain.user;
        final currentGroup = groupDomain.currentGroup;

        // No group/user case
        if (currentUser == null || currentGroup == null) {
          return CalendarTabsTheme(
            child: Scaffold(
              backgroundColor: workspaceCanvas,
              appBar: CalendarTopBar(
                title: loc.calendarTitle, // localized
                showTabs: false,
              ),
              body: SafeArea(
                child: Center(
                  child: Text(
                    loc.noGroupAvailable, // localized
                    style: typo.bodyMedium.copyWith(color: cs.onSurfaceVariant),
                  ),
                ),
              ),
            ),
          );
        }

        final canAddEvents =
            GroupPermissionHelper.canAddEvents(currentUser, currentGroup);
        final canEditBusinessHours =
            GroupPermissionHelper.canEditGroup(currentUser, currentGroup);
        if (canAddEvents != _canAddEvents) {
          _canAddEvents = canAddEvents;
          WidgetsBinding.instance.addPostFrameCallback((_) => _emitActions());
        }
        _syncInlineEditHandler();
        final currentRole =
            GroupRole.fromWire(currentGroup.userRoles[currentUser.id]);

        Widget actionButtons({required bool vertical}) {
          final buttons = <Widget>[
            RefreshCta(
              isLoading: _c.loading.value,
              onPressed: () async {
                await _c.loadData(initialGroup: currentGroup);
                if (mounted) setState(() {});
              },
            ),
            if (canAddEvents)
              AddEventCta(
                onPressed: () => _openAddEvent(currentGroup),
              ),
          ];

          if (vertical) {
            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < buttons.length; i++) ...[
                  SizedBox(
                    width: double.infinity,
                    child: buttons[i],
                  ),
                  if (i != buttons.length - 1) const SizedBox(height: 12),
                ],
              ],
            );
          }

          return IntrinsicHeight(
            child: Row(
              children: [
                Expanded(child: buttons.first),
                if (buttons.length > 1) ...[
                  const SizedBox(width: 10),
                  Expanded(child: buttons[1]),
                ],
              ],
            ),
          );
        }

        List<Widget> calendarHeaderActions() {
          final connectedUsers = _c.buildPresenceFor(currentGroup);
          final viewMode = _c.calendarUI?.currentViewMode ??
              calendarViewModeForSideMenu(_selectedSideMenu);
          final locale = Localizations.localeOf(context).toLanguageTag();
          final selectedDate =
              _c.calendarUI?.selectedDateNotifier.value ?? DateTime.now();
          final formattedDate =
              DateFormat('MMMM yyyy', locale).format(selectedDate);
          final dateLabel =
              '${formattedDate[0].toUpperCase()}${formattedDate.substring(1)}';
          final yearStart = DateTime(selectedDate.year, 1, 1);
          final weekNumber = ((selectedDate.difference(yearStart).inDays +
                      yearStart.weekday -
                      1) ~/
                  7) +
              1;
          void movePeriod(int direction) {
            final amount = viewMode == 'week' ? 7 : 1;
            final next = viewMode == 'month'
                ? DateTime(selectedDate.year, selectedDate.month + direction,
                    selectedDate.day)
                : selectedDate.add(Duration(days: direction * amount));
            _c.calendarUI?.jumpTo(next);
          }

          final isEs = Localizations.localeOf(context).languageCode == 'es';
          Widget groupDivider() => Container(
                width: 1,
                height: 20,
                margin: const EdgeInsets.symmetric(horizontal: 4),
                color: cs.outlineVariant.withValues(alpha: 0.7),
              );
          Widget navArrow({
            required Key key,
            required String tooltip,
            required IconData icon,
            required VoidCallback onPressed,
          }) =>
              IconButton(
                key: key,
                tooltip: tooltip,
                constraints:
                    const BoxConstraints.tightFor(width: 28, height: 28),
                padding: EdgeInsets.zero,
                visualDensity: VisualDensity.compact,
                style: IconButton.styleFrom(
                  foregroundColor: cs.onSurfaceVariant,
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(7)),
                ),
                onPressed: onPressed,
                icon: Icon(icon, size: 18),
              );

          // Date navigation: the arrows surround the date they change, with
          // the week indicator and "Hoy" right next to them.
          final periodToolbar = Row(
            key: const ValueKey('calendar-date-navigation'),
            mainAxisSize: MainAxisSize.min,
            children: [
              navArrow(
                key: const ValueKey('calendar-period-previous'),
                tooltip: loc.previous,
                icon: Icons.chevron_left_rounded,
                onPressed: () => movePeriod(-1),
              ),
              ConstrainedBox(
                // Keeps the next arrow steady as month names change length.
                constraints: const BoxConstraints(minWidth: 124),
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 4),
                  child: Text(
                    dateLabel,
                    key: const ValueKey('calendar-period-label'),
                    textAlign: TextAlign.center,
                    maxLines: 1,
                    style: typo.bodyMedium.copyWith(
                        fontSize: 15,
                        color: cs.onSurface,
                        fontWeight: FontWeight.w600),
                  ),
                ),
              ),
              navArrow(
                key: const ValueKey('calendar-period-next'),
                tooltip: loc.next,
                icon: Icons.chevron_right_rounded,
                onPressed: () => movePeriod(1),
              ),
              const SizedBox(width: 8),
              Container(
                key: const ValueKey('calendar-week-indicator'),
                height: 24,
                padding: const EdgeInsets.symmetric(horizontal: 8),
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: HexoraSegmentedControl.trackColor(cs),
                  borderRadius: BorderRadius.circular(6),
                ),
                child: Text(
                  'Semana $weekNumber',
                  style: typo.bodySmall.copyWith(
                    fontSize: 12,
                    color: cs.onSurfaceVariant,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
              const SizedBox(width: 6),
              OutlinedButton(
                key: const ValueKey('calendar-today-button'),
                onPressed: _c.jumpToToday,
                style: OutlinedButton.styleFrom(
                  minimumSize: const Size(0, 28),
                  fixedSize: const Size.fromHeight(28),
                  foregroundColor: cs.primary,
                  side: BorderSide(color: cs.primary.withValues(alpha: 0.45)),
                  shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(7)),
                  padding: const EdgeInsets.symmetric(horizontal: 10),
                  visualDensity: VisualDensity.compact,
                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                  textStyle: typo.bodySmall
                      .copyWith(fontSize: 13, fontWeight: FontWeight.w600),
                ),
                child: Text(loc.today),
              ),
            ],
          );
          final viewSelector = HexoraSegmentedControl<String>(
            key: const ValueKey('calendar-view-selector'),
            selected: viewMode,
            onChanged: _onSideMenuChanged,
            segments: [
              HexoraSegment(
                key: const ValueKey('calendar-view-day'),
                value: 'day',
                label: loc.tabDay,
                icon: Icons.calendar_view_day_outlined,
              ),
              HexoraSegment(
                key: const ValueKey('calendar-view-week'),
                value: 'week',
                label: loc.tabWeek,
                icon: Icons.calendar_view_week_outlined,
              ),
              HexoraSegment(
                key: const ValueKey('calendar-view-month'),
                value: 'month',
                label: loc.tabMonth,
                icon: Icons.calendar_today_outlined,
              ),
              HexoraSegment(
                key: const ValueKey('calendar-view-agenda'),
                value: 'agenda',
                label: loc.tabAgenda,
                icon: Icons.view_agenda_outlined,
              ),
            ],
          );
          final detailsToggle = IconButton(
            key: const ValueKey('calendar-details-toggle'),
            tooltip: isEs
                ? (_rightPanelCollapsed
                    ? 'Mostrar detalles'
                    : 'Ocultar detalles')
                : (_rightPanelCollapsed ? 'Show details' : 'Hide details'),
            constraints: const BoxConstraints.tightFor(width: 30, height: 30),
            padding: EdgeInsets.zero,
            visualDensity: VisualDensity.compact,
            onPressed: () =>
                setState(() => _rightPanelCollapsed = !_rightPanelCollapsed),
            icon: Icon(
                _rightPanelCollapsed
                    ? Icons.view_sidebar_outlined
                    : Icons.chevron_right_rounded,
                size: 18),
          );
          // Three groups: view selection | date navigation | filters.
          final actions = <Widget>[
            viewSelector,
            groupDivider(),
            periodToolbar,
            groupDivider(),
            Tooltip(
              message: isEs ? 'Todos' : 'All',
              child: InkWell(
                key: const ValueKey('calendar-filter-all'),
                borderRadius: BorderRadius.circular(999),
                onTap: () => _onUserFilterChanged(null),
                child: Container(
                  width: 28,
                  height: 28,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    color: cs.secondaryContainer.withValues(alpha: 0.9),
                    border: Border.all(
                      color: _selectedUserFilter == null
                          ? cs.secondary
                          : cs.outlineVariant.withValues(alpha: 0.6),
                      width: 1.8,
                    ),
                  ),
                  child: Icon(
                    Icons.all_inclusive,
                    size: 15,
                    color: cs.onSecondaryContainer,
                  ),
                ),
              ),
            ),
          ];

          for (final user in connectedUsers) {
            final isSelected = _selectedUserFilter == user.userId;
            actions.add(
              Tooltip(
                message: user.userName,
                child: InkWell(
                  borderRadius: BorderRadius.circular(999),
                  onTap: () => _onUserFilterChanged(user.userId),
                  child: Container(
                    width: 28,
                    height: 28,
                    padding: const EdgeInsets.all(1.5),
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(
                        color: isSelected
                            ? cs.primary
                            : cs.outlineVariant.withValues(alpha: 0.65),
                        width: isSelected ? 2 : 1,
                      ),
                    ),
                    child: PulsingRingAvatar(
                      radius: 11,
                      image: AvatarUtils.profileImageProvider(
                        user.photoUrl,
                        assetFallback: 'assets/images/default_profile.png',
                      ),
                      isOnline: user.isOnline,
                      onlineColor: cs.primary,
                      offlineBorderColor: cs.outlineVariant,
                      backgroundColor: cs.surfaceContainerHighest,
                    ),
                  ),
                ),
              ),
            );
          }
          actions
            ..add(const SizedBox(width: 4))
            ..add(IconButton(
              key: const ValueKey('calendar-ai-chat-button'),
              tooltip: isEs ? 'Planificar con IA' : 'Plan with AI',
              onPressed: () => _openCalendarChat(currentGroup),
              icon:
                  Icon(Icons.auto_awesome_rounded, size: 18, color: cs.primary),
            ))
            ..add(detailsToggle);
          return actions;
        }

        Widget calendarContent({
          required bool showActions,
          bool showPresenceStrip = true,
        }) {
          final calendarUI = _c.calendarUI;

          final viewMode = calendarViewModeForSideMenu(_selectedSideMenu);

          return Column(
            children: [
              if (showPresenceStrip) ...[
                PresenceStatusStrip(
                  group: currentGroup,
                  controller: _c,
                  selectedUserId: _selectedUserFilter,
                  onUserSelected: _onUserFilterChanged,
                ),
                const SizedBox(height: 6),
              ],
              Expanded(
                child: calendarUI?.buildCalendar(
                      context,
                      forcedViewMode: viewMode,
                      showMonthAgenda: viewMode != 'month',
                      onTimeRangeSelected: _openAddEventForRange,
                      onEventTap: _openViewEventInline,
                    ) ??
                    const SizedBox(),
              ),
              const SizedBox(height: 4),
              if (showActions) actionButtons(vertical: false),
            ],
          );
        }

        Widget compactCalendarContent() {
          final calendarUI = _c.calendarUI;
          return Column(
            children: [
              PresenceStatusStrip(
                group: currentGroup,
                controller: _c,
                selectedUserId: _selectedUserFilter,
                onUserSelected: _onUserFilterChanged,
                showAllOption: false,
              ),
              const SizedBox(height: 6),
              Expanded(
                child: TabBarView(
                  children: [
                    calendarUI?.buildCalendar(
                          context,
                          forcedViewMode: 'day',
                          onTimeRangeSelected: _openAddEventForRange,
                        ) ??
                        const SizedBox(),
                    calendarUI?.buildCalendar(
                          context,
                          forcedViewMode: 'week',
                          onTimeRangeSelected: _openAddEventForRange,
                        ) ??
                        const SizedBox(),
                    calendarUI?.buildCalendar(
                          context,
                          forcedViewMode: 'month',
                        ) ??
                        const SizedBox(),
                    calendarUI?.buildCalendar(
                          context,
                          forcedViewMode: 'agenda',
                        ) ??
                        const SizedBox(),
                  ],
                ),
              ),
              const SizedBox(height: 4),
              actionButtons(vertical: false),
            ],
          );
        }

        Widget calendarSidebar() {
          final members = _c.buildPresenceFor(currentGroup);
          final es = Localizations.localeOf(context).languageCode == 'es';
          final forceIconOnly =
              context.watch<UserPreferencesProvider>().navigationDisplayMode ==
                  NavigationDisplayMode.iconsOnly;
          return CalendarSideMenu(
            group: currentGroup,
            collapsed: forceIconOnly || _leftCollapsed,
            showCollapseToggle: true,
            onToggleCollapse: forceIconOnly ? () {} : _toggleLeftPanel,
            viewsExpanded: _viewsExpanded,
            eventsExpanded: _eventsExpanded,
            insightsExpanded: _insightsExpanded,
            onToggleViewsExpanded: () =>
                setState(() => _viewsExpanded = !_viewsExpanded),
            onToggleEventsExpanded: () =>
                setState(() => _eventsExpanded = !_eventsExpanded),
            onToggleInsightsExpanded: () =>
                setState(() => _insightsExpanded = !_insightsExpanded),
            selectedMenu: _selectedSideMenu,
            calendarFilters: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Padding(
                  padding:
                      const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
                  child: Row(children: [
                    Icon(Icons.event_available_rounded,
                        size: 18, color: cs.primary),
                    const SizedBox(width: 8),
                    Expanded(
                        child: Text(currentGroup.name,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: typo.bodySmall.copyWith(
                                color: cs.onSurface,
                                fontWeight: FontWeight.w600))),
                    const SizedBox(width: 6),
                    Icon(Icons.circle, size: 6, color: cs.primary),
                  ]),
                ),
                PopupMenuButton<String>(
                  tooltip: es ? 'Filtrar por miembro' : 'Filter by member',
                  onSelected: (id) =>
                      _onUserFilterChanged(id.isEmpty ? null : id),
                  itemBuilder: (_) => [
                    CheckedPopupMenuItem(
                        value: '',
                        checked: _selectedUserFilter == null,
                        child: Text(es ? 'Todos los miembros' : 'All members')),
                    for (final member in members)
                      CheckedPopupMenuItem(
                          value: member.userId,
                          checked: _selectedUserFilter == member.userId,
                          child: Text(member.userName)),
                  ],
                  child: Padding(
                    padding:
                        const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
                    child: Row(children: [
                      Icon(Icons.people_outline,
                          size: 18, color: cs.onSurfaceVariant),
                      const SizedBox(width: 8),
                      Expanded(
                          child: Text(
                              members
                                      .where((m) =>
                                          m.userId == _selectedUserFilter)
                                      .isEmpty
                                  ? (es ? 'Todos los miembros' : 'All members')
                                  : members
                                      .firstWhere((m) =>
                                          m.userId == _selectedUserFilter)
                                      .userName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: typo.bodySmall
                                  .copyWith(color: cs.onSurface))),
                      Icon(Icons.expand_more,
                          size: 16, color: cs.onSurfaceVariant),
                    ]),
                  ),
                ),
              ],
            ),
            dateNavigator: _c.calendarUI == null
                ? null
                : ValueListenableBuilder<DateTime>(
                    valueListenable: _c.calendarUI!.selectedDateNotifier,
                    builder: (context, date, _) => FittedBox(
                      fit: BoxFit.scaleDown,
                      alignment: Alignment.topCenter,
                      child: SizedBox(
                        width: 300,
                        height: 310,
                        child: CalendarDatePicker(
                          key: ValueKey('calendar-navigator-$date'),
                          initialDate: date,
                          firstDate: DateTime(date.year - 100),
                          lastDate: DateTime(date.year + 100, 12, 31),
                          onDateChanged: (selected) {
                            _c.calendarUI?.jumpTo(selected);
                            if (!const ['day', 'week', 'month', 'agenda']
                                .contains(_selectedSideMenu)) {
                              _onSideMenuChanged('week');
                            }
                          },
                        ),
                      ),
                    ),
                  ),
            onMenuChanged: _onSideMenuChanged,
            onAddEvent: canAddEvents ? () => _openAddEvent(currentGroup) : null,
            onPlanWithAi: () => _openCalendarChat(currentGroup),
            canAddEvents: canAddEvents,
            canEditBusinessHours: canEditBusinessHours,
            onEditBusinessHours: canEditBusinessHours
                ? () => _editBusinessHours(currentGroup)
                : null,
            upcomingCount: 0, // TODO: Get actual count from events
            completedCount: 0, // TODO: Get actual count from completed events
          );
        }

        Widget miniCalendarPanel() {
          final calendarUI = _c.calendarUI;
          if (calendarUI == null) {
            return Center(
              child: Text(
                loc.noGroupAvailable,
                style: typo.bodyMedium.copyWith(
                  color: cs.onSurfaceVariant,
                ),
              ),
            );
          }

          Widget miniPanelShell({
            required String title,
            required Widget child,
            Widget? trailing,
          }) {
            return Container(
              decoration: BoxDecoration(
                color: cs.surface,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(
                  color: cs.outlineVariant.withValues(alpha: 0.28),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 12),
                    child: Row(
                      children: [
                        Expanded(
                          child: Text(
                            title,
                            style: typo.bodyLarge.copyWith(
                              fontWeight: FontWeight.w800,
                              color: cs.onSurface,
                            ),
                          ),
                        ),
                        if (trailing != null) trailing,
                      ],
                    ),
                  ),
                  Expanded(child: child),
                ],
              ),
            );
          }

          Widget miniCalendarDetailPanel() {
            switch (_panelView) {
              case _SidePanelView.viewEvent:
                if (_viewingEvent == null) break;
                return EventDetailScreen(
                  event: _viewingEvent!,
                  onEdit: () => _openEditEventInline(_viewingEvent!),
                  onDelete: () async {
                    final ev = _viewingEvent!;
                    await _c.actionManager?.removeEvent(ev, true);
                    if (!mounted) return;
                    setState(() {
                      _viewingEvent = null;
                      _editingEvent = null;
                      _panelView = _SidePanelView.miniCalendar;
                    });
                  },
                );
              case _SidePanelView.editEvent:
                if (_editingEvent == null) break;
                return Provider<EventDomain>.value(
                  value: context.read<EventDomain>(),
                  child: EditEventScreen(
                    event: _editingEvent!,
                    embedded: true,
                    onSaved: () async {
                      await _refreshCalendarOnly();
                      if (!mounted) return;
                      setState(() {
                        _viewingEvent = _editingEvent;
                        _editingEvent = null;
                        _rightPanelCollapsed = false;
                        _panelView = _SidePanelView.viewEvent;
                      });
                    },
                  ),
                );
              case _SidePanelView.addEvent:
                return AddEventScreen(
                  group: currentGroup,
                  embedded: true,
                  useStickyFooter: true,
                  initialStartDate: _pendingAddEventStart,
                  initialEndDate: _pendingAddEventEnd,
                  onCancel: () => setState(
                    () => _panelView = _SidePanelView.miniCalendar,
                  ),
                  onCreated: () async {
                    await _refreshCalendarOnly();
                    if (!mounted) return;
                    setState(() {
                      _panelView = _SidePanelView.miniCalendar;
                    });
                  },
                );
              default:
                break;
            }

            return Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      Icons.event_note_rounded,
                      size: 42,
                      color: cs.onSurfaceVariant.withValues(alpha: 0.7),
                    ),
                    const SizedBox(height: 12),
                    Text(
                      'Selecciona un evento',
                      style: typo.bodyLarge.copyWith(
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'El detalle y la edicion se mostraran en este panel.',
                      textAlign: TextAlign.center,
                      style: typo.bodySmall.copyWith(
                        color: cs.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            );
          }

          String miniCalendarDetailTitle() {
            switch (_panelView) {
              case _SidePanelView.editEvent:
                return loc.edit;
              case _SidePanelView.addEvent:
                return loc.addEvent;
              case _SidePanelView.viewEvent:
                return loc.details;
              default:
                return loc.details;
            }
          }

          Widget miniCalendarEventList() {
            return ValueListenableBuilder<DateTime>(
              valueListenable: calendarUI.selectedDateNotifier,
              builder: (context, selectedDate, _) {
                return ValueListenableBuilder<List<Event>>(
                  valueListenable: calendarUI.dailyEventsNotifier,
                  builder: (context, eventsForDay, __) {
                    final l10n = MaterialLocalizations.of(context);
                    final isToday = DateUtils.isSameDay(
                      selectedDate,
                      DateTime.now(),
                    );
                    final isSpanish =
                        Localizations.localeOf(context).languageCode == 'es';

                    // ── Event list panel ──────────────────────────────
                    return ValueListenableBuilder<Map<DateTime, DaySummary>>(
                      valueListenable: calendarUI.weatherForecastNotifier,
                      builder: (context, weatherForecast, ___) {
                        final selectedDayKey = DateTime(
                          selectedDate.year,
                          selectedDate.month,
                          selectedDate.day,
                        );
                        final weatherSummary = _weatherIconsEnabled
                            ? weatherForecast[selectedDayKey]
                            : null;

                        // ── Compact inline weather (secondary info) ────
                        Widget weatherInlineLine() {
                          if (weatherSummary == null) {
                            return const SizedBox.shrink();
                          }
                          final s = weatherSummary;
                          final tempMax = s.tempMax?.round();
                          final tempMin = s.tempMin?.round();
                          final tempRange = tempMax == null
                              ? null
                              : tempMin == null
                                  ? '$tempMax°'
                                  : '$tempMin° / $tempMax°';
                          return Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Text(
                                s.emoji,
                                style: const TextStyle(fontSize: 13, height: 1),
                              ),
                              const SizedBox(width: 5),
                              Expanded(
                                child: Text(
                                  [
                                    localizeWeatherSummary(loc, s.summary),
                                    if (tempRange != null) tempRange,
                                  ].join(' · '),
                                  style: typo.caption.copyWith(
                                    color: cs.onSurfaceVariant,
                                    fontWeight: FontWeight.w500,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ),
                            ],
                          );
                        }

                        // ── Empty workspace with CTAs ──────────────────
                        Widget emptyDayWorkspace() {
                          return Align(
                            alignment: Alignment.topCenter,
                            child: Padding(
                              padding: const EdgeInsets.only(top: 28),
                              child: ConstrainedBox(
                                constraints:
                                    const BoxConstraints(maxWidth: 300),
                                child: Column(
                                  mainAxisSize: MainAxisSize.min,
                                  children: [
                                    Icon(
                                      Icons.calendar_today_outlined,
                                      size: 22,
                                      color: cs.onSurfaceVariant
                                          .withValues(alpha: 0.55),
                                    ),
                                    const SizedBox(height: 10),
                                    Text(
                                      isSpanish
                                          ? 'No hay eventos para este día'
                                          : 'No events for this day',
                                      textAlign: TextAlign.center,
                                      style: typo.bodyLarge.copyWith(
                                        fontWeight: FontWeight.w800,
                                        color: cs.onSurface,
                                        fontSize: 15,
                                      ),
                                    ),
                                    const SizedBox(height: 8),
                                    Text(
                                      isSpanish
                                          ? 'Organiza tu jornada creando un evento o recordatorio.'
                                          : 'Plan your day by creating an event or reminder.',
                                      textAlign: TextAlign.center,
                                      style: typo.bodySmall.copyWith(
                                        color: cs.onSurfaceVariant,
                                        height: 1.4,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          );
                        }

                        return Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            // ── Day header ─────────────────────────────────
                            Padding(
                              padding: const EdgeInsets.fromLTRB(4, 0, 4, 0),
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Row(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.center,
                                    children: [
                                      // Large day number
                                      AnimatedDefaultTextStyle(
                                        duration:
                                            const Duration(milliseconds: 220),
                                        style: typo.titleLarge.copyWith(
                                          fontWeight: FontWeight.w900,
                                          fontSize: 36,
                                          color: isToday
                                              ? cs.primary
                                              : cs.onSurface,
                                          height: 1,
                                        ),
                                        child:
                                            Text(selectedDate.day.toString()),
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          mainAxisSize: MainAxisSize.min,
                                          children: [
                                            Text(
                                              l10n.formatMediumDate(
                                                  selectedDate),
                                              style: typo.bodyLarge.copyWith(
                                                fontWeight: FontWeight.w800,
                                                color: cs.onSurface,
                                              ),
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                            ),
                                            const SizedBox(height: 2),
                                            Row(
                                              children: [
                                                if (isToday) ...[
                                                  Container(
                                                    padding: const EdgeInsets
                                                        .symmetric(
                                                        horizontal: 6,
                                                        vertical: 1),
                                                    decoration: BoxDecoration(
                                                      color: cs.primary
                                                          .withValues(
                                                              alpha: 0.12),
                                                      borderRadius:
                                                          BorderRadius.circular(
                                                              5),
                                                    ),
                                                    child: Text(
                                                      loc.today,
                                                      style:
                                                          typo.caption.copyWith(
                                                        color: cs.primary,
                                                        fontWeight:
                                                            FontWeight.w700,
                                                      ),
                                                    ),
                                                  ),
                                                  const SizedBox(width: 5),
                                                ],
                                                Text(
                                                  eventsForDay.isEmpty
                                                      ? (isSpanish
                                                          ? 'Sin eventos'
                                                          : 'No events')
                                                      : '${eventsForDay.length} ${eventsForDay.length == 1 ? (isSpanish ? 'evento' : loc.event) : (isSpanish ? 'eventos' : '${loc.event}s')}',
                                                  style:
                                                      typo.bodySmall.copyWith(
                                                    color: cs.onSurfaceVariant,
                                                    fontWeight: FontWeight.w500,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ],
                                        ),
                                      ),
                                      // Quick-add action
                                      if (canAddEvents) ...[
                                        const SizedBox(width: 6),
                                        FilledButton.tonal(
                                          onPressed: () => _openAddEventForSlot(
                                              selectedDate),
                                          style: FilledButton.styleFrom(
                                            visualDensity:
                                                VisualDensity.compact,
                                            padding: const EdgeInsets.symmetric(
                                                horizontal: 10, vertical: 0),
                                            shape: RoundedRectangleBorder(
                                              borderRadius:
                                                  BorderRadius.circular(8),
                                            ),
                                          ),
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              const Icon(Icons.add_rounded,
                                                  size: 14),
                                              const SizedBox(width: 3),
                                              Text(
                                                isSpanish
                                                    ? 'Nuevo evento'
                                                    : 'New event',
                                                style: typo.bodySmall.copyWith(
                                                  fontWeight: FontWeight.w700,
                                                  fontSize: 11,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ],
                                  ),
                                  // Inline weather — secondary, under date
                                  if (weatherSummary != null) ...[
                                    const SizedBox(height: 5),
                                    weatherInlineLine(),
                                  ],
                                  const SizedBox(height: 12),
                                ],
                              ),
                            ),

                            // ── Events / empty workspace ───────────────────
                            Expanded(
                              child: eventsForDay.isEmpty
                                  ? emptyDayWorkspace()
                                  : ListView.separated(
                                      itemCount: eventsForDay.length,
                                      separatorBuilder: (_, __) =>
                                          const SizedBox(height: 6),
                                      itemBuilder: (context, index) {
                                        final event = eventsForDay[index];
                                        final eventColor =
                                            (event.eventColorIndex >= 0 &&
                                                    event.eventColorIndex <
                                                        ColorManager
                                                            .eventColors.length)
                                                ? ColorManager.eventColors[
                                                    event.eventColorIndex]
                                                : cs.primary;
                                        final timeRange = event.allDay
                                            ? (isSpanish
                                                ? 'Todo el día'
                                                : 'All day')
                                            : '${l10n.formatTimeOfDay(TimeOfDay.fromDateTime(event.startDate), alwaysUse24HourFormat: true)} – ${l10n.formatTimeOfDay(TimeOfDay.fromDateTime(event.endDate), alwaysUse24HourFormat: true)}';

                                        return InkWell(
                                          borderRadius:
                                              BorderRadius.circular(12),
                                          onTap: () =>
                                              _openViewEventInline(event),
                                          child: Container(
                                            padding: const EdgeInsets.all(11),
                                            decoration: BoxDecoration(
                                              color: eventColor.withValues(
                                                  alpha: 0.10),
                                              borderRadius:
                                                  BorderRadius.circular(12),
                                              border: Border.all(
                                                color: eventColor.withValues(
                                                    alpha: 0.25),
                                              ),
                                            ),
                                            child: Row(
                                              children: [
                                                // Color dot
                                                Container(
                                                  width: 8,
                                                  height: 8,
                                                  margin: const EdgeInsets.only(
                                                      top: 3, right: 9),
                                                  decoration: BoxDecoration(
                                                    color: eventColor,
                                                    shape: BoxShape.circle,
                                                  ),
                                                ),
                                                // Content
                                                Expanded(
                                                  child: Column(
                                                    crossAxisAlignment:
                                                        CrossAxisAlignment
                                                            .start,
                                                    children: [
                                                      Text(
                                                        event.title,
                                                        maxLines: 1,
                                                        overflow: TextOverflow
                                                            .ellipsis,
                                                        style: typo.bodyMedium
                                                            .copyWith(
                                                          fontWeight:
                                                              FontWeight.w700,
                                                          color: cs.onSurface,
                                                          fontSize: 13,
                                                        ),
                                                      ),
                                                      const SizedBox(height: 3),
                                                      Row(
                                                        children: [
                                                          Icon(
                                                            Icons
                                                                .schedule_outlined,
                                                            size: 11,
                                                            color: cs
                                                                .onSurfaceVariant
                                                                .withValues(
                                                                    alpha: 0.7),
                                                          ),
                                                          const SizedBox(
                                                              width: 3),
                                                          Expanded(
                                                            child: Text(
                                                              timeRange,
                                                              maxLines: 1,
                                                              overflow:
                                                                  TextOverflow
                                                                      .ellipsis,
                                                              style: typo
                                                                  .bodySmall
                                                                  .copyWith(
                                                                color: cs
                                                                    .onSurfaceVariant
                                                                    .withValues(
                                                                        alpha:
                                                                            0.8),
                                                                fontSize: 11,
                                                                fontWeight:
                                                                    FontWeight
                                                                        .w500,
                                                              ),
                                                            ),
                                                          ),
                                                        ],
                                                      ),
                                                    ],
                                                  ),
                                                ),
                                                // Chevron
                                                Icon(
                                                  Icons.chevron_right_rounded,
                                                  size: 16,
                                                  color: cs.onSurfaceVariant
                                                      .withValues(alpha: 0.35),
                                                ),
                                              ],
                                            ),
                                          ),
                                        );
                                      },
                                    ),
                            ),
                          ],
                        );
                      },
                    );
                  },
                );
              },
            );
          }

          Widget miniMonthGrid() {
            return Padding(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 12),
              child: calendarUI.buildCalendar(
                context,
                forcedViewMode: 'month',
                showMonthAgenda: false,
              ),
            );
          }

          return LayoutBuilder(
            builder: (context, constraints) {
              final stacked = constraints.maxWidth < 1180;
              // Shared state: no event/add/edit mode active
              final noEventSelected = _panelView == _SidePanelView.miniCalendar;
              final detailTrailing = IconButton(
                tooltip: 'Cerrar',
                onPressed: () {
                  setState(() {
                    _viewingEvent = null;
                    _editingEvent = null;
                    _panelView = _SidePanelView.miniCalendar;
                  });
                },
                icon: const Icon(Icons.close_rounded),
              );

              if (stacked) {
                return Column(
                  children: [
                    SizedBox(
                      height: 320,
                      child: miniPanelShell(
                        title: loc.sectionOverview,
                        child: miniMonthGrid(),
                      ),
                    ),
                    const SizedBox(height: 12),
                    // When event selected: show event list above details
                    if (!noEventSelected) ...[
                      SizedBox(
                        height: 280,
                        child: miniPanelShell(
                          title: 'Eventos del dia',
                          child: miniCalendarEventList(),
                        ),
                      ),
                      const SizedBox(height: 12),
                    ],
                    // Full workspace or details panel
                    Expanded(
                      child: miniPanelShell(
                        title: noEventSelected
                            ? 'Eventos del dia'
                            : miniCalendarDetailTitle(),
                        trailing: noEventSelected ? null : detailTrailing,
                        child: noEventSelected
                            ? miniCalendarEventList()
                            : miniCalendarDetailPanel(),
                      ),
                    ),
                  ],
                );
              }

              // Wide layout: Calendar 30% | Workspace 70%
              return Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Calendar panel — fixed 30%
                  Expanded(
                    flex: 12,
                    child: miniPanelShell(
                      title: loc.sectionOverview,
                      child: miniMonthGrid(),
                    ),
                  ),
                  Container(
                    width: 1,
                    margin: const EdgeInsets.symmetric(horizontal: 10),
                    color: cs.outlineVariant.withValues(alpha: 0.35),
                  ),
                  // Dynamic workspace — 70%
                  // No event: full workspace (date header + events/empty+CTA)
                  // Event active: events list | detail panel split
                  Expanded(
                    flex: 13,
                    child: noEventSelected
                        ? miniPanelShell(
                            title: 'Eventos del dia',
                            child: miniCalendarEventList(),
                          )
                        : Row(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              Expanded(
                                flex: 4,
                                child: miniPanelShell(
                                  title: 'Eventos del dia',
                                  child: miniCalendarEventList(),
                                ),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                flex: 5,
                                child: miniPanelShell(
                                  title: miniCalendarDetailTitle(),
                                  trailing: detailTrailing,
                                  child: HexoraMenuContentTransition.tab(
                                    transitionKey: _panelView,
                                    child: miniCalendarDetailPanel(),
                                  ),
                                ),
                              ),
                            ],
                          ),
                  ),
                ],
              );
            },
          );
        }

        String calendarRightPanelTitle() {
          switch (_panelView) {
            case _SidePanelView.addEvent:
              return loc.addEvent;
            case _SidePanelView.viewEvent:
              return loc.details;
            case _SidePanelView.editEvent:
              return loc.edit;
            default:
              return Localizations.localeOf(context).languageCode == 'es'
                  ? 'Detalles del evento'
                  : 'Event details';
          }
        }

        Widget calendarRightPanelContent() {
          switch (_panelView) {
            case _SidePanelView.addEvent:
              return AddEventScreen(
                group: currentGroup,
                embedded: true,
                useStickyFooter: true,
                initialStartDate: _pendingAddEventStart,
                initialEndDate: _pendingAddEventEnd,
                onCancel: () => setState(
                  () => _panelView = _SidePanelView.upcoming,
                ),
                onCreated: () async {
                  await _refreshCalendarOnly();
                },
              );
            case _SidePanelView.viewEvent:
              if (_viewingEvent == null) {
                return Center(
                  child: Text(
                    loc.noEventsFoundForDate,
                    style: typo.bodySmall.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                );
              }
              return EventDetailScreen(
                event: _viewingEvent!,
                onEdit: () => _openEditEventInline(_viewingEvent!),
                onDelete: () async {
                  final ev = _viewingEvent!;
                  await _c.actionManager?.removeEvent(ev, true);
                  if (!mounted) return;
                  setState(() {
                    _viewingEvent = null;
                    _panelView = _SidePanelView.upcoming;
                  });
                },
              );
            case _SidePanelView.editEvent:
              if (_editingEvent == null) {
                return Center(
                  child: Text(
                    loc.noEventsFoundForDate,
                    style: typo.bodySmall.copyWith(
                      color: cs.onSurfaceVariant,
                    ),
                  ),
                );
              }
              return Provider<EventDomain>.value(
                value: context.read<EventDomain>(),
                child: EditEventScreen(
                  event: _editingEvent!,
                  embedded: true,
                  onSaved: () {
                    if (!mounted) return;
                    setState(() {
                      _editingEvent = null;
                      _panelView = _SidePanelView.upcoming;
                    });
                  },
                ),
              );
            default:
              // The empty state is CalendarEmptyDetailsCard (see below).
              return const SizedBox.shrink();
          }
        }

        Widget calendarRightPanel() {
          void close() => setState(() => _rightPanelCollapsed = true);
          final hasContent = _panelView == _SidePanelView.addEvent ||
              _panelView == _SidePanelView.viewEvent ||
              _panelView == _SidePanelView.editEvent;
          if (hasContent) {
            return CalendarDetailsCard(
              title: calendarRightPanelTitle(),
              onClose: close,
              child: calendarRightPanelContent(),
            );
          }
          final es = Localizations.localeOf(context).languageCode == 'es';
          return CalendarEmptyDetailsCard(
            title: calendarRightPanelTitle(),
            message: es ? 'Ningún evento seleccionado' : 'No event selected',
            hint: es
                ? 'Selecciona un evento del calendario para consultar sus detalles.'
                : 'Select an event in the calendar to see its details.',
            actionsTitle: es ? 'Acciones rápidas' : 'Quick actions',
            onClose: close,
            actions: [
              // "New event" is already the primary action in the expanded
              // sidebar; only repeat it here when the sidebar is collapsed.
              if (canAddEvents && _leftCollapsed)
                CalendarQuickAction(
                  key: const ValueKey('calendar-quick-add'),
                  icon: LucideIcons.plus,
                  label: loc.addEvent,
                  onPressed: () => _openAddEvent(currentGroup),
                ),
              CalendarQuickAction(
                key: const ValueKey('calendar-quick-upcoming'),
                icon: LucideIcons.calendarClock,
                label: loc.sectionUpcoming,
                onPressed: () => _onSideMenuChanged('upcoming'),
              ),
              CalendarQuickAction(
                key: const ValueKey('calendar-quick-tasks'),
                icon: LucideIcons.listChecks,
                label: loc.tasks,
                onPressed: () => _onSideMenuChanged('tasks'),
              ),
            ],
          );
        }

        String sectionTitle() {
          switch (_selectedSideMenu) {
            case 'week':
              return loc.tabWeek;
            case 'day':
              return loc.tabDay;
            case 'agenda':
              return loc.tabAgenda;
            case 'month':
              return loc.tabMonth;
            case 'upcoming':
              return loc.sectionUpcoming;
            case 'completed':
              return loc.completedEventsSectionTitle;
            case 'insights':
              return loc.insightsTitle;
            case 'mini_calendar':
              return loc.sectionOverview;
            case 'tasks':
              return loc.tasks;
            default:
              return loc.calendarTitle;
          }
        }

        Widget sectionContent() {
          switch (_selectedSideMenu) {
            case 'upcoming':
              // The calendar's panel already titles this section and links
              // to the calendar, so the agenda shows only its content.
              return AgendaScreen(
                groupId: currentGroup.id,
                embedded: true,
                showTitle: false,
                showCalendarShortcut: false,
              );
            case 'completed':
              return GroupUndoneEventsScreen(
                group: currentGroup,
                user: currentUser,
                role: currentRole,
                embedded: true,
              );
            case 'insights':
              return InsightsInlinePanel(group: currentGroup);
            case 'mini_calendar':
              return miniCalendarPanel();
            case 'tasks':
              return CalendarTasksScreen(group: currentGroup);
            default:
              return Center(
                child: Text(
                  loc.noEventsFoundForDate,
                  style: typo.bodySmall.copyWith(
                    color: cs.onSurfaceVariant,
                  ),
                ),
              );
          }
        }

        final isCalendarSection = _selectedSideMenu == 'week' ||
            _selectedSideMenu == 'day' ||
            _selectedSideMenu == 'agenda' ||
            _selectedSideMenu == 'month';

        final showCalendarTopBar = !(widget.embedded && kIsWeb);
        final scaffold = Scaffold(
          appBar: showCalendarTopBar
              ? CalendarTopBar(
                  title: currentGroup.name,
                  showTabs: !isWide,
                  tabs: isWide
                      ? const []
                      : CalendarTabs.build(context, large: true),
                  onTabChanged: isWide
                      ? null
                      : (index) => CalendarTabs.handleTabChanged(_c, index),
                  actions: isWide
                      ? [
                          Padding(
                            padding: const EdgeInsets.only(right: 8),
                            child: canAddEvents
                                ? Container(
                                    decoration: BoxDecoration(
                                      color: Colors.transparent,
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(
                                        color: cs.outlineVariant
                                            .withValues(alpha: 0.6),
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        IconButton(
                                          icon:
                                              const Icon(Icons.refresh_rounded),
                                          tooltip: loc.refreshButton,
                                          onPressed: _c.loading.value
                                              ? null
                                              : () async {
                                                  await _c.loadData(
                                                      initialGroup:
                                                          currentGroup);
                                                  if (mounted) setState(() {});
                                                },
                                        ),
                                        Container(
                                          width: 1,
                                          height: 24,
                                          color: cs.outlineVariant
                                              .withValues(alpha: 0.6),
                                        ),
                                        TextButton.icon(
                                          onPressed: () =>
                                              _openAddEvent(currentGroup),
                                          icon: const Icon(Icons.add_rounded,
                                              size: 16),
                                          label: Text(
                                            loc.addEvent,
                                            style: typo.bodySmall.copyWith(
                                              fontWeight: FontWeight.w700,
                                              fontSize: 12,
                                            ),
                                          ),
                                          style: TextButton.styleFrom(
                                            foregroundColor: cs.onPrimary,
                                            backgroundColor: cs.primary,
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 10,
                                              vertical: 6,
                                            ),
                                            shape: const StadiumBorder(),
                                          ),
                                        ),
                                        const SizedBox(width: 4),
                                      ],
                                    ),
                                  )
                                : IconButton(
                                    icon: const Icon(Icons.refresh_rounded),
                                    tooltip: loc.refreshButton,
                                    onPressed: _c.loading.value
                                        ? null
                                        : () async {
                                            await _c.loadData(
                                                initialGroup: currentGroup);
                                            if (mounted) setState(() {});
                                          },
                                  ),
                          ),
                        ]
                      : [
                          IconButton(
                            key: const ValueKey('calendar-ai-chat-button'),
                            tooltip:
                                Localizations.localeOf(context).languageCode ==
                                        'es'
                                    ? 'Planificar con IA'
                                    : 'Plan with AI',
                            onPressed: () => _openCalendarChat(currentGroup),
                            icon: const Icon(Icons.auto_awesome_rounded),
                          ),
                        ],
                  onToggleLeftPanel: null,
                  leftPanelCollapsed: false,
                  showWeatherToggle: true,
                  weatherIconsEnabled: _weatherIconsEnabled,
                  onWeatherToggle: _toggleWeatherIcons,
                )
              : null,
          backgroundColor: workspaceCanvas,
          body: SafeArea(
            child: isWide
                ? Padding(
                    padding: EdgeInsets.zero,
                    child: Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        calendarSidebar(),
                        Expanded(
                          child: WorkspaceMainContent(
                            child: Padding(
                              padding: const EdgeInsets.all(12),
                              child: HexoraMenuContentTransition.submenu(
                                // Switching between Día/Semana/Mes/Agenda keeps
                                // the toolbar still; only the grid fades.
                                transitionKey: isCalendarSection
                                    ? 'calendar-views'
                                    : _selectedSideMenu,
                                child: isCalendarSection
                                    ? Row(
                                        crossAxisAlignment:
                                            CrossAxisAlignment.stretch,
                                        children: [
                                          // Center: white toolbar + white
                                          // grid on the light-blue canvas.
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.stretch,
                                              children: [
                                                CalendarToolbarCard(
                                                  actions:
                                                      calendarHeaderActions(),
                                                ),
                                                const SizedBox(height: 10),
                                                Expanded(
                                                  child: CalendarSurfaceCard(
                                                    key: const ValueKey(
                                                        'calendar-grid-card'),
                                                    padding:
                                                        const EdgeInsets.all(4),
                                                    child:
                                                        HexoraMenuContentTransition(
                                                      key: const ValueKey(
                                                          'calendar-grid-fade'),
                                                      transitionKey:
                                                          _selectedSideMenu,
                                                      duration: HexoraMotion
                                                          .navigation,
                                                      curve: HexoraMotion.enter,
                                                      initialOpacity: 0.55,
                                                      child: calendarContent(
                                                        showActions: false,
                                                        showPresenceStrip:
                                                            false,
                                                      ),
                                                    ),
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          if (!_rightPanelCollapsed)
                                            const SizedBox(width: 12),
                                          Visibility(
                                            visible: !_rightPanelCollapsed,
                                            maintainState: true,
                                            child: SizedBox(
                                              width: HexoraDimensions
                                                  .calendarPanel,
                                              child: HexoraMenuContentTransition
                                                  .tab(
                                                transitionKey: _panelView,
                                                child: calendarRightPanel(),
                                              ),
                                            ),
                                          ),
                                        ],
                                      )
                                    : FolderPanel(
                                        title: sectionTitle(),
                                        showTab: true,
                                        child: sectionContent(),
                                      ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  )
                : WorkspaceMainContent(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(6, 6, 6, 6),
                      child: compactCalendarContent(),
                    ),
                  ),
          ),
        );

        return CalendarTabsTheme(
          child: isWide
              ? scaffold
              : DefaultTabController(
                  length: 4,
                  initialIndex: 1,
                  child: scaffold,
                ),
        );
      },
    );
  }

  @override
  void dispose() {
    widget.onActionsReady?.call(null);
    _leftCollapsedNotifier.dispose();
    _c.dispose();
    super.dispose();
  }
}
