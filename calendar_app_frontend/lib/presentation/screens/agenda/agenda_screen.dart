import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/calendar/agenda_model.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/navigation/main_scaffold.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/agenda/agenda_data.dart';
import 'package:hexora/presentation/screens/agenda/widgets/agenda_workspace.dart';
import 'package:hexora/presentation/screens/calendar/screens/calendar/utils/group_permissions_helper.dart';
import 'package:hexora/presentation/screens/events/screens/actions/add_screen/screen/add_event_dialog.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:provider/provider.dart';

/// Operational agenda for one business: the upcoming work of a 14 or 30 day
/// period, with statistics, a date strip, filters and a grouped event list.
///
/// Embedded in the workspace (or the calendar) it renders only its content.
/// As a standalone route it has no separate app bar: its own header carries
/// the back action, so the title is never duplicated.
class AgendaScreen extends StatefulWidget {
  final String? groupId;
  final bool showBottomNav;
  final bool embedded;
  final String? groupName;

  /// The business, when the caller has it (for example from route
  /// arguments). Otherwise the selected business from [GroupDomain] is used.
  final Group? group;

  /// Opens the business calendar. When null, standalone routes push the
  /// calendar route; set [showCalendarShortcut] to false to hide the action
  /// (for example when the agenda already lives inside the calendar).
  final VoidCallback? onOpenCalendar;
  final bool showCalendarShortcut;

  /// Hide the "Agenda" title when the host already shows one.
  final bool showTitle;

  /// Data access; defaults to the app's domains and APIs.
  final AgendaDataSource? dataSource;

  const AgendaScreen({
    super.key,
    this.groupId,
    this.groupName,
    this.group,
    this.showBottomNav = false,
    this.embedded = false,
    this.onOpenCalendar,
    this.showCalendarShortcut = true,
    this.showTitle = true,
    this.dataSource,
  });

  @override
  State<AgendaScreen> createState() => _AgendaScreenState();
}

class _AgendaScreenState extends State<AgendaScreen> {
  bool _loading = true;
  String? _error;
  List<AgendaItem> _items = [];
  AgendaDirectory _directory = AgendaDirectory.empty;
  String? _directoryGroupId;
  int _daysRange = 14;
  late DateTime _rangeStart = _today();
  DateTime? _selectedDay;
  String? _selectedEventId;
  AgendaFilters _filters = const AgendaFilters();
  int _loadGeneration = 0;

  static DateTime _today() => DateUtils.dateOnly(DateTime.now());

