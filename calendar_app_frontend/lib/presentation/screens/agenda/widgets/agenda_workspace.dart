import 'package:flutter/material.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/calendar/agenda_model.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/presentation/screens/agenda/agenda_data.dart';
import 'package:hexora/presentation/shared/widgets/hexora_segmented_control.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/motion/hexora_motion.dart';
import 'package:intl/intl.dart';

/// Width from which the agenda uses its desktop arrangement.
const double kAgendaWideWidth = 900;

/// Width from which a selected event opens in a side panel instead of the
/// full event screen.
const double kAgendaDetailPanelWidth = 1100;

/// Below this height everything scrolls together instead of giving the list
/// its own scroll area.
const double kAgendaMinSplitHeight = 560;

DateTime _day(DateTime d) => DateTime(d.year, d.month, d.day);

String _capitalize(String s) =>
    s.isEmpty ? s : s[0].toUpperCase() + s.substring(1);

/// The operational agenda: header, statistics, date strip, filters and the
/// grouped event list. Stateless; [AgendaScreen] owns the data.
class AgendaWorkspace extends StatelessWidget {
  const AgendaWorkspace({
    super.key,
    required this.items,
    required this.directory,
    required this.filters,
    required this.onFiltersChanged,
    required this.rangeStart,
    required this.daysRange,
    required this.onRangeChanged,
    required this.onPreviousPeriod,
    required this.onNextPeriod,
    required this.onToday,
    required this.selectedDay,
    required this.onSelectDay,
    required this.selectedEventId,
    required this.onSelectEvent,
    required this.onOpenEvent,
    required this.onRefresh,
    this.onCreateEvent,
    this.onOpenCalendar,
    this.onBack,
    this.onChooseGroup,
    this.showTitle = true,
    this.subtitle,
    this.loading = false,
    this.error,
  });

  /// Every work item in the loaded period (before filters).
  final List<AgendaItem> items;
  final AgendaDirectory directory;
  final AgendaFilters filters;
  final ValueChanged<AgendaFilters> onFiltersChanged;
  final DateTime rangeStart;
  final int daysRange;
  final ValueChanged<int> onRangeChanged;
  final VoidCallback? onPreviousPeriod;
  final VoidCallback onNextPeriod;

  /// Null when the period already starts today.
  final VoidCallback? onToday;
  final DateTime? selectedDay;
  final ValueChanged<DateTime?> onSelectDay;
  final String? selectedEventId;
  final ValueChanged<AgendaItem?> onSelectEvent;
  final ValueChanged<AgendaItem> onOpenEvent;
  final VoidCallback onRefresh;
  final VoidCallback? onCreateEvent;
  final VoidCallback? onOpenCalendar;
  final VoidCallback? onBack;

  /// Set when no business is selected yet.
  final VoidCallback? onChooseGroup;
  final bool showTitle;

  /// Shown under the title; defaults to a short description on desktop.
  final String? subtitle;
  final bool loading;
  final String? error;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final filtered =
        items.where((item) => filters.matches(item.event)).toList();
    final visible = selectedDay == null
        ? filtered
        : filtered
            .where((item) => DateUtils.isSameDay(item.startLocal, selectedDay))
            .toList();
    AgendaItem? selectedItem;
    for (final item in visible) {
      if (item.event.id == selectedEventId) selectedItem = item;
    }

    return LayoutBuilder(builder: (context, constraints) {
      final width = constraints.maxWidth;
      final wide = width >= kAgendaWideWidth;
      final showPanel =
          width >= kAgendaDetailPanelWidth && selectedItem != null;
      final gutter = wide ? 20.0 : 12.0;
      final split = constraints.maxHeight >= kAgendaMinSplitHeight;

      final header = _AgendaHeader(
        wide: wide,
        showTitle: showTitle,
        subtitle: subtitle,
        onBack: onBack,
        onOpenCalendar: onOpenCalendar,
        onRefresh: onRefresh,
        onCreateEvent: onCreateEvent,
      );
      final stats = _StatsStrip(
        stats: AgendaStats.of(filtered),
        wide: wide,
      );
      final strip = _DateStrip(
        items: filtered,
        rangeStart: rangeStart,
        daysRange: daysRange,
        selectedDay: selectedDay,
        onSelectDay: onSelectDay,
        onRangeChanged: onRangeChanged,
        onPreviousPeriod: onPreviousPeriod,
        onNextPeriod: onNextPeriod,
        onToday: onToday,
        wide: wide,
      );
      final list = _EventListPanel(
        allItems: items,
        visible: visible,
        directory: directory,
        filters: filters,
        onFiltersChanged: onFiltersChanged,
        selectedDay: selectedDay,
        onShowAllDays: () => onSelectDay(null),
        selectedEventId: showPanel ? selectedEventId : null,
        onTap: (item) => width >= kAgendaDetailPanelWidth
            ? onSelectEvent(item.event.id == selectedEventId ? null : item)
            : onOpenEvent(item),
        onCreateEvent: onCreateEvent,
        onChooseGroup: onChooseGroup,
        loading: loading,
        error: error,
        onRetry: onRefresh,
        wide: wide,
        scrollable: split,
      );
      final body = Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Expanded(child: list),
          AnimatedSize(
            duration: HexoraMotion.duration(context, HexoraMotion.sidePanel),
            curve: HexoraMotion.enter,
            alignment: Alignment.centerLeft,
            child: showPanel
                ? Padding(
                    padding: const EdgeInsets.only(left: 12),
                    child: SizedBox(
                      width: 320,
                      child: _EventDetailPanel(
                        key: ValueKey('agenda-detail-${selectedItem.event.id}'),
                        item: selectedItem,
                        directory: directory,
                        onOpen: () => onOpenEvent(selectedItem!),
                        onClose: () => onSelectEvent(null),
                      ),
                    ),
                  )
                : const SizedBox.shrink(),
          ),
        ],
      );

