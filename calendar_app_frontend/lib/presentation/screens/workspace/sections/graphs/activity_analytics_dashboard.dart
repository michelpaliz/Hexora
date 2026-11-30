import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/enum/insights_types.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/sections/bar/insights_bar_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/sections/filter/insights_filter_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/widgets/dimension_tabs.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/service_catalog/service_api_client.dart';
import 'package:hexora/services/user/domain/user_agenda_domain.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

DateTime _shiftMonths(DateTime value, int months) {
  final target = DateTime(value.year, value.month + months);
  final day = value.day.clamp(
    1,
    DateUtils.getDaysInMonth(target.year, target.month),
  );
  return DateTime(target.year, target.month, day);
}

@visibleForTesting
DateTimeRange resolveActivityInsightsRange({
  required RangePreset preset,
  required ActivityDataMode mode,
  required DateTime now,
  DateTimeRange? customRange,
}) {
  final today = DateTime(now.year, now.month, now.day);
  if (preset == RangePreset.custom && customRange != null) return customRange;

  Duration? duration;
  switch (preset) {
    case RangePreset.d7:
      duration = const Duration(days: 6);
      break;
    case RangePreset.d30:
      duration = const Duration(days: 29);
      break;
    case RangePreset.m3:
    case RangePreset.m4:
    case RangePreset.m6:
    case RangePreset.y1:
    case RangePreset.ytd:
    case RangePreset.custom:
      break;
  }
  if (duration != null) {
    return mode == ActivityDataMode.historical
        ? DateTimeRange(start: today.subtract(duration), end: today)
        : DateTimeRange(start: today, end: today.add(duration));
  }

  DateTime boundary;
  switch (preset) {
    case RangePreset.m3:
      boundary = _shiftMonths(
        today,
        mode == ActivityDataMode.historical ? -3 : 3,
      );
      break;
    case RangePreset.m4:
      boundary = _shiftMonths(
        today,
        mode == ActivityDataMode.historical ? -4 : 4,
      );
      break;
    case RangePreset.m6:
      boundary = _shiftMonths(
        today,
        mode == ActivityDataMode.historical ? -6 : 6,
      );
      break;
    case RangePreset.y1:
      boundary = _shiftMonths(
        today,
        mode == ActivityDataMode.historical ? -12 : 12,
      );
      break;
    case RangePreset.ytd:
      boundary = mode == ActivityDataMode.historical
          ? DateTime(today.year, 1, 1)
          : DateTime(today.year, 12, 31);
      break;
    case RangePreset.custom:
    case RangePreset.d7:
    case RangePreset.d30:
      boundary = mode == ActivityDataMode.historical
          ? today.subtract(const Duration(days: 29))
          : today.add(const Duration(days: 29));
      break;
  }
  return mode == ActivityDataMode.historical
      ? DateTimeRange(start: boundary, end: today)
      : DateTimeRange(start: today, end: boundary);
}

bool _isCancelled(Event event) {
  final status = event.status?.trim().toLowerCase();
  return status == 'cancelled' || status == 'canceled';
}

@visibleForTesting
bool activityEventMatchesMode(
  Event event,
  ActivityDataMode mode,
  DateTime now,
) {
  if (_isCancelled(event)) return false;
  final start = event.startDate.toLocal();
  final end = event.endDate.toLocal();
  return mode == ActivityDataMode.historical
      ? !end.isAfter(now)
      : !start.isBefore(now);
}

@visibleForTesting
int activityEventMinutes(
  Event event,
  ActivityDataMode mode,
  DateTimeRange range,
) {
  final values = event.visitServices
      .map((service) => mode == ActivityDataMode.historical
          ? service.actualMinutes
          : service.plannedMinutes)
      .whereType<int>()
      .toList();
  if (values.isNotEmpty) {
    return values
        .fold<int>(0, (sum, value) => sum + value)
        .clamp(0, 1 << 31)
        .toInt();
  }

  final rangeEnd = DateTime(range.end.year, range.end.month, range.end.day)
      .add(const Duration(days: 1));
  final eventStart = event.startDate.toLocal();
  final eventEnd = event.endDate.toLocal();
  final start = eventStart.isBefore(range.start) ? range.start : eventStart;
  final end = eventEnd.isAfter(rangeEnd) ? rangeEnd : eventEnd;
  return end.isAfter(start) ? end.difference(start).inMinutes : 0;
}

