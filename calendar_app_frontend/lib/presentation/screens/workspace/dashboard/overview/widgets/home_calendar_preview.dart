import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/shared/widgets/hexora_empty_state.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';
import 'package:hexora/services/user/domain/user_agenda_domain.dart';
import 'package:provider/provider.dart';

/// Small calendar/agenda preview used by the mobile dashboard.
/// It intentionally uses the existing agenda endpoint and event permissions.
class HomeCalendarPreview extends StatefulWidget {
  const HomeCalendarPreview({
    super.key,
    required this.groupId,
    required this.role,
    required this.currentUserId,
    this.compact = false,
    this.onOpenCalendar,
  });

  final String groupId;
  final GroupRole role;
  final String currentUserId;

  /// Compact week strip for the unified mobile Home: no month header or
  /// month expansion, a one-line empty state and upcoming tasks.
  final bool compact;

  /// Overrides the default calendar route for "View calendar".
  final VoidCallback? onOpenCalendar;

  @override
  State<HomeCalendarPreview> createState() => _HomeCalendarPreviewState();
}

class _HomeCalendarPreviewState extends State<HomeCalendarPreview> {
  late Future<List<Event>> _future;
  DateTime _selected = _day(DateTime.now());
  bool _expanded = false;

  static DateTime _day(DateTime value) =>
      DateTime(value.year, value.month, value.day);

  @override
  void initState() {
    super.initState();
    _future = _load();
  }

  Future<List<Event>> _load() async {
    final events = await context.read<UserAgendaDomain>().fetchAgendaUpcoming(
          groupId: widget.groupId,
          days: 90,
          limit: 200,
        );
    final visible = events.where((event) {
      if (event.groupId != widget.groupId) return false;
      if (widget.role != GroupRole.member) return true;
      return event.ownerId == widget.currentUserId ||
          event.recipients.contains(widget.currentUserId);
    }).toList()
      ..sort((a, b) => a.startDate.compareTo(b.startDate));
    return visible;
  }

  bool _sameDay(DateTime a, DateTime b) => _day(a) == _day(b);