      final children = <Widget>[
        header,
        SizedBox(height: wide ? 14 : 10),
        stats,
        const SizedBox(height: 12),
        strip,
        const SizedBox(height: 12),
      ];

      return ColoredBox(
        key: const ValueKey('agenda-workspace'),
        color: theme.brightness == Brightness.dark
            ? theme.scaffoldBackgroundColor
            : AppColors.workspaceCanvas,
        child: split
            ? Padding(
                padding:
                    EdgeInsets.fromLTRB(gutter, gutter - 4, gutter, gutter),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [...children, Expanded(child: body)],
                ),
              )
            : RefreshIndicator(
                onRefresh: () async => onRefresh(),
                child: ListView(
                  padding:
                      EdgeInsets.fromLTRB(gutter, gutter - 4, gutter, gutter),
                  children: [...children, list],
                ),
              ),
      );
    });
  }
}

// ── Surfaces ──────────────────────────────────────────────────────────────────

class _Surface extends StatelessWidget {
  const _Surface({required this.child, this.padding = EdgeInsets.zero});

  final Widget child;
  final EdgeInsetsGeometry padding;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Material(
      color: cs.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: cs.outlineVariant.withValues(alpha: 0.5)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Padding(padding: padding, child: child),
    );
  }
}

// ── Header ────────────────────────────────────────────────────────────────────

class _AgendaHeader extends StatelessWidget {
  const _AgendaHeader({
    required this.wide,
    required this.showTitle,
    required this.onRefresh,
    this.subtitle,
    this.onBack,
    this.onOpenCalendar,
    this.onCreateEvent,
  });

  final bool wide;
  final bool showTitle;
  final String? subtitle;
  final VoidCallback? onBack;
  final VoidCallback? onOpenCalendar;
  final VoidCallback onRefresh;
  final VoidCallback? onCreateEvent;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;

    final actions = <Widget>[
      if (onOpenCalendar != null)
        wide
            ? TextButton.icon(
                key: const ValueKey('agenda-open-calendar'),
                onPressed: onOpenCalendar,
                icon: const Icon(Icons.calendar_month_outlined, size: 18),
                label: Text(l.agendaOpenCalendar),
              )
            : IconButton(
                key: const ValueKey('agenda-open-calendar'),
                tooltip: l.agendaOpenCalendar,
                onPressed: onOpenCalendar,
                icon: const Icon(Icons.calendar_month_outlined, size: 20),
              ),
      IconButton(
        key: const ValueKey('agenda-refresh'),
        tooltip: l.agendaRefresh,
        onPressed: onRefresh,
        icon: const Icon(Icons.refresh_rounded, size: 20),
        color: cs.onSurfaceVariant,
      ),
      if (onCreateEvent != null) ...[
        const SizedBox(width: 4),
        if (wide)
          FilledButton.icon(
            key: const ValueKey('agenda-add-event'),
            onPressed: onCreateEvent,
            icon: const Icon(Icons.add_rounded, size: 18),
            label: Text(l.addEvent),
          )
        else
          // Same primary action, icon-only so the header fits a phone.
          IconButton.filled(
            key: const ValueKey('agenda-add-event'),
            tooltip: l.addEvent,
            onPressed: onCreateEvent,
            icon: const Icon(Icons.add_rounded, size: 20),
          ),
      ],
    ];

    return Row(
      children: [
        if (onBack != null) ...[
          IconButton(
            key: const ValueKey('agenda-back'),
            tooltip: MaterialLocalizations.of(context).backButtonTooltip,
            onPressed: onBack,
            color: cs.onSurface,
            icon: const BackButtonIcon(),
          ),
          const SizedBox(width: 4),
        ],
        Expanded(
          child: showTitle
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      l.agenda,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.titleLarge?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: cs.onSurface,
                        fontSize: wide ? 20 : 18,
                      ),
                    ),
                    if (subtitle != null || wide)
                      Text(
                        subtitle ?? l.upcomingEventsSubtitle,
                        key: const ValueKey('agenda-subtitle'),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.bodySmall
                            ?.copyWith(color: cs.onSurfaceVariant),
                      ),
                  ],
                )
              : const SizedBox.shrink(),
        ),
        ...actions,
      ],
    );
  }
}

// ── Statistics ────────────────────────────────────────────────────────────────

