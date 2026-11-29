import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:flutter/material.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/services/clients/client_api.dart';
import 'package:hexora/services/service_catalog/service_api_client.dart';
import 'package:hexora/services/user/domain/user_agenda_domain.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/enum/insights_types.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/sections/bar/insights_bar_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/sections/filter/insights_filter_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/graphs/sections/past_hint/insights_past_hint.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';

import 'widgets/dimension_tabs.dart';

class GroupInsightsScreen extends StatefulWidget {
  final Group group;
  const GroupInsightsScreen({super.key, required this.group});

  @override
  State<GroupInsightsScreen> createState() => _GroupInsightsScreenState();
}

class _GroupInsightsScreenState extends State<GroupInsightsScreen> {
  bool _loading = true;
  bool _refreshing = false;
  bool _hasLoadedOnce = false;
  bool _catalogsLoaded = false;
  int _loadRevision = 0;
  String? _error;
  String? _loadedRangeKey;

  RangePreset _preset = RangePreset.m3;
  DateTimeRange? _customRange;

  Map<String, String> _clientNames = {};
  Map<String, String> _serviceNames = {};

  // Only “Clients / Services” for this screen
  Dimension _dimension = Dimension.clients;

  List<Event> _events = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant GroupInsightsScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.group.id == widget.group.id) return;
    _loadRevision++;
    _loading = true;
    _refreshing = false;
    _hasLoadedOnce = false;
    _catalogsLoaded = false;
    _error = null;
    _loadedRangeKey = null;
    _clientNames = {};
    _serviceNames = {};
    _events = const [];
    _load();
  }

  Map<String, String> _idToLabelMap() =>
      _dimension == Dimension.clients ? _clientNames : _serviceNames;

  Map<String, int> _applyLabels(Map<String, int> minutesById) {
    final names = _idToLabelMap();
    return {
      for (final e in minutesById.entries) (names[e.key] ?? e.key): e.value,
    };
  }

  DateTime _endExclusive(DateTime d) =>
      DateTime(d.year, d.month, d.day).add(const Duration(days: 1));

  String _rangeKey(DateTimeRange range) =>
      '${range.start.year}-${range.start.month}-${range.start.day}:'
      '${range.end.year}-${range.end.month}-${range.end.day}';

  Future<void> _load() async {
    if (!mounted) return;
    final groupId = widget.group.id;
    final revision = ++_loadRevision;
    setState(() {
      _loading = !_hasLoadedOnce;
      _refreshing = _hasLoadedOnce;
      _error = null;
    });

    try {
      // ðŸ”„ use UserAgendaDomain instead of UserDomain
      final agenda = context.read<UserAgendaDomain>();
      final range = _resolveRange(DateTime.now());
      final rangeKey = _rangeKey(range);

      final endExclusive = _endExclusive(range.end);

      // 1) Unified agenda events
      final eventsFuture = agenda.fetchWorkItems(
        groupId: groupId,
        from: range.start,
        to: endExclusive, // end-exclusive
        types: const ['work_visit', 'work_service'],
      );

      // 2) Catalogs
      List<dynamic>? clients;
      List<dynamic>? services;
      final Future<List<List<dynamic>>>? catalogsFuture = _catalogsLoaded
          ? null
          : Future.wait<List<dynamic>>([
              ClientsApi().list(groupId: groupId, active: null),
              ServiceApi().list(groupId: groupId, active: null),
            ]);

      final events = await eventsFuture;
      if (catalogsFuture != null) {
        final catalogs = await catalogsFuture;
        clients = catalogs[0];
        services = catalogs[1];
      }

      final onlyThisGroup =
          events.where((e) => e.groupId == groupId).toList();

      final clientNames = clients == null
          ? _clientNames
          : <String, String>{
              for (final c in clients)
                c.id: (c.name?.trim().isNotEmpty == true ? c.name!.trim() : c.id),
            };
      final serviceNames = services == null
          ? _serviceNames
          : <String, String>{
              for (final s in services)
                s.id: (s.name?.trim().isNotEmpty == true ? s.name!.trim() : s.id),
            };

      if (!mounted ||
          revision != _loadRevision ||
          widget.group.id != groupId) return;
      setState(() {
        _events = onlyThisGroup;
        _clientNames = clientNames;
        _serviceNames = serviceNames;
        _catalogsLoaded = true;
        _hasLoadedOnce = true;
        _loadedRangeKey = rangeKey;
        _loading = false;
        _refreshing = false;
      });
    } catch (e) {
      if (!mounted ||
          revision != _loadRevision ||
          widget.group.id != groupId) return;
      setState(() {
        _error = e.toString();
        _loading = false;
        _refreshing = false;
      });
    }
  }

  DateTimeRange _resolveRange(DateTime now) {
    final today = DateTime(now.year, now.month, now.day);
    switch (_preset) {
      case RangePreset.d7:
        return DateTimeRange(
            start: today.subtract(const Duration(days: 6)), end: today);
      case RangePreset.d30:
        return DateTimeRange(
            start: today.subtract(const Duration(days: 29)), end: today);
      case RangePreset.m3:
        return DateTimeRange(
            start: DateTime(today.year, today.month - 3, today.day),
            end: today);
      case RangePreset.m4:
        return DateTimeRange(
            start: DateTime(today.year, today.month - 4, today.day),
            end: today);
      case RangePreset.m6:
        return DateTimeRange(
            start: DateTime(today.year, today.month - 6, today.day),
            end: today);
      case RangePreset.y1:
        return DateTimeRange(
            start: DateTime(today.year - 1, today.month, today.day),
            end: today);
      case RangePreset.ytd:
        return DateTimeRange(start: DateTime(today.year, 1, 1), end: today);
      case RangePreset.custom:
        return _customRange ??
            DateTimeRange(
                start: today.subtract(const Duration(days: 29)), end: today);
    }
  }

  Map<String, int> _aggregateMinutes(Dimension dim, DateTimeRange range) {
    final out = <String, int>{};
    for (final e in _events) {
      final start = e.startDate.toLocal();
      final end = (e.endDate).toLocal();

      final s = start.isBefore(range.start) ? range.start : start;
      final rangeEnd = _endExclusive(range.end);
      final en = end.isAfter(rangeEnd) ? rangeEnd : end;
      if (!en.isAfter(s)) continue;

      final minutes = en.difference(s).inMinutes;
      final key = (dim == Dimension.clients)
          ? (e.clientId ?? 'unknown_client')
          : (e.primaryServiceId ?? 'unknown_service');

      out.update(key, (v) => v + minutes, ifAbsent: () => minutes);
    }
    return out;
  }

  Future<void> _pickCustomRange(BuildContext context) async {
    final l = AppLocalizations.of(context)!;
    final picked = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2020),
      lastDate: DateTime.now().add(const Duration(days: 365)),
      initialDateRange: _resolveRange(DateTime.now()),
      helpText: l.dateRangeCustom,
    );
    if (!mounted) return;
    if (picked != null) {
      setState(() {
        _preset = RangePreset.custom;
        _customRange = picked;
      });
      _load();
    }
  }

  Map<String, int> _sortDesc(Map<String, int> m) {
    final entries = m.entries.toList()
      ..sort((a, b) => b.value.compareTo(a.value));
    return {for (final e in entries) e.key: e.value};
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final cs = Theme.of(context).colorScheme;

    final range = _resolveRange(DateTime.now());
    final minutesById = _aggregateMinutes(_dimension, range);
    final minutesLabeled = _sortDesc(_applyLabels(minutesById));
    final df = DateFormat.yMMMd(l.localeName);
    final rangeText = '${df.format(range.start)} – ${df.format(range.end)}';

    return Scaffold(
      appBar: SectionAppBar(
        title: l.insightsTitle,
        actions: [
          IconButton(
            onPressed: _loading ? null : _load,
            icon: const Icon(Icons.refresh_rounded),
            tooltip: l.refresh,
          ),
        ],
      ),
      body: _loading && !_hasLoadedOnce
          ? const Center(child: CircularProgressIndicator())
          : _error != null && !_hasLoadedOnce
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      Icon(Icons.cloud_off_outlined, color: cs.error, size: 32),
                      const SizedBox(height: 12),
                      Text(
                          l.localeName.startsWith('es')
                              ? 'No se pudo cargar el informe.'
                              : 'Unable to load the report.',
                          textAlign: TextAlign.center,
                          style: Theme.of(context).textTheme.bodyLarge),
                      const SizedBox(height: 16),
                      FilledButton.icon(
                          onPressed: _load,
                          icon: const Icon(Icons.refresh),
                          label: Text(l.refresh)),
                    ]),
                  ),
                )
              : LayoutBuilder(
                  builder: (context, constraints) {
                    final isMobile = constraints.maxWidth < 700;
                    final hPad = isMobile ? 12.0 : 16.0;
                    return SafeArea(
                        top: false,
                        child: RefreshIndicator(
                            onRefresh: _load,
                            child: ListView(
                              physics: const AlwaysScrollableScrollPhysics(),
                              padding: EdgeInsets.fromLTRB(hPad, 10, hPad, 24),
                              children: [
                                if (_refreshing)
                                  const Padding(
                                    padding: EdgeInsets.only(bottom: 8),
                                    child: LinearProgressIndicator(minHeight: 2),
                                  ),
                                if (_error != null)
                                  Padding(
                                    padding: const EdgeInsets.only(bottom: 8),
                                    child: Text(
                                      l.localeName.startsWith('es')
                                          ? 'No se pudo actualizar el informe. Mostrando los últimos datos cargados.'
                                          : 'Could not refresh the report. Showing the last loaded data.',
                                      style: Theme.of(context)
                                          .textTheme
                                          .bodySmall
                                          ?.copyWith(color: cs.error),
                                    ),
                                  ),
                                Text(l.insightsSubtitle,
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodyLarge
                                        ?.copyWith(color: cs.onSurfaceVariant)),
                                const SizedBox(height: 16),
                                // BIG TABS (Clients / Services)
                                DimensionTabs(
                                  value: _dimension,
                                  onChanged: (d) =>
                                      setState(() => _dimension = d),
                                ),
                                SizedBox(height: isMobile ? 10 : 12),

                                // PERIOD CARD (chips + date)
                                InsightsFiltersSection(
                                  preset: _preset,
                                  onPresetChanged: (p) {
                                    setState(() => _preset = p);
                                    _load();
                                  },
                                  onPickCustom: () => _pickCustomRange(context),
                                  rangeText: rangeText,
                                ),

                                SizedBox(height: isMobile ? 12 : 16),

                                // BARS
                                if (_refreshing &&
                                    _loadedRangeKey != _rangeKey(range))
                                  const SizedBox(
                                    height: 220,
                                    child: Center(
                                      child: CircularProgressIndicator(),
                                    ),
                                  )
                                else
                                  InsightsBarsCard(
                                    title: _dimension == Dimension.clients
                                        ? l.timeByClient
                                        : l.timeByService,
                                    minutesByKey: minutesLabeled,
                                  ),

                                const SizedBox(height: 24),

                                if (_preset != RangePreset.custom &&
                                    _resolveRange(DateTime.now())
                                        .start
                                        .isBefore(DateTime.now()) &&
                                    _events.isEmpty)
                                  const InsightsPastDataHint(),
                              ],
                            )));
                  },
                ),
    );
  }
}