  /// First weekday for the current locale as a [DateTime.weekday] value.
  int _firstWeekday = DateTime.monday;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final index = MaterialLocalizations.of(context).firstDayOfWeekIndex;
    _firstWeekday = index == 0 ? DateTime.sunday : index;
  }

  DateTime _weekStart(DateTime value) {
    final date = _day(value);
    final offset = (date.weekday - _firstWeekday + 7) % 7;
    return DateTime(date.year, date.month, date.day - offset);
  }

  List<DateTime> _weekDays() {
    final start = _weekStart(_selected);
    return List.generate(
      7,
      (index) => DateTime(start.year, start.month, start.day + index),
    );
  }

  List<DateTime> _monthDays() {
    final first = DateTime(_selected.year, _selected.month, 1);
    final start = _weekStart(first);
    final leading = first.difference(start).inDays;
    final rowCount =
        ((leading + DateTime(_selected.year, _selected.month + 1, 0).day) / 7)
            .ceil();
    return List.generate(
      rowCount * 7,
      (index) => DateTime(start.year, start.month, start.day + index),
    );
  }

  void _openCalendar() {
    final open = widget.onOpenCalendar;
    if (open != null) {
      open();
      return;
    }
    Navigator.pushNamed(context, AppRoutes.groupCalendar,
        arguments: widget.groupId);
  }

  Widget _buildCompact(BuildContext context) {
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final locale = l.localeName;
    final es = locale.startsWith('es');
    return FutureBuilder<List<Event>>(
      future: _future,
      builder: (context, snapshot) {
        final events = snapshot.data ?? const <Event>[];
        final selectedEvents = events
            .where((event) => _sameDay(event.startDate, _selected))
            .take(3)
            .toList();
        final eventDays = events.map((event) => _day(event.startDate)).toSet();
        final now = DateTime.now();
        final upcoming = events
            .where((event) =>
                !event.isCompleted &&
                _day(event.startDate).isAfter(_selected) &&
                event.startDate.isAfter(now))
            .take(3)
            .toList();
        final waiting = snapshot.connectionState == ConnectionState.waiting;
        final muted = theme.textTheme.bodySmall?.copyWith(
          color: cs.onSurfaceVariant,
        );
        return Column(
          key: const ValueKey('home-calendar-preview-compact'),
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            _CalendarGrid(
              days: _weekDays(),
              selected: _selected,
              today: _day(DateTime.now()),
              eventDays: eventDays,
              monthView: false,
              onSelect: (date) => setState(() => _selected = date),
              locale: locale,
            ),
            const SizedBox(height: 6),
            Text(
              toBeginningOfSentenceCase(
                    DateFormat.MMMMEEEEd(locale).format(_selected),
                    locale,
                  ) ??
                  '',
              style: theme.textTheme.labelLarge
                  ?.copyWith(fontWeight: FontWeight.w700),
            ),
            if (waiting)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 8),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: SizedBox.square(
                    dimension: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                ),
              )
            else if (snapshot.hasError)
              Padding(
                padding: const EdgeInsets.only(top: 4),
                child: Text(
                  es
                      ? 'No se pudo cargar la agenda.'
                      : 'The agenda could not be loaded.',
                  style: muted,
                ),
              )
            else if (selectedEvents.isEmpty)
              Padding(
                key: const ValueKey('home-calendar-preview-empty'),
                padding: const EdgeInsets.only(top: 4),
                child: Row(
                  children: [
                    Icon(Icons.event_available_outlined,
                        size: 16, color: cs.onSurfaceVariant),
                    const SizedBox(width: 6),
                    Expanded(
                      child: Text(
                        es
                            ? 'No hay eventos ni visitas programados.'
                            : 'No events or visits scheduled.',
                        style: muted,
                      ),
                    ),
                  ],
                ),
              )
            else
              ...selectedEvents
                  .map((event) => _AgendaRow(event: event, locale: locale)),
            if (!waiting && upcoming.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                es ? 'Próximas tareas' : 'Upcoming tasks',
                style: theme.textTheme.labelMedium?.copyWith(
                  color: cs.onSurfaceVariant,
                  fontWeight: FontWeight.w700,
                ),
              ),
              ...upcoming.map(
                (event) => _AgendaRow(
                  event: event,
                  locale: locale,
                  showDate: true,
                ),
              ),
            ],
          ],
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.compact) return _buildCompact(context);
    final l = AppLocalizations.of(context)!;
    final theme = Theme.of(context);
    final cs = theme.colorScheme;
    final locale = l.localeName;
    return FutureBuilder<List<Event>>(
      future: _future,
      builder: (context, snapshot) {
        final events = snapshot.data ?? const <Event>[];
        final selectedEvents = events
            .where((event) => _sameDay(event.startDate, _selected))
            .take(3)
            .toList();
        final hasEvents = events.map((event) => _day(event.startDate)).toSet();
        return Container(
          decoration: BoxDecoration(
            color: cs.surfaceContainerLow,
            borderRadius: BorderRadius.circular(12),
          ),
          padding: const EdgeInsets.fromLTRB(12, 10, 12, 8),
          child: Column(
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text(
                      DateFormat.yMMMM(locale).format(_selected),
                      style: theme.textTheme.titleSmall
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  TextButton(
                    onPressed: () => setState(() {
                      _selected = _day(DateTime.now());
                      _expanded = false;
                    }),
                    child:
                        Text(l.localeName.startsWith('es') ? 'Hoy' : 'Today'),
                  ),
                  IconButton(
                    tooltip: _expanded
                        ? (l.localeName.startsWith('es')
                            ? 'Contraer'
                            : 'Collapse')
                        : (l.localeName.startsWith('es')
                            ? 'Ver mes'
                            : 'View month'),
                    visualDensity: VisualDensity.compact,
                    icon:
                        Icon(_expanded ? Icons.expand_less : Icons.expand_more),
                    onPressed: () => setState(() => _expanded = !_expanded),
                  ),
                ],
              ),
              AnimatedSize(
                duration: const Duration(milliseconds: 220),
                curve: Curves.easeOut,
                child: _CalendarGrid(
                  days: _expanded ? _monthDays() : _weekDays(),
                  selected: _selected,
                  today: _day(DateTime.now()),
                  eventDays: hasEvents,
                  monthView: _expanded,
                  onSelect: (date) => setState(() => _selected = date),
                  locale: locale,
                ),
              ),
              const SizedBox(height: 8),
              Row(
                children: [
                  Expanded(
                    child: Text(
                      DateFormat.MMMMd(locale).format(_selected),
                      style: theme.textTheme.labelLarge
                          ?.copyWith(fontWeight: FontWeight.w700),
                    ),
                  ),
                  TextButton(
                    onPressed: _openCalendar,
                    child: Text(l.localeName.startsWith('es')
                        ? 'Ver calendario'
                        : 'View calendar'),
                  ),
                ],
              ),
              if (snapshot.connectionState == ConnectionState.waiting)
                const Padding(
                    padding: EdgeInsets.all(8),
                    child: SizedBox.square(
                        dimension: 16,
                        child: CircularProgressIndicator(strokeWidth: 2)))
              else if (selectedEvents.isEmpty)
                HexoraEmptyState(
                  icon: Icons.event_busy_outlined,
                  title: l.emptyCalendarTitle,
                  description: l.emptyCalendarDescription,
                  variant: HexoraEmptyStateVariant.compact,
                  maxDescriptionWidth: 320,
                )
              else
                ...selectedEvents
                    .map((event) => _AgendaRow(event: event, locale: locale)),
            ],
          ),
        );
      },
    );
  }
}