class _StatsStrip extends StatelessWidget {
  const _StatsStrip({required this.stats, required this.wide});

  final AgendaStats stats;
  final bool wide;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final progress = stats.progress;

    Widget stat(String key, String label, int value, Color accent) => Padding(
          key: ValueKey(key),
          padding: EdgeInsets.symmetric(horizontal: wide ? 18 : 12),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                '$value',
                style: theme.textTheme.titleLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                  color: accent,
                  fontSize: wide ? 20 : 18,
                  height: 1.1,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(height: 2),
              Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall
                    ?.copyWith(color: cs.onSurfaceVariant),
              ),
            ],
          ),
        );

    final divider = SizedBox(
      height: 34,
      child: VerticalDivider(
          width: 1, color: cs.outlineVariant.withValues(alpha: 0.6)),
    );

    final figures = [
      stat('agenda-stat-total', l.agendaScheduledStat, stats.total,
          cs.onSurface),
      divider,
      stat('agenda-stat-pending', l.agendaPendingStat, stats.pending,
          cs.primary),
      divider,
      stat('agenda-stat-completed', l.agendaCompletedStat, stats.completed,
          const Color(0xFF16A34A)),
    ];

    final progressBar = progress == null
        ? null
        : Column(
            key: const ValueKey('agenda-progress'),
            crossAxisAlignment: CrossAxisAlignment.end,
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                l.agendaProgress((progress * 100).round()),
                style: theme.textTheme.bodySmall?.copyWith(
                  color: cs.onSurfaceVariant,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: 6),
              ClipRRect(
                borderRadius: BorderRadius.circular(99),
                child: LinearProgressIndicator(
                  value: progress,
                  minHeight: 5,
                  backgroundColor: cs.primary.withValues(alpha: 0.12),
                  valueColor: AlwaysStoppedAnimation(cs.primary),
                ),
              ),
            ],
          );

    return _Surface(
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: Row(
        children: [
          Expanded(
            child: SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(children: figures),
            ),
          ),
          if (progressBar != null && wide)
            Padding(
              padding: const EdgeInsets.only(right: 18),
              child: SizedBox(width: 220, child: progressBar),
            ),
        ],
      ),
    );
  }
}

// ── Date strip ────────────────────────────────────────────────────────────────

class _DateStrip extends StatelessWidget {
  const _DateStrip({
    required this.items,
    required this.rangeStart,
    required this.daysRange,
    required this.selectedDay,
    required this.onSelectDay,
    required this.onRangeChanged,
    required this.onPreviousPeriod,
    required this.onNextPeriod,
    required this.onToday,
    required this.wide,
  });

  final List<AgendaItem> items;
  final DateTime rangeStart;
  final int daysRange;
  final DateTime? selectedDay;
  final ValueChanged<DateTime?> onSelectDay;
  final ValueChanged<int> onRangeChanged;
  final VoidCallback? onPreviousPeriod;
  final VoidCallback onNextPeriod;
  final VoidCallback? onToday;
  final bool wide;

  static const double _minCellWidth = 50;

  String _periodLabel(String locale) {
    final end = rangeStart.add(Duration(days: daysRange - 1));
    if (end.month == rangeStart.month && end.year == rangeStart.year) {
      return _capitalize(DateFormat.yMMMM(locale).format(rangeStart));
    }
    final fmt = DateFormat.yMMM(locale);
    if (end.year == rangeStart.year) {
      return '${_capitalize(DateFormat.MMM(locale).format(rangeStart))} – '
          '${fmt.format(end)}';
    }
    return '${_capitalize(fmt.format(rangeStart))} – ${fmt.format(end)}';
  }

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final locale = l.localeName;
    final today = _day(DateTime.now());

    final counts = <DateTime, int>{};
    for (final item in items) {
      final d = _day(item.startLocal);
      counts[d] = (counts[d] ?? 0) + 1;
    }
    final days = [
      for (var i = 0; i < daysRange; i++)
        DateTime(rangeStart.year, rangeStart.month, rangeStart.day + i),
    ];

    final rangeControl = HexoraSegmentedControl<int>(
      key: const ValueKey('agenda-range'),
      selected: daysRange,
      onChanged: onRangeChanged,
      segments: [
        for (final d in const [14, 30])
          HexoraSegment(
            key: ValueKey('agenda-range-$d'),
            value: d,
            label: l.agendaRangeDays(d),
          ),
      ],
    );