class ActivityBreakdownRow {
  const ActivityBreakdownRow({
    required this.id,
    required this.label,
    required this.events,
    required this.minutes,
  });

  final String id;
  final String label;
  final int events;
  final int minutes;
  int get averageMinutes => events == 0 ? 0 : (minutes / events).round();
}

class _AnalyticsData {
  const _AnalyticsData({
    required this.minutesByDay,
    required this.rows,
  });

  final Map<DateTime, int> minutesByDay;
  final List<ActivityBreakdownRow> rows;
  int get totalMinutes =>
      minutesByDay.values.fold<int>(0, (sum, value) => sum + value);
  int get activeDays => minutesByDay.values.where((value) => value > 0).length;
}

enum _BreakdownSort { label, events, total, average, share }

class ActivityAnalyticsDashboard extends StatefulWidget {
  const ActivityAnalyticsDashboard({
    super.key,
    required this.group,
    this.showPageHeader = true,
  });

  final Group group;
  final bool showPageHeader;

  @override
  State<ActivityAnalyticsDashboard> createState() =>
      _ActivityAnalyticsDashboardState();
}

class _ActivityAnalyticsDashboardState
    extends State<ActivityAnalyticsDashboard> {
  bool _loading = true;
  bool _refreshing = false;
  String? _error;
  int _loadRevision = 0;

  RangePreset _preset = RangePreset.m3;
  ActivityDataMode _dataMode = ActivityDataMode.historical;
  Dimension _dimension = Dimension.clients;
  DateTimeRange? _historicalCustomRange;
  DateTimeRange? _plannedCustomRange;
  List<Event> _events = const [];
  Map<String, String> _clientNames = const {};
  Map<String, String> _serviceNames = const {};
  String _query = '';
  _BreakdownSort _sort = _BreakdownSort.total;
  bool _ascending = false;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant ActivityAnalyticsDashboard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id == widget.group.id) return;
    _loadRevision++;
    _events = const [];
    _clientNames = const {};
    _serviceNames = const {};
    _load();
  }

  DateTimeRange? get _customRange => _dataMode == ActivityDataMode.historical
      ? _historicalCustomRange
      : _plannedCustomRange;

  DateTimeRange _range(DateTime now) => resolveActivityInsightsRange(
        preset: _preset,
        mode: _dataMode,
        now: now,
        customRange: _customRange,
      );

  DateTime _endExclusive(DateTime value) =>
      DateTime(value.year, value.month, value.day).add(const Duration(days: 1));

  Future<void> _load() async {
    final revision = ++_loadRevision;
    final groupId = widget.group.id;
    if (mounted) {
      setState(() {
        _refreshing = _events.isNotEmpty;
        _loading = _events.isEmpty;
        _error = null;
      });
    }
    try {
      final now = DateTime.now();
      final range = _range(now);
      final results = await Future.wait<dynamic>([
        context.read<UserAgendaDomain>().fetchWorkItems(
          groupId: groupId,
          from: range.start,
          to: _endExclusive(range.end),
          types: const ['work_visit', 'work_service'],
        ),
        ClientsApi().list(groupId: groupId, active: null),
        ServiceApi().list(groupId: groupId, active: null),
      ]);
      final events = (results[0] as List<Event>)
          .where((event) =>
              event.groupId == groupId &&
              activityEventMatchesMode(event, _dataMode, now))
          .toList();
      final clients = results[1] as List<dynamic>;
      final services = results[2] as List<dynamic>;
      if (!mounted || revision != _loadRevision || widget.group.id != groupId) {
        return;
      }
      setState(() {
        _events = events;
        _clientNames = {
          for (final client in clients)
            client.id: client.name?.toString().trim().isNotEmpty == true
                ? client.name.toString().trim()
                : client.id.toString(),
        };
        _serviceNames = {
          for (final service in services)
            service.id: service.name?.toString().trim().isNotEmpty == true
                ? service.name.toString().trim()
                : service.id.toString(),
        };
        _loading = false;
        _refreshing = false;
      });
    } catch (error) {
      if (!mounted || revision != _loadRevision) return;
      setState(() {
        _error = error.toString();
        _loading = false;
        _refreshing = false;
      });
    }
  }

  _AnalyticsData _analytics(DateTimeRange range) {
    final byDay = <DateTime, int>{};
    final buckets = <String, ({int events, int minutes})>{};
    for (final event in _events) {
      final minutes = activityEventMinutes(event, _dataMode, range);
      if (minutes <= 0) continue;
      final local = event.startDate.toLocal();
      final day = DateTime(local.year, local.month, local.day);
      byDay.update(day, (value) => value + minutes, ifAbsent: () => minutes);

      if (_dimension == Dimension.clients) {
        final id = event.clientId;
        if (id == null || id.isEmpty) continue;
        final current = buckets[id] ?? (events: 0, minutes: 0);
        buckets[id] = (
          events: current.events + 1,
          minutes: current.minutes + minutes,
        );
        continue;
      }

      final serviceMinutes = <String, int>{};
      for (final service in event.visitServices) {
        final value = _dataMode == ActivityDataMode.historical
            ? service.actualMinutes
            : service.plannedMinutes;
        if (service.serviceId.isNotEmpty && value != null && value > 0) {
          serviceMinutes.update(
            service.serviceId,
            (current) => current + value,
            ifAbsent: () => value,
          );
        }
      }
      if (serviceMinutes.isEmpty) {
        final id = event.primaryServiceId ??
            (event.visitServices.isEmpty
                ? null
                : event.visitServices.first.serviceId);
        if (id != null && id.isNotEmpty) serviceMinutes[id] = minutes;
      }
      for (final entry in serviceMinutes.entries) {
        final current = buckets[entry.key] ?? (events: 0, minutes: 0);
        buckets[entry.key] = (
          events: current.events + 1,
          minutes: current.minutes + entry.value,
        );
      }
    }
    final names =
        _dimension == Dimension.clients ? _clientNames : _serviceNames;
    final days = byDay.entries.toList()..sort((a, b) => a.key.compareTo(b.key));
    final rows = buckets.entries
        .map((entry) => ActivityBreakdownRow(
              id: entry.key,
              label: names[entry.key] ?? entry.key,
              events: entry.value.events,
              minutes: entry.value.minutes,
            ))
        .toList();
    return _AnalyticsData(
      minutesByDay: {for (final entry in days) entry.key: entry.value},
      rows: rows,
    );
  }

  Future<void> _pickCustomRange() async {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final historical = _dataMode == ActivityDataMode.historical;
    final picked = await showDateRangePicker(
      context: context,
      firstDate: historical ? DateTime(today.year - 5) : today,
      lastDate: historical ? today : DateTime(today.year + 3),
      initialDateRange: _range(now),
      helpText: AppLocalizations.of(context)!.dateRangeCustom,
    );
    if (!mounted || picked == null) return;
    setState(() {
      _preset = RangePreset.custom;
      if (historical) {
        _historicalCustomRange = picked;
      } else {
        _plannedCustomRange = picked;
      }
    });
    _load();
  }

  void _setMode(ActivityDataMode mode) {
    if (mode == _dataMode) return;
    if (_preset == RangePreset.custom) {
      final now = DateTime.now();
      final today = DateTime(now.year, now.month, now.day);
      final current = _customRange;
      if (current != null) {
        final days = current.end.difference(current.start).inDays;
        if (mode == ActivityDataMode.historical &&
            _historicalCustomRange == null) {
          _historicalCustomRange = DateTimeRange(
            start: today.subtract(Duration(days: days)),
            end: today,
          );
        } else if (mode == ActivityDataMode.planned &&
            _plannedCustomRange == null) {
          _plannedCustomRange = DateTimeRange(
            start: today,
            end: today.add(Duration(days: days)),
          );
        }
      }
    }
    setState(() {
      _dataMode = mode;
      _query = '';
    });
    _load();
  }

  String _duration(int minutes) {
    final hours = minutes ~/ 60;
    final remainder = minutes % 60;
    if (hours == 0) return '${remainder}m';
    if (remainder == 0) return '${hours}h';
    return '${hours}h ${remainder}m';
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final now = DateTime.now();
    final range = _range(now);
    final data = _analytics(range);
    final locale = l.localeName;
    final rangeText =
        '${DateFormat.yMMMd(locale).format(range.start)} – ${DateFormat.yMMMd(locale).format(range.end)}';
    final longRange = range.end.difference(range.start).inDays > 180;
    final dayFormatter = DateFormat(longRange ? 'MMM d, yy' : 'MMM d', locale);
    final minutesByDay = {
      for (final entry in data.minutesByDay.entries)
        dayFormatter.format(entry.key): entry.value,
    };
    final minutesByDimension = {
      for (final row in data.rows) row.label: row.minutes,
    };
    final topRows = data.rows.toList()
      ..sort((a, b) => b.minutes.compareTo(a.minutes));
    final top = topRows.isEmpty ? null : topRows.first;
    final average = data.activeDays == 0
        ? 0
        : (data.totalMinutes / data.activeDays).round();
    final emptyTitle = _dataMode == ActivityDataMode.historical
        ? l.activityNoRecordedTitle
        : l.activityNoPlannedTitle;
    final emptyBody = _dataMode == ActivityDataMode.historical
        ? l.activityNoRecordedBody
        : l.activityNoPlannedBody;

    final canvas = theme.brightness == Brightness.dark
        ? theme.scaffoldBackgroundColor
        : AppColors.workspaceCanvas;

    return ColoredBox(
      color: canvas,
      child: LayoutBuilder(builder: (context, constraints) {
        final horizontalCharts = constraints.maxWidth >= 900;
        return ListView(
          key: const ValueKey('activity-analytics-dashboard'),
          padding: EdgeInsets.fromLTRB(
            constraints.maxWidth < 700 ? 12 : 20,
            16,
            constraints.maxWidth < 700 ? 12 : 20,
            28,
          ),
          children: [
            if (widget.showPageHeader)
              _PageHeader(
                title: l.activityAnalyticsTitle,
                subtitle: l.activityAnalyticsSubtitle,
                refreshing: _refreshing,
                onRefresh: _load,
              ),
            if (widget.showPageHeader) const SizedBox(height: 14),
            _AnalysisToolbar(
              dimension: _dimension,
              dataMode: _dataMode,
              onDimensionChanged: (value) => setState(() {
                _dimension = value;
                _query = '';
              }),
              onModeChanged: _setMode,
            ),
            const SizedBox(height: 10),
            InsightsFiltersSection(
              preset: _preset,
              onPresetChanged: (value) {
                setState(() => _preset = value);
                _load();
              },
              onPickCustom: _pickCustomRange,
              rangeText: rangeText,
            ),
            const SizedBox(height: 14),
            if (_loading)
              const SizedBox(
                height: 280,
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_error != null && _events.isEmpty)
              _LoadError(message: l.activityLoadError, onRetry: _load)
            else ...[
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(l.activityLoadError,
                      style:
                          theme.textTheme.bodySmall?.copyWith(color: cs.error)),
                ),
              _StatsGrid(
                dimension: _dimension,
                total: _duration(data.totalMinutes),
                activeDays: '${data.activeDays}',
                average: _duration(average),
                top: top == null
                    ? '—'
                    : '${top.label} · ${_duration(top.minutes)}',
              ),
              const SizedBox(height: 14),
              if (horizontalCharts)
                SizedBox(
                  height: 320,
                  child: Row(
                    children: [
                      Expanded(
                        child: InsightsBarsCard(
                          title: locale.startsWith('es')
                              ? 'Tiempo por día'
                              : 'Time by day',
                          minutesByKey: minutesByDay,
                          sortByValue: false,
                          emptyTitle: emptyTitle,
                          emptyMessage: emptyBody,
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: InsightsBarsCard(
                          title: _dimension == Dimension.clients
                              ? l.timeByClient
                              : l.timeByService,
                          minutesByKey: minutesByDimension,
                          emptyTitle: emptyTitle,
                          emptyMessage: emptyBody,
                        ),
                      ),
                    ],
                  ),
                )
              else ...[
                SizedBox(
                  height: 300,
                  child: InsightsBarsCard(
                    title: locale.startsWith('es')
                        ? 'Tiempo por día'
                        : 'Time by day',
                    minutesByKey: minutesByDay,
                    sortByValue: false,
                    emptyTitle: emptyTitle,
                    emptyMessage: emptyBody,
                  ),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  height: 300,
                  child: InsightsBarsCard(
                    title: _dimension == Dimension.clients
                        ? l.timeByClient
                        : l.timeByService,
                    minutesByKey: minutesByDimension,
                    emptyTitle: emptyTitle,
                    emptyMessage: emptyBody,
                  ),
                ),
              ],
              const SizedBox(height: 14),
              _buildBreakdown(context, data),
            ],
          ],
        );
      }),
    );
  }

  Widget _buildBreakdown(BuildContext context, _AnalyticsData data) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    final normalized = _query.trim().toLowerCase();
    final rows = data.rows
        .where((row) =>
            normalized.isEmpty || row.label.toLowerCase().contains(normalized))
        .toList();
    int compare(ActivityBreakdownRow a, ActivityBreakdownRow b) {
      final result = switch (_sort) {
        _BreakdownSort.label => a.label.compareTo(b.label),
        _BreakdownSort.events => a.events.compareTo(b.events),
        _BreakdownSort.total => a.minutes.compareTo(b.minutes),
        _BreakdownSort.average => a.averageMinutes.compareTo(b.averageMinutes),
        _BreakdownSort.share => a.minutes.compareTo(b.minutes),
      };
      return _ascending ? result : -result;
    }

    rows.sort(compare);
    void sort(_BreakdownSort value) => setState(() {
          if (_sort == value) {
            _ascending = !_ascending;
          } else {
            _sort = value;
            _ascending = value == _BreakdownSort.label;
          }
        });

    final columns = <DataColumn>[
      DataColumn(
        label: Text(_dimension == Dimension.clients
            ? l.activityClient
            : l.activityService),
        onSort: (_, __) => sort(_BreakdownSort.label),
      ),
      DataColumn(
        numeric: true,
        label: Text(l.activityEvents),
        onSort: (_, __) => sort(_BreakdownSort.events),
      ),
      DataColumn(
        numeric: true,
        label: Text(l.activityTotalTime),
        onSort: (_, __) => sort(_BreakdownSort.total),
      ),
      DataColumn(
        numeric: true,
        label: Text(l.activityAverageDuration),
        onSort: (_, __) => sort(_BreakdownSort.average),
      ),
      DataColumn(
        numeric: true,
        label: Text(l.activityPercentTotal),
        onSort: (_, __) => sort(_BreakdownSort.share),
      ),
    ];
    final sortIndex = switch (_sort) {
      _BreakdownSort.label => 0,
      _BreakdownSort.events => 1,
      _BreakdownSort.total => 2,
      _BreakdownSort.average => 3,
      _BreakdownSort.share => 4,
    };

    return Container(
      key: const ValueKey('activity-breakdown-table'),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(12),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 12, 10),
            child: LayoutBuilder(builder: (context, constraints) {
              final title = Text(
                l.activityBreakdown,
                style: Theme.of(context)
                    .textTheme
                    .titleSmall
                    ?.copyWith(fontWeight: FontWeight.w700),
              );
              final search = SizedBox(
                width: constraints.maxWidth < 520 ? double.infinity : 260,
                height: 38,
                child: TextField(
                  key: const ValueKey('activity-breakdown-search'),
                  onChanged: (value) => setState(() => _query = value),
                  decoration: InputDecoration(
                    hintText: _dimension == Dimension.clients
                        ? l.activitySearchClients
                        : l.activitySearchServices,
                    prefixIcon: const Icon(Icons.search_rounded, size: 18),
                    isDense: true,
                    contentPadding: const EdgeInsets.symmetric(vertical: 8),
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              );
              if (constraints.maxWidth < 520) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [title, const SizedBox(height: 10), search],
                );
              }
              return Row(children: [Expanded(child: title), search]);
            }),
          ),
          Divider(height: 1, color: cs.outlineVariant.withValues(alpha: .55)),
          if (rows.isEmpty)
            Padding(
              padding: const EdgeInsets.all(28),
              child: Column(
                children: [
                  Icon(Icons.table_rows_outlined,
                      color: cs.onSurfaceVariant, size: 28),
                  const SizedBox(height: 8),
                  Text(
                    normalized.isNotEmpty
                        ? l.activityNoResultsTitle
                        : (_dataMode == ActivityDataMode.historical
                            ? l.activityNoRecordedTitle
                            : l.activityNoPlannedTitle),
                    style: Theme.of(context).textTheme.titleSmall,
                  ),
                  const SizedBox(height: 4),
                  Text(
                    normalized.isNotEmpty
                        ? l.activityNoResultsBody
                        : (_dataMode == ActivityDataMode.historical
                            ? l.activityNoRecordedBody
                            : l.activityNoPlannedBody),
                    textAlign: TextAlign.center,
                    style: Theme.of(context)
                        .textTheme
                        .bodySmall
                        ?.copyWith(color: cs.onSurfaceVariant),
                  ),
                ],
              ),
            )
          else
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: DataTable(
                sortColumnIndex: sortIndex,
                sortAscending: _ascending,
                headingRowHeight: 42,
                dataRowMinHeight: 42,
                dataRowMaxHeight: 46,
                horizontalMargin: 16,
                columnSpacing: 30,
                columns: columns,
                rows: [
                  for (final row in rows)
                    DataRow(cells: [
                      DataCell(SizedBox(
                        width: 240,
                        child: Text(row.label,
                            maxLines: 1, overflow: TextOverflow.ellipsis),
                      )),
                      DataCell(Text('${row.events}')),
                      DataCell(Text(_duration(row.minutes))),
                      DataCell(Text(_duration(row.averageMinutes))),
                      DataCell(Text(data.totalMinutes == 0
                          ? '0%'
                          : '${(row.minutes / data.totalMinutes * 100).toStringAsFixed(1)}%')),
                    ]),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

class _PageHeader extends StatelessWidget {
  const _PageHeader({
    required this.title,
    required this.subtitle,
    required this.refreshing,
    required this.onRefresh,
  });

  final String title;
  final String subtitle;
  final bool refreshing;
  final VoidCallback onRefresh;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(title,
                  style: Theme.of(context)
                      .textTheme
                      .titleLarge
                      ?.copyWith(fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(subtitle,
                  style: Theme.of(context)
                      .textTheme
                      .bodySmall
                      ?.copyWith(color: cs.onSurfaceVariant)),
            ],
          ),
        ),
        IconButton(
          tooltip: AppLocalizations.of(context)!.refresh,
          onPressed: refreshing ? null : onRefresh,
          icon: refreshing
              ? const SizedBox.square(
                  dimension: 18,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.refresh_rounded),
        ),
      ],
    );
  }
}

