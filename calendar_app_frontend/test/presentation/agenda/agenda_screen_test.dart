import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/calendar/agenda_model.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/agenda/agenda_data.dart';
import 'package:hexora/presentation/screens/agenda/agenda_screen.dart';
import 'package:hexora/presentation/screens/agenda/widgets/agenda_workspace.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:intl/date_symbol_data_local.dart';

final _today = DateUtils.dateOnly(DateTime.now());

Event _event(
  String id, {
  int day = 0,
  int hour = 9,
  bool done = false,
  String? client,
  String? service,
  List<String> recipients = const [],
}) =>
    Event(
      id: id,
      title: 'Visita $id',
      ownerId: 'owner',
      type: 'work_visit',
      startDate: _today.add(Duration(days: day, hours: hour)),
      endDate: _today.add(Duration(days: day, hours: hour + 1)),
      isDone: done,
      clientId: client,
      primaryServiceId: service,
      recipients: recipients,
    );

class _FakeSource extends AgendaDataSource {
  _FakeSource(this.events, {this.fail = false});

  List<Event> events;
  bool fail;
  final calls = <(DateTime, int)>[];

  @override
  Future<List<Event>> loadEvents(
      String groupId, DateTime from, int days) async {
    calls.add((from, days));
    if (fail) throw Exception('offline');
    final end = from.add(Duration(days: days));
    return events
        .where((e) => !e.startDate.isBefore(from) && e.startDate.isBefore(end))
        .toList();
  }

  @override
  Future<AgendaDirectory> loadDirectory(String groupId) async =>
      const AgendaDirectory(
        clients: {'c1': 'Acme', 'c2': 'Bravo'},
        services: {'s1': 'Limpieza'},
        members: {'owner': 'Ana Owner', 'w1': 'Luis Worker'},
      );
}

List<Event> _sample() => [
      _event('a', client: 'c1', service: 's1', recipients: ['w1']),
      _event('b', hour: 11, done: true, client: 'c2'),
      _event('c', day: 1, client: 'c1', service: 's1'),
      _event('d', day: 20, client: 'c2'),
    ];

Future<_FakeSource> _pump(
  WidgetTester tester, {
  List<Event>? events,
  Size size = const Size(1440, 900),
  Brightness brightness = Brightness.light,
  double textScale = 1,
  bool pushed = true,
  bool fail = false,
}) async {
  tester.view.physicalSize = size;
  tester.view.devicePixelRatio = 1;
  addTearDown(tester.view.resetPhysicalSize);
  addTearDown(tester.view.resetDevicePixelRatio);
  final source = _FakeSource(events ?? _sample(), fail: fail);
  final agenda = AgendaScreen(groupId: 'g1', dataSource: source);
  await tester.pumpWidget(MaterialApp(
    theme: AppTheme.forPlatform(brightness, platform: TargetPlatform.windows),
    locale: const Locale('es'),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    builder: (context, child) => MediaQuery(
      data: MediaQuery.of(context)
          .copyWith(textScaler: TextScaler.linear(textScale)),
      child: child!,
    ),
    routes: {
      AppRoutes.eventDetail: (context) => Scaffold(
            body: Text(
                'detail:${(ModalRoute.of(context)!.settings.arguments as Event).id}'),
          ),
    },
    home: pushed
        ? Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () => Navigator.of(context)
                      .push(MaterialPageRoute(builder: (_) => agenda)),
                  child: const Text('open'),
                ),
              ),
            ),
          )
        : agenda,
  ));
  if (pushed) {
    await tester.tap(find.text('open'));
  }
  await tester.pumpAndSettle();
  return source;
}

String _stat(WidgetTester tester, String key) => tester
    .widget<Text>(find
        .descendant(of: find.byKey(ValueKey(key)), matching: find.byType(Text))
        .first)
    .data!;