    final navigation = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          key: const ValueKey('agenda-previous-period'),
          tooltip: l.agendaPreviousPeriod,
          onPressed: onPreviousPeriod,
          visualDensity: VisualDensity.compact,
          icon: const Icon(Icons.chevron_left_rounded),
        ),
        IconButton(
          key: const ValueKey('agenda-next-period'),
          tooltip: l.agendaNextPeriod,
          onPressed: onNextPeriod,
          visualDensity: VisualDensity.compact,
          icon: const Icon(Icons.chevron_right_rounded),
        ),
        if (onToday != null)
          TextButton(
            key: const ValueKey('agenda-today'),
            onPressed: onToday,
            child: Text(l.agendaBackToToday),
          ),
      ],
    );

    final heading = Text(
      _periodLabel(locale),
      key: const ValueKey('agenda-period-label'),
      maxLines: 1,
      overflow: TextOverflow.ellipsis,
      style: theme.textTheme.titleSmall?.copyWith(
        fontWeight: FontWeight.w600,
        color: cs.onSurface,
      ),
    );

    return _Surface(
      padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (wide)
            Row(children: [
              Flexible(child: heading),
              const SizedBox(width: 8),
              navigation,
              const Spacer(),
              rangeControl,
            ])
          else
            Wrap(
              alignment: WrapAlignment.spaceBetween,
              crossAxisAlignment: WrapCrossAlignment.center,
              runSpacing: 6,
              children: [
                Row(mainAxisSize: MainAxisSize.min, children: [
                  ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 160),
                    child: heading,
                  ),
                  navigation,
                ]),
                rangeControl,
              ],
            ),
          const SizedBox(height: 8),
          LayoutBuilder(builder: (context, constraints) {
            final fits = constraints.maxWidth / days.length >= _minCellWidth;
            Widget cell(DateTime d) => _DayCell(
                  date: d,
                  count: counts[d] ?? 0,
                  isToday: d == today,
                  selected: selectedDay != null && d == _day(selectedDay!),
                  onTap: () => onSelectDay(
                      selectedDay != null && d == _day(selectedDay!)
                          ? null
                          : d),
                );
            if (fits) {
              return Row(children: [
                for (final d in days) Expanded(child: cell(d)),
              ]);
            }
            return SizedBox(
              height: _DayCell.height,
              child: ListView(
                key: const ValueKey('agenda-date-strip-scroll'),
                scrollDirection: Axis.horizontal,
                children: [
                  for (final d in days)
                    SizedBox(width: _minCellWidth + 4, child: cell(d)),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _DayCell extends StatelessWidget {
  const _DayCell({
    required this.date,
    required this.count,
    required this.isToday,
    required this.selected,
    required this.onTap,
  });

  static const double height = 66;

  final DateTime date;
  final int count;
  final bool isToday;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final locale = l.localeName;
    final duration = HexoraMotion.duration(context, HexoraMotion.navigation);
    final weekday = DateFormat.E(locale).format(date).replaceAll('.', '');
    final numberColor = selected || isToday ? cs.primary : cs.onSurface;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 2),
      child: Semantics(
        button: true,
        selected: selected,
        label: DateFormat.MMMMEEEEd(locale).format(date),
        value: count > 0 ? l.agendaEventCount(count) : null,
        excludeSemantics: true,
        child: AnimatedContainer(
          key: ValueKey('agenda-day-${DateFormat('yyyy-MM-dd').format(date)}'),
          duration: duration,
          curve: HexoraMotion.enter,
          height: height,
          decoration: BoxDecoration(
            color: selected
                ? HexoraSegmentedControl.selectedColor(cs)
                : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          foregroundDecoration: BoxDecoration(
            borderRadius: BorderRadius.circular(10),
            border: selected
                ? Border.all(color: cs.primary, width: 1.4)
                : isToday
                    ? Border.all(color: cs.primary.withValues(alpha: 0.35))
                    : null,
          ),
          child: Material(
            type: MaterialType.transparency,
            child: InkWell(
              onTap: onTap,
              borderRadius: BorderRadius.circular(10),
              hoverColor: cs.onSurface.withValues(alpha: 0.04),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Text(
                    isToday ? l.agendaBackToToday : _capitalize(weekday),
                    maxLines: 1,
                    overflow: TextOverflow.clip,
                    style: theme.textTheme.labelSmall?.copyWith(
                      fontSize: 11,
                      fontWeight: isToday ? FontWeight.w700 : FontWeight.w500,
                      color: isToday ? cs.primary : cs.onSurfaceVariant,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${date.day}',
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: numberColor,
                      height: 1.1,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                  const SizedBox(height: 4),
                  _EventDots(count: count),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _EventDots extends StatelessWidget {
  const _EventDots({required this.count});

  final int count;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final dots = count.clamp(0, 3);
    return SizedBox(
      height: 5,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < dots; i++)
            Container(
              width: 5,
              height: 5,
              margin: const EdgeInsets.symmetric(horizontal: 1),
              decoration:
                  BoxDecoration(color: cs.primary, shape: BoxShape.circle),
            ),
        ],
      ),
    );
  }
}

// ── Event list ────────────────────────────────────────────────────────────────

class _EventListPanel extends StatelessWidget {
  const _EventListPanel({
    required this.allItems,
    required this.visible,
    required this.directory,
    required this.filters,
    required this.onFiltersChanged,
    required this.selectedDay,
    required this.onShowAllDays,
    required this.selectedEventId,
    required this.onTap,
    required this.onCreateEvent,
    required this.onChooseGroup,
    required this.loading,
    required this.error,
    required this.onRetry,
    required this.wide,
    required this.scrollable,
  });

  final List<AgendaItem> allItems;
  final List<AgendaItem> visible;
  final AgendaDirectory directory;
  final AgendaFilters filters;
  final ValueChanged<AgendaFilters> onFiltersChanged;
  final DateTime? selectedDay;
  final VoidCallback onShowAllDays;
  final String? selectedEventId;
  final ValueChanged<AgendaItem> onTap;
  final VoidCallback? onCreateEvent;
  final VoidCallback? onChooseGroup;
  final bool loading;
  final String? error;
  final VoidCallback onRetry;
  final bool wide;
  final bool scrollable;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final locale = l.localeName;

    final title = selectedDay == null
        ? l.agendaAllDays
        : _capitalize(DateFormat.MMMMEEEEd(locale).format(selectedDay!));
    final heading = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: Text(
            title,
            key: const ValueKey('agenda-list-title'),
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: theme.textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w600,
              color: cs.onSurface,
            ),
          ),
        ),
        if (!loading && error == null) ...[
          const SizedBox(width: 8),
          Text(
            l.agendaEventCount(visible.length),
            style:
                theme.textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
          ),
        ],
        if (selectedDay != null) ...[
          const SizedBox(width: 4),
          TextButton(
            key: const ValueKey('agenda-show-all-days'),
            onPressed: onShowAllDays,
            style: TextButton.styleFrom(
              visualDensity: VisualDensity.compact,
              padding: const EdgeInsets.symmetric(horizontal: 8),
            ),
            child: Text(l.agendaAllDays),
          ),
        ],
      ],
    );
    final filterBar = _FilterBar(
      options: AgendaFilterOptions.from(allItems, directory),
      filters: filters,
      onChanged: onFiltersChanged,
    );

    final header = Padding(
      padding: const EdgeInsets.fromLTRB(16, 10, 10, 10),
      child: wide
          ? Row(children: [
              Expanded(
                  child:
                      Align(alignment: Alignment.centerLeft, child: heading)),
              const SizedBox(width: 12),
              Flexible(
                  flex: 2,
                  child: Align(
                    alignment: Alignment.centerRight,
                    child: filterBar,
                  )),
            ])
          : Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [heading, const SizedBox(height: 6), filterBar],
            ),
    );

    Widget content;
    if (onChooseGroup != null) {
      content = _EmptyState(
        icon: Icons.storefront_outlined,
        title: l.agendaSelectGroupPrompt,
        actionLabel: l.agendaChooseGroupButton,
        onAction: onChooseGroup,
      );
    } else if (loading) {
      content = const Padding(
        padding: EdgeInsets.all(40),
        child: Center(child: CircularProgressIndicator()),
      );
    } else if (error != null) {
      content = _EmptyState(
        icon: Icons.cloud_off_outlined,
        title: error!,
        actionLabel: l.agendaRefresh,
        onAction: onRetry,
      );
    } else if (visible.isEmpty) {
      content = _emptyFor(l);
    } else {
      content = _GroupedEvents(
        items: visible,
        directory: directory,
        selectedEventId: selectedEventId,
        onTap: onTap,
        scrollable: scrollable,
        showDayHeaders: selectedDay == null,
      );
    }

    final divider =
        Divider(height: 1, color: cs.outlineVariant.withValues(alpha: 0.5));

    // Only a real list fills the remaining height; empty, loading and error
    // states stay compact at the top so no large white box covers the canvas.
    if (scrollable && content is _GroupedEvents) {
      return _Surface(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [header, divider, Expanded(child: content)],
        ),
      );
    }
    final panel = _Surface(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [header, divider, content],
      ),
    );
    if (!scrollable) return panel;
    return Align(
      alignment: Alignment.topCenter,
      child: SingleChildScrollView(child: panel),
    );
  }

  Widget _emptyFor(AppLocalizations l) {
    final periodHasEvents = allItems.isNotEmpty;
    if (periodHasEvents && filters.isActive) {
      return _EmptyState(
        key: const ValueKey('agenda-empty-filtered'),
        icon: Icons.filter_alt_off_outlined,
        title: l.agendaEmptyFilteredTitle,
        actionLabel: l.agendaClearFilters,
        onAction: () => onFiltersChanged(const AgendaFilters()),
      );
    }
    if (selectedDay != null && periodHasEvents) {
      return _EmptyState(
        key: const ValueKey('agenda-empty-day'),
        icon: Icons.event_busy_outlined,
        title: l.agendaEmptyDayTitle,
        body: l.agendaEmptyDayBody,
        actionLabel: l.agendaAllDays,
        onAction: onShowAllDays,
      );
    }
    return _EmptyState(
      key: const ValueKey('agenda-empty-range'),
      icon: Icons.event_note_outlined,
      title: l.emptyCalendarTitle,
      body: l.agendaEmptyRangeBody,
      actionLabel: onCreateEvent == null ? null : l.addEvent,
      onAction: onCreateEvent,
    );
  }
}