class _AnalysisToolbar extends StatelessWidget {
  const _AnalysisToolbar({
    required this.dimension,
    required this.dataMode,
    required this.onDimensionChanged,
    required this.onModeChanged,
  });

  final Dimension dimension;
  final ActivityDataMode dataMode;
  final ValueChanged<Dimension> onDimensionChanged;
  final ValueChanged<ActivityDataMode> onModeChanged;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;
    Widget modeButton(ActivityDataMode mode, String label) {
      final selected = dataMode == mode;
      return SizedBox(
        height: 36,
        child: TextButton.icon(
          key: ValueKey('activity-mode-${mode.name}'),
          onPressed: selected ? null : () => onModeChanged(mode),
          icon: Icon(
            mode == ActivityDataMode.historical
                ? Icons.history_rounded
                : Icons.event_available_outlined,
            size: 16,
          ),
          label: Text(label),
          style: TextButton.styleFrom(
            foregroundColor: selected ? cs.primary : cs.onSurfaceVariant,
            backgroundColor: selected
                ? cs.primaryContainer.withValues(alpha: .45)
                : Colors.transparent,
            disabledForegroundColor: cs.primary,
            padding: const EdgeInsets.symmetric(horizontal: 11),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
          ),
        ),
      );
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Wrap(
        spacing: 14,
        runSpacing: 6,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          DimensionTabs(value: dimension, onChanged: onDimensionChanged),
          Container(width: 1, height: 26, color: cs.outlineVariant),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              modeButton(ActivityDataMode.historical, l.activityHistorical),
              const SizedBox(width: 3),
              modeButton(ActivityDataMode.planned, l.activityPlanned),
            ],
          ),
        ],
      ),
    );
  }
}