class _CalendarGrid extends StatelessWidget {
  const _CalendarGrid(
      {required this.days,
      required this.selected,
      required this.today,
      required this.eventDays,
      required this.monthView,
      required this.onSelect,
      required this.locale});
  final List<DateTime> days;
  final DateTime selected;
  final DateTime today;
  final Set<DateTime> eventDays;
  final bool monthView;
  final ValueChanged<DateTime> onSelect;
  final String locale;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final tt = Theme.of(context).textTheme;
    // Label each column from the real date it shows, so weekday names always
    // match the dates and follow the locale's first day of the week.
    final weekdays = [
      for (final date in days.take(7)) DateFormat.E(locale).format(date),
    ];
    return Column(
      children: [
        Row(children: [
          for (var index = 0; index < 7; index++)
            Expanded(
                child: Center(
                    child: Text(weekdays[index],
                        style: tt.labelSmall?.copyWith(
                            color: cs.onSurfaceVariant,
                            fontWeight: FontWeight.w600))))
        ]),
        const SizedBox(height: 4),
        GridView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          itemCount: days.length,
          gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
              crossAxisCount: 7, mainAxisExtent: 34),
          itemBuilder: (context, index) {
            final date = days[index];
            final isSelected = date == selected;
            final isToday = date == today;
            final hasEvent = eventDays.contains(date);
            final sameMonth = date.month == selected.month;
            return InkWell(
              borderRadius: BorderRadius.circular(8),
              onTap: () => onSelect(date),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Container(
                    width: 27,
                    height: 27,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                        color: isSelected ? cs.primary : null,
                        shape: BoxShape.circle,
                        border: isToday && !isSelected
                            ? Border.all(color: cs.primary, width: 1.5)
                            : null),
                    child: Text('${date.day}',
                        style: tt.bodySmall?.copyWith(
                            color: isSelected
                                ? cs.onPrimary
                                : (sameMonth
                                    ? cs.onSurface
                                    : cs.onSurfaceVariant
                                        .withValues(alpha: .45)),
                            fontWeight: isToday || isSelected
                                ? FontWeight.w700
                                : FontWeight.w500)),
                  ),
                  if (hasEvent)
                    Container(
                        width: 4,
                        height: 4,
                        decoration: BoxDecoration(
                            color: cs.secondary, shape: BoxShape.circle)),
                ],
              ),
            );
          },
        ),
      ],
    );
  }
}

class _AgendaRow extends StatelessWidget {
  const _AgendaRow({
    required this.event,
    required this.locale,
    this.showDate = false,
  });
  final Event event;
  final String locale;
  final bool showDate;

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.only(top: 5),
      child: Row(
        children: [
          SizedBox(
              width: showDate ? 92 : 45,
              child: Text(
                  showDate
                      ? '${DateFormat.MMMd(locale).format(event.startDate)} · '
                          '${DateFormat.Hm(locale).format(event.startDate)}'
                      : DateFormat.Hm(locale).format(event.startDate),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelSmall?.copyWith(
                      color: cs.primary, fontWeight: FontWeight.w700))),
          Expanded(
              child: Text(event.title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.bodySmall)),
        ],
      ),
    );
  }
}