class _EmptyState extends StatelessWidget {
  const _EmptyState({
    super.key,
    required this.icon,
    required this.title,
    this.body,
    this.actionLabel,
    this.onAction,
  });

  final IconData icon;
  final String title;
  final String? body;
  final String? actionLabel;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 36),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: cs.primary.withValues(alpha: 0.1),
              shape: BoxShape.circle,
            ),
            child: Icon(icon, size: 22, color: cs.primary),
          ),
          const SizedBox(height: 12),
          Text(
            title,
            textAlign: TextAlign.center,
            style: theme.textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w600,
              color: cs.onSurface,
            ),
          ),
          if (body != null) ...[
            const SizedBox(height: 4),
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 360),
              child: Text(
                body!,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodySmall
                    ?.copyWith(color: cs.onSurfaceVariant, height: 1.4),
              ),
            ),
          ],
          if (actionLabel != null && onAction != null) ...[
            const SizedBox(height: 12),
            OutlinedButton(onPressed: onAction, child: Text(actionLabel!)),
          ],
        ],
      ),
    );
  }
}

// ── Filters ───────────────────────────────────────────────────────────────────

class _FilterBar extends StatelessWidget {
  const _FilterBar({
    required this.options,
    required this.filters,
    required this.onChanged,
  });

  final AgendaFilterOptions options;
  final AgendaFilters filters;
  final ValueChanged<AgendaFilters> onChanged;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    String? nameIn(List<MapEntry<String, String>> list, String? id) {
      for (final e in list) {
        if (e.key == id) return e.value;
      }
      return null;
    }