class _StatsGrid extends StatelessWidget {
  const _StatsGrid({
    required this.dimension,
    required this.total,
    required this.activeDays,
    required this.average,
    required this.top,
  });

  final Dimension dimension;
  final String total;
  final String activeDays;
  final String average;
  final String top;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    return LayoutBuilder(builder: (context, constraints) {
      final columns = constraints.maxWidth >= 1000
          ? 4
          : constraints.maxWidth >= 360
              ? 2
              : 1;
      final cards = [
        _StatCard(Icons.schedule_rounded, l.activityTotalTime, total),
        _StatCard(
            Icons.calendar_today_outlined, l.activityActiveDays, activeDays),
        _StatCard(
            Icons.monitor_heart_outlined, l.activityDailyAverage, average),
        _StatCard(
          dimension == Dimension.clients
              ? Icons.people_outline_rounded
              : Icons.home_repair_service_outlined,
          dimension == Dimension.clients
              ? l.activityTopClient
              : l.activityTopService,
          top,
        ),
      ];
      return GridView.builder(
        shrinkWrap: true,
        physics: const NeverScrollableScrollPhysics(),
        itemCount: cards.length,
        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
          crossAxisCount: columns,
          mainAxisExtent: 92,
          crossAxisSpacing: 10,
          mainAxisSpacing: 10,
        ),
        itemBuilder: (_, index) => cards[index],
      );
    });
  }
}

class _StatCard extends StatelessWidget {
  const _StatCard(this.icon, this.label, this.value);
  final IconData icon;
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: cs.surface,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Container(
            width: 36,
            height: 36,
            decoration: BoxDecoration(
              color: cs.primaryContainer.withValues(alpha: .45),
              borderRadius: BorderRadius.circular(9),
            ),
            child: Icon(icon, size: 18, color: cs.primary),
          ),
          const SizedBox(width: 11),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(value,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w800, color: cs.onSurface)),
                const SizedBox(height: 3),
                Text(label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context)
                        .textTheme
                        .bodySmall
                        ?.copyWith(color: cs.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _LoadError extends StatelessWidget {
  const _LoadError({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) => SizedBox(
        height: 240,
        child: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.cloud_off_outlined,
                  size: 30, color: Theme.of(context).colorScheme.error),
              const SizedBox(height: 10),
              Text(message),
              const SizedBox(height: 12),
              OutlinedButton.icon(
                onPressed: onRetry,
                icon: const Icon(Icons.refresh_rounded, size: 18),
                label: Text(AppLocalizations.of(context)!.refresh),
              ),
            ],
          ),
        ),
      );
}