void main() {
  setUpAll(() => initializeDateFormatting('es'));

  group('pure helpers', () {
    test('progress is only measured when there are events', () {
      expect(AgendaStats.of(const []).progress, isNull);
      final items = _sample()
          .map((e) => AgendaItem(event: e, color: Colors.blue))
          .toList();
      final stats = AgendaStats.of(items);
      expect(stats.total, 4);
      expect(stats.completed, 1);
      expect(stats.pending, 3);
      expect(stats.progress, 0.25);
    });

    test('member filter matches assigned workers, else the owner', () {
      final delegated = _event('x', recipients: ['w1']);
      final own = _event('y');
      expect(const AgendaFilters(memberId: 'w1').matches(delegated), isTrue);
      expect(
          const AgendaFilters(memberId: 'owner').matches(delegated), isFalse);
      expect(const AgendaFilters(memberId: 'owner').matches(own), isTrue);
      expect(
          const AgendaFilters(status: AgendaStatusFilter.completed)
              .matches(own),
          isFalse);
    });

    test('filter options only list values present in the period', () {
      final items = [_event('a', client: 'c1', service: 's1')]
          .map((e) => AgendaItem(event: e, color: Colors.blue));
      final options = AgendaFilterOptions.from(
        items,
        const AgendaDirectory(
          clients: {'c1': 'Acme', 'c2': 'Bravo'},
          services: {'s1': 'Limpieza'},
          members: {'owner': 'Ana'},
        ),
      );
      expect(options.clients.map((e) => e.value), ['Acme']);
      expect(options.services.map((e) => e.value), ['Limpieza']);
      expect(options.members.map((e) => e.value), ['Ana']);
    });
  });

  testWidgets('standalone desktop route has no app bar, FAB or duplicate title',
      (tester) async {
    await _pump(tester);
    expect(find.byType(AppBar), findsNothing);
    expect(find.byType(FloatingActionButton), findsNothing);
    expect(find.text('Agenda'), findsOneWidget);
    expect(find.text('Crear evento'), findsNothing);

    final back = find.byKey(const ValueKey('agenda-back'));
    expect(back, findsOneWidget);
    final icon = tester.widget<IconButton>(back);
    final cs = Theme.of(tester.element(back)).colorScheme;
    expect(icon.color, cs.onSurface, reason: 'readable on the canvas');
    await tester.tap(back);
    await tester.pumpAndSettle();
    expect(find.text('open'), findsOneWidget);
  });

  testWidgets('statistics, grouped list and row details', (tester) async {
    await _pump(tester);
    // Only the 14-day period is loaded: a, b, c (d is on day 20).
    expect(_stat(tester, 'agenda-stat-total'), '3');
    expect(_stat(tester, 'agenda-stat-pending'), '2');
    expect(_stat(tester, 'agenda-stat-completed'), '1');
    expect(find.byKey(const ValueKey('agenda-progress')), findsOneWidget);
    expect(find.text('33% completado'), findsOneWidget);

    expect(find.text('Hoy'), findsWidgets);
    expect(find.text('Mañana'), findsOneWidget);
    expect(find.text('Visita a'), findsOneWidget);
    expect(find.text('Visita d'), findsNothing);

    final row = find.byKey(const ValueKey('agenda-event-a'));
    expect(
        find.descendant(of: row, matching: find.text('Acme')), findsOneWidget);
    expect(find.descendant(of: row, matching: find.text('Limpieza')),
        findsOneWidget);
    expect(find.descendant(of: row, matching: find.text('Luis Worker')),
        findsOneWidget);
    expect(find.descendant(of: row, matching: find.text('Pendiente')),
        findsOneWidget);
    expect(
        find.descendant(
            of: find.byKey(const ValueKey('agenda-event-b')),
            matching: find.text('Completado')),
        findsOneWidget);
    expect(find.textContaining('de 0'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  testWidgets('empty period shows no progress and a compact empty state',
      (tester) async {
    await _pump(tester, events: const []);
    expect(_stat(tester, 'agenda-stat-total'), '0');
    expect(find.byKey(const ValueKey('agenda-progress')), findsNothing);
    expect(find.textContaining('0 de 0'), findsNothing);
    expect(find.byKey(const ValueKey('agenda-empty-range')), findsOneWidget);
    expect(find.text('No hay eventos programados'), findsOneWidget);
    expect(find.textContaining('visitas, reuniones o tareas'), findsOneWidget);
    final empty =
        tester.getRect(find.byKey(const ValueKey('agenda-empty-range')));
    expect(empty.height, lessThan(260), reason: 'not a viewport-sized box');
  });

  testWidgets('horizontal date strip: today marked, day selection, paging',
      (tester) async {
    final source = await _pump(tester);
    String key(DateTime d) =>
        'agenda-day-${d.year.toString().padLeft(4, '0')}-${d.month.toString().padLeft(2, '0')}-${d.day.toString().padLeft(2, '0')}';
    final todayCell = find.byKey(ValueKey(key(_today)));
    final lastCell =
        find.byKey(ValueKey(key(_today.add(const Duration(days: 13)))));
    expect(todayCell, findsOneWidget);
    expect(lastCell, findsOneWidget);
    expect(tester.getRect(todayCell).top, tester.getRect(lastCell).top,
        reason: 'one horizontal row');

    // A day with no events while the period has some.
    final empty = _today.add(const Duration(days: 3));
    await tester.tap(find.byKey(ValueKey(key(empty))));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('agenda-empty-day')), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('agenda-show-all-days')));
    await tester.pumpAndSettle();
    expect(find.text('Visita a'), findsOneWidget);

    // Previous is disabled on the current period; next loads the following.
    expect(
        tester
            .widget<IconButton>(
                find.byKey(const ValueKey('agenda-previous-period')))
            .onPressed,
        isNull);
    expect(find.byKey(const ValueKey('agenda-today')), findsNothing);
    await tester.tap(find.byKey(const ValueKey('agenda-next-period')));
    await tester.pumpAndSettle();
    expect(source.calls.last, (_today.add(const Duration(days: 14)), 14));
    expect(find.text('Visita d'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('agenda-today')));
    await tester.pumpAndSettle();
    expect(source.calls.last, (_today, 14));

    await tester.tap(find.byKey(const ValueKey('agenda-range-30')));
    await tester.pumpAndSettle();
    expect(source.calls.last, (_today, 30));
    expect(find.text('Visita d'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('filters narrow the list and can be cleared', (tester) async {
    await _pump(tester);
    await tester.tap(find.byKey(const ValueKey('agenda-filter-member')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Luis Worker').last);
    await tester.pumpAndSettle();
    expect(find.text('Visita a'), findsOneWidget);
    expect(find.text('Visita c'), findsNothing);
    expect(_stat(tester, 'agenda-stat-total'), '1');

    await tester.tap(find.byKey(const ValueKey('agenda-filter-status')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Completado').last);
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('agenda-empty-filtered')), findsOneWidget);
    await tester.tap(find.text('Quitar filtros').last);
    await tester.pumpAndSettle();
    expect(find.text('Visita c'), findsOneWidget);
  });

  testWidgets('wide screens inspect in a side panel, then open the event',
      (tester) async {
    await _pump(tester);
    await tester.tap(find.byKey(const ValueKey('agenda-event-a')));
    await tester.pumpAndSettle();
    expect(find.byKey(const ValueKey('agenda-open-event')), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('agenda-open-event')));
    await tester.pumpAndSettle();
    expect(find.text('detail:a'), findsOneWidget);
  });

  testWidgets('narrow screens open the event screen directly', (tester) async {
    await _pump(tester, size: const Size(390, 820));
    await tester.tap(find.text('Visita a'));
    await tester.pumpAndSettle();
    expect(find.text('detail:a'), findsOneWidget);
  });

  for (final brightness in Brightness.values) {
    testWidgets('phone layout scrolls the date strip ($brightness)',
        (tester) async {
      await _pump(tester,
          size: const Size(360, 780), brightness: brightness, textScale: 1.3);
      await tester.tap(find.byKey(const ValueKey('agenda-range-30')));
      await tester.pumpAndSettle();
      expect(find.byKey(const ValueKey('agenda-date-strip-scroll')),
          findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('every width from phone to desktop lays out cleanly',
      (tester) async {
    for (var w = 320.0; w <= 1600; w += 80) {
      await _pump(tester, size: Size(w, 820), pushed: false);
      expect(tester.takeException(), isNull, reason: 'width $w');
    }
    await _pump(tester, size: const Size(1200, 480), pushed: false);
    expect(tester.takeException(), isNull, reason: 'short window');
  });

  testWidgets('load errors offer a retry', (tester) async {
    final source = await _pump(tester, fail: true);
    expect(find.textContaining('offline'), findsOneWidget);
    source.fail = false;
    await tester.tap(find.widgetWithText(OutlinedButton, 'Actualizar'));
    await tester.pumpAndSettle();
    expect(find.text('Visita a'), findsOneWidget);
  });

  for (final width in [1440.0, 320.0]) {
    testWidgets(
        'header shows one primary create action and calendar access '
        '($width)', (tester) async {
      tester.view.physicalSize = Size(width, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      var created = 0;
      var calendar = 0;
      await tester.pumpWidget(MaterialApp(
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: AgendaWorkspace(
            items: const [],
            directory: AgendaDirectory.empty,
            filters: const AgendaFilters(),
            onFiltersChanged: (_) {},
            rangeStart: _today,
            daysRange: 14,
            onRangeChanged: (_) {},
            onPreviousPeriod: null,
            onNextPeriod: () {},
            onToday: null,
            selectedDay: null,
            onSelectDay: (_) {},
            selectedEventId: null,
            onSelectEvent: (_) {},
            onOpenEvent: (_) {},
            onRefresh: () {},
            onCreateEvent: () => created++,
            onOpenCalendar: () => calendar++,
          ),
        ),
      ));
      expect(find.byKey(const ValueKey('agenda-add-event')), findsOneWidget);
      await tester.tap(find.byKey(const ValueKey('agenda-add-event')));
      await tester.tap(find.byKey(const ValueKey('agenda-open-calendar')));
      expect(created, 1);
      expect(calendar, 1);
      // The empty state offers the same action, not a second button style.
      expect(
          find.widgetWithText(OutlinedButton, 'Añadir evento'), findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }
}