    final buttons = <Widget>[
      if (options.members.isNotEmpty || filters.memberId != null)
        _FilterButton<String?>(
          key: const ValueKey('agenda-filter-member'),
          label: l.agendaFilterMember,
          valueLabel: nameIn(options.members, filters.memberId),
          options: [
            MapEntry(null, l.agendaFilterAll),
            for (final e in options.members) MapEntry(e.key, e.value),
          ],
          selected: filters.memberId,
          onSelected: (v) => onChanged(filters.copyWith(memberId: v)),
        ),
      if (options.clients.isNotEmpty || filters.clientId != null)
        _FilterButton<String?>(
          key: const ValueKey('agenda-filter-client'),
          label: l.client,
          valueLabel: nameIn(options.clients, filters.clientId),
          options: [
            MapEntry(null, l.agendaFilterAll),
            for (final e in options.clients) MapEntry(e.key, e.value),
          ],
          selected: filters.clientId,
          onSelected: (v) => onChanged(filters.copyWith(clientId: v)),
        ),
      if (options.services.isNotEmpty || filters.serviceId != null)
        _FilterButton<String?>(
          key: const ValueKey('agenda-filter-service'),
          label: l.agendaFilterService,
          valueLabel: nameIn(options.services, filters.serviceId),
          options: [
            MapEntry(null, l.agendaFilterAll),
            for (final e in options.services) MapEntry(e.key, e.value),
          ],
          selected: filters.serviceId,
          onSelected: (v) => onChanged(filters.copyWith(serviceId: v)),
        ),
      _FilterButton<AgendaStatusFilter>(
        key: const ValueKey('agenda-filter-status'),
        label: l.agendaFilterStatus,
        valueLabel: switch (filters.status) {
          AgendaStatusFilter.all => null,
          AgendaStatusFilter.pending => l.agendaStatusPending,
          AgendaStatusFilter.completed => l.agendaCompleted,
        },
        options: [
          MapEntry(AgendaStatusFilter.all, l.agendaFilterAll),
          MapEntry(AgendaStatusFilter.pending, l.agendaStatusPending),
          MapEntry(AgendaStatusFilter.completed, l.agendaCompleted),
        ],
        selected: filters.status,
        onSelected: (v) => onChanged(filters.copyWith(status: v)),
      ),
      if (filters.isActive)
        TextButton(
          key: const ValueKey('agenda-clear-filters'),
          onPressed: () => onChanged(const AgendaFilters()),
          style: TextButton.styleFrom(visualDensity: VisualDensity.compact),
          child: Text(l.agendaClearFilters),
        ),
    ];

    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (var i = 0; i < buttons.length; i++) ...[
            if (i > 0) const SizedBox(width: 6),
            buttons[i],
          ],
        ],
      ),
    );
  }
}

class _FilterButton<T> extends StatelessWidget {
  const _FilterButton({
    super.key,
    required this.label,
    required this.valueLabel,
    required this.options,
    required this.selected,
    required this.onSelected,
  });

  final String label;

  /// Null when the filter is not narrowing anything.
  final String? valueLabel;
  final List<MapEntry<T, String>> options;
  final T selected;
  final ValueChanged<T> onSelected;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final active = valueLabel != null;
    final text = active ? '$label: $valueLabel' : label;

    return PopupMenuButton<int>(
      tooltip: label,
      position: PopupMenuPosition.under,
      onSelected: (i) => onSelected(options[i].key),
      itemBuilder: (_) => [
        for (var i = 0; i < options.length; i++)
          CheckedPopupMenuItem<int>(
            value: i,
            checked: options[i].key == selected,
            child: Text(options[i].value),
          ),
      ],
      child: Container(
        height: 32,
        padding: const EdgeInsets.only(left: 10, right: 6),
        decoration: BoxDecoration(
          color: active
              ? HexoraSegmentedControl.selectedColor(cs)
              : Colors.transparent,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(
            color:
                active ? cs.primary.withValues(alpha: 0.5) : cs.outlineVariant,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 180),
              child: Text(
                text,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: theme.textTheme.bodySmall?.copyWith(
                  fontSize: 12.5,
                  fontWeight: active ? FontWeight.w600 : FontWeight.w500,
                  color: active ? cs.primary : cs.onSurface,
                ),
              ),
            ),
            Icon(Icons.expand_more_rounded,
                size: 18, color: active ? cs.primary : cs.onSurfaceVariant),
          ],
        ),
      ),
    );
  }
}