  AgendaDataSource get _source =>
      widget.dataSource ?? ContextAgendaDataSource(context);

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _loadAgenda();
    });
  }

  @override
  void didUpdateWidget(covariant AgendaScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.groupId != widget.groupId) {
      _filters = const AgendaFilters();
      _selectedDay = null;
      _selectedEventId = null;
      _loadAgenda();
    }
  }

  String? _resolveGroupId() {
    final explicit = widget.groupId;
    if (explicit != null && explicit.isNotEmpty) return explicit;
    try {
      final fallback = context.read<GroupDomain>().currentGroup?.id;
      if (fallback != null && fallback.isNotEmpty) return fallback;
    } catch (_) {}
    return null;
  }

  Group? _currentGroup() {
    final explicit = widget.group;
    if (explicit != null && explicit.id == _resolveGroupId()) return explicit;
    try {
      final group = context.read<GroupDomain>().currentGroup;
      if (group != null && group.id == _resolveGroupId()) return group;
    } on ProviderNotFoundException {
      // Focused routes may supply only a group id.
    }
    return null;
  }

  Future<void> _loadAgenda() async {
    if (!mounted) return;
    final generation = ++_loadGeneration;
    final gid = _resolveGroupId();

    if (gid == null || gid.isEmpty) {
      setState(() {
        _loading = false;
        _error = null;
        _items = const [];
      });
      return;
    }

    if (_directoryGroupId != gid) {
      _directoryGroupId = gid;
      _directory = AgendaDirectory.empty;
      _loadDirectory(gid);
    }

    try {
      setState(() => _loading = true);
      final events = await _source.loadEvents(gid, _rangeStart, _daysRange);
      if (!mounted || generation != _loadGeneration) return;
      setState(() {
        _items = buildAgendaItems(events, Theme.of(context));
        _error = null;
        _loading = false;
        if (_selectedEventId != null &&
            !_items.any((i) => i.event.id == _selectedEventId)) {
          _selectedEventId = null;
        }
      });
    } catch (e) {
      if (!mounted || generation != _loadGeneration) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  /// Names for clients, services and members. Loaded once per business and
  /// never blocks the list.
  Future<void> _loadDirectory(String gid) async {
    try {
      final directory = await _source.loadDirectory(gid);
      if (!mounted || _directoryGroupId != gid) return;
      setState(() => _directory = directory);
    } catch (_) {
      // Rows simply omit the names.
    }
  }

  void _setRange({DateTime? start, int? days}) {
    setState(() {
      if (start != null) _rangeStart = start;
      if (days != null) _daysRange = days;
      final end = _rangeStart.add(Duration(days: _daysRange));
      final day = _selectedDay;
      if (day != null && (day.isBefore(_rangeStart) || !day.isBefore(end))) {
        _selectedDay = null;
      }
      _selectedEventId = null;
    });
    _loadAgenda();
  }

  Future<void> _createEvent(Group group) async {
    final wide = MediaQuery.sizeOf(context).width >= kAddEventDialogMinWidth;
    final day = _selectedDay;
    DateTime? start;
    if (day != null && day != _today()) {
      start = DateTime(day.year, day.month, day.day, 9);
    }
    if (wide) {
      final added = await showAddEventDialog(
        context,
        group: group,
        start: start,
        end: start?.add(const Duration(hours: 1)),
      );
      if (added == true && mounted) await _loadAgenda();
      return;
    }
    await Navigator.pushNamed(context, AppRoutes.addEvent, arguments: group);
    if (mounted) await _loadAgenda();
  }

  /// Existing event screen: details, editing and completion live there.
  Future<void> _openEvent(Event event) async {
    await Navigator.pushNamed(context, AppRoutes.eventDetail, arguments: event);
    if (mounted) await _loadAgenda();
  }

  @override
  Widget build(BuildContext context) {
    final loc = AppLocalizations.of(context)!;
    final gid = _resolveGroupId();
    final group = _currentGroup();
    var canCreateEvent = false;
    if (group != null) {
      try {
        final user = context.read<UserDomain>().user;
        canCreateEvent =
            user != null && GroupPermissionHelper.canAddEvents(user, group);
      } on ProviderNotFoundException {
        // Focused routes may not mount the user domain.
      }
    }

    VoidCallback? openCalendar;
    if (widget.showCalendarShortcut) {
      openCalendar = widget.onOpenCalendar ??
          (group == null
              ? null
              : () => Navigator.pushNamed(
                    context,
                    AppRoutes.groupCalendar,
                    arguments: group,
                  ));
    }

    final standalone = !widget.embedded && !widget.showBottomNav;
    final today = _today();
    final body = AgendaWorkspace(
      items: _items,
      directory: _directory,
      filters: _filters,
      onFiltersChanged: (f) => setState(() {
        _filters = f;
        _selectedEventId = null;
      }),
      rangeStart: _rangeStart,
      daysRange: _daysRange,
      onRangeChanged: (days) => _setRange(days: days),
      onPreviousPeriod: _rangeStart.isAfter(today)
          ? () {
              final previous = _rangeStart.subtract(Duration(days: _daysRange));
              _setRange(start: previous.isBefore(today) ? today : previous);
            }
          : null,
      onNextPeriod: () =>
          _setRange(start: _rangeStart.add(Duration(days: _daysRange))),
      onToday: _rangeStart == today ? null : () => _setRange(start: today),
      selectedDay: _selectedDay,
      onSelectDay: (day) => setState(() {
        _selectedDay = day;
        _selectedEventId = null;
      }),
      selectedEventId: _selectedEventId,
      onSelectEvent: (item) =>
          setState(() => _selectedEventId = item?.event.id),
      onOpenEvent: (item) => _openEvent(item.event),
      onRefresh: _loadAgenda,
      onCreateEvent:
          canCreateEvent && group != null ? () => _createEvent(group) : null,
      onOpenCalendar: openCalendar,
      onBack: standalone && Navigator.of(context).canPop()
          ? () => Navigator.of(context).maybePop()
          : null,
      onChooseGroup: gid == null
          ? () => Navigator.pushNamed(context, AppRoutes.showGroups)
              .then((_) => _loadAgenda())
          : null,
      showTitle: widget.showTitle,
      subtitle: widget.groupName ?? widget.group?.name,
      loading: _loading && gid != null,
      error: _error,
    );

    if (widget.embedded) return body;

    if (widget.showBottomNav) {
      return MainScaffold(
        title: widget.groupName == null
            ? loc.agenda
            : '${loc.agenda} · ${widget.groupName}',
        leading: const BackButton(),
        showAppBar: true,
        showBottomNavAndFab: widget.showBottomNav,
        body: body,
      );
    }

    final theme = Theme.of(context);
    return Scaffold(
      backgroundColor: theme.brightness == Brightness.dark
          ? theme.scaffoldBackgroundColor
          : AppColors.workspaceCanvas,
      body: SafeArea(child: body),
    );
  }
}