// ── Grouped rows ──────────────────────────────────────────────────────────────

class _GroupedEvents extends StatelessWidget {
  const _GroupedEvents({
    required this.items,
    required this.directory,
    required this.selectedEventId,
    required this.onTap,
    required this.scrollable,
    required this.showDayHeaders,
  });

  final List<AgendaItem> items;
  final AgendaDirectory directory;
  final String? selectedEventId;
  final ValueChanged<AgendaItem> onTap;
  final bool scrollable;
  final bool showDayHeaders;

  @override
  Widget build(BuildContext context) {
    final sorted = [...items]
      ..sort((a, b) => a.event.startDate.compareTo(b.event.startDate));
    final entries = <Widget>[];
    DateTime? current;
    for (final item in sorted) {
      final day = _day(item.startLocal);
      if (showDayHeaders && day != current) {
        current = day;
        entries.add(_DayHeader(
          date: day,
          count: sorted.where((i) => _day(i.startLocal) == day).length,
          first: entries.isEmpty,
        ));
      }
      entries.add(_EventRow(
        item: item,
        directory: directory,
        selected: item.event.id == selectedEventId,
        onTap: () => onTap(item),
      ));
    }

    if (!scrollable) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [...entries, const SizedBox(height: 6)],
      );
    }
    return ListView(
      key: const ValueKey('agenda-event-list'),
      padding: const EdgeInsets.only(bottom: 8),
      children: entries,
    );
  }
}

class _DayHeader extends StatelessWidget {
  const _DayHeader({
    required this.date,
    required this.count,
    required this.first,
  });

  final DateTime date;
  final int count;
  final bool first;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final today = _day(DateTime.now());
    final formatted =
        _capitalize(DateFormat.MMMMEEEEd(l.localeName).format(date));
    final relative = date == today
        ? l.today
        : date == today.add(const Duration(days: 1))
            ? l.tomorrow
            : null;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 6),
      decoration: BoxDecoration(
        color: cs.onSurface.withValues(alpha: 0.025),
        border: first
            ? null
            : Border(
                top: BorderSide(
                    color: cs.outlineVariant.withValues(alpha: 0.5))),
      ),
      child: Row(
        children: [
          if (relative != null) ...[
            Text(
              relative,
              style: theme.textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w700,
                color: cs.primary,
              ),
            ),
            const SizedBox(width: 6),
          ],
          Expanded(
            child: Text(
              formatted,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: theme.textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w600,
                color: relative != null ? cs.onSurfaceVariant : cs.onSurface,
              ),
            ),
          ),
          Text(
            l.agendaEventCount(count),
            style:
                theme.textTheme.bodySmall?.copyWith(color: cs.onSurfaceVariant),
          ),
        ],
      ),
    );
  }
}

String _time(BuildContext context, DateTime d) =>
    MaterialLocalizations.of(context).formatTimeOfDay(
      TimeOfDay.fromDateTime(d),
      alwaysUse24HourFormat: MediaQuery.alwaysUse24HourFormatOf(context) ||
          Localizations.localeOf(context).languageCode == 'es',
    );

String? _assigneeLabel(Event e, AgendaDirectory directory) {
  final names =
      agendaAssigneeIds(e).map(directory.member).whereType<String>().toList();
  return names.isEmpty ? null : names.join(', ');
}

class _EventRow extends StatelessWidget {
  const _EventRow({
    required this.item,
    required this.directory,
    required this.selected,
    required this.onTap,
  });

  final AgendaItem item;
  final AgendaDirectory directory;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final e = item.event;
    final done = e.isCompleted;
    final client = directory.client(e.clientId);
    final service = directory.service(e.primaryServiceId);
    final assignee = _assigneeLabel(e, directory);
    final muted = theme.textTheme.bodySmall?.copyWith(
      color: cs.onSurfaceVariant,
      fontSize: 12.5,
    );

    Widget meta(IconData icon, String text) => Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 14, color: cs.onSurfaceVariant),
            const SizedBox(width: 4),
            Flexible(
              child: Text(text,
                  maxLines: 1, overflow: TextOverflow.ellipsis, style: muted),
            ),
          ],
        );

    final metas = <Widget>[
      if (client != null) meta(Icons.person_outline_rounded, client),
      if (service != null) meta(Icons.handyman_outlined, service),
      if (assignee != null) meta(Icons.badge_outlined, assignee),
    ];

    return Material(
      key: ValueKey('agenda-event-${e.id}'),
      color: selected
          ? HexoraSegmentedControl.selectedColor(cs)
          : Colors.transparent,
      child: InkWell(
        onTap: onTap,
        hoverColor: cs.onSurface.withValues(alpha: 0.035),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 10, 14, 10),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              SizedBox(
                width: 56,
                child: e.allDay
                    ? Text(l.agendaAllDay, style: muted)
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _time(context, item.startLocal),
                            style: theme.textTheme.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                              color: cs.onSurface,
                              fontFeatures: const [
                                FontFeature.tabularFigures()
                              ],
                            ),
                          ),
                          Text(_time(context, item.endLocal), style: muted),
                        ],
                      ),
              ),
              Container(
                width: 3,
                height: 36,
                margin: const EdgeInsets.only(right: 12, top: 2),
                decoration: BoxDecoration(
                  color: done ? cs.outlineVariant : item.color,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      e.title,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                        color: done ? cs.onSurfaceVariant : cs.onSurface,
                      ),
                    ),
                    if (metas.isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Wrap(spacing: 12, runSpacing: 2, children: metas),
                    ],
                  ],
                ),
              ),
              const SizedBox(width: 10),
              _StatusChip(done: done),
            ],
          ),
        ),
      ),
    );
  }
}

class _StatusChip extends StatelessWidget {
  const _StatusChip({required this.done});

  final bool done;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    const green = Color(0xFF16A34A);
    final color = done ? green : cs.onSurfaceVariant;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(
        color: done
            ? green.withValues(alpha: 0.12)
            : cs.onSurface.withValues(alpha: 0.05),
        borderRadius: BorderRadius.circular(99),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            done ? Icons.check_circle_rounded : Icons.schedule_rounded,
            size: 13,
            color: color,
          ),
          const SizedBox(width: 4),
          Text(
            done ? l.agendaCompleted : l.agendaStatusPending,
            style: theme.textTheme.labelSmall?.copyWith(
              color: color,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

// ── Detail panel ──────────────────────────────────────────────────────────────

class _EventDetailPanel extends StatelessWidget {
  const _EventDetailPanel({
    super.key,
    required this.item,
    required this.directory,
    required this.onOpen,
    required this.onClose,
  });

  final AgendaItem item;
  final AgendaDirectory directory;
  final VoidCallback onOpen;
  final VoidCallback onClose;

  @override
  Widget build(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final e = item.event;
    final start = item.startLocal;
    final end = item.endLocal;
    final timeRange = e.allDay
        ? l.agendaAllDay
        : '${_time(context, start)} – ${_time(context, end)}';
    final location = (e.localization ?? '').trim();
    final description =
        ((e.description ?? '').trim().isEmpty ? e.note : e.description)
                ?.trim() ??
            '';

    Widget row(IconData icon, String text) => Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(icon, size: 16, color: cs.onSurfaceVariant),
              const SizedBox(width: 10),
              Expanded(
                child: Text(text,
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: cs.onSurface,
                      fontSize: 13,
                    )),
              ),
            ],
          ),
        );

    return _Surface(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 6, 4),
            child: Row(
              children: [
                Expanded(child: _StatusChipAligned(done: e.isCompleted)),
                IconButton(
                  key: const ValueKey('agenda-detail-close'),
                  tooltip: MaterialLocalizations.of(context).closeButtonTooltip,
                  onPressed: onClose,
                  visualDensity: VisualDensity.compact,
                  icon: const Icon(Icons.close_rounded, size: 18),
                ),
              ],
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    e.title,
                    style: theme.textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w700,
                      color: cs.onSurface,
                    ),
                  ),
                  const SizedBox(height: 12),
                  row(
                      Icons.calendar_today_outlined,
                      _capitalize(
                          DateFormat.MMMMEEEEd(l.localeName).format(start))),
                  row(Icons.schedule_outlined, timeRange),
                  if (directory.client(e.clientId) != null)
                    row(Icons.person_outline_rounded,
                        directory.client(e.clientId)!),
                  if (directory.service(e.primaryServiceId) != null)
                    row(Icons.handyman_outlined,
                        directory.service(e.primaryServiceId)!),
                  if (_assigneeLabel(e, directory) != null)
                    row(Icons.badge_outlined, _assigneeLabel(e, directory)!),
                  if (location.isNotEmpty) row(Icons.place_outlined, location),
                  if (e.recurrenceRule != null)
                    row(Icons.repeat_rounded, l.repetition),
                  if (description.isNotEmpty) ...[
                    Divider(
                        height: 20,
                        color: cs.outlineVariant.withValues(alpha: 0.6)),
                    Text(
                      description,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: cs.onSurfaceVariant,
                        height: 1.45,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
          Divider(height: 1, color: cs.outlineVariant.withValues(alpha: 0.5)),
          Padding(
            padding: const EdgeInsets.all(12),
            child: FilledButton.tonalIcon(
              key: const ValueKey('agenda-open-event'),
              onPressed: onOpen,
              icon: const Icon(Icons.open_in_new_rounded, size: 17),
              label: Text(l.agendaOpenEvent),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatusChipAligned extends StatelessWidget {
  const _StatusChipAligned({required this.done});

  final bool done;

  @override
  Widget build(BuildContext context) => Align(
        alignment: Alignment.centerLeft,
        child: _StatusChip(done: done),
      );
}
