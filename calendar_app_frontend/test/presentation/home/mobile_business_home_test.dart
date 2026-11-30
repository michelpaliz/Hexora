import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/calendar/events/event.dart';
import 'package:hexora/models/documents/private_document.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/invoice/invoice.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/navigation/dashboard_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/mobile_home/business_home_data.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/mobile_home/mobile_business_home.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/mobile_home/mobile_home_sections.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/overview/widgets/home_calendar_preview.dart';
import 'package:hexora/presentation/utils/roles/group_role.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:hexora/services/user/domain/user_agenda_domain.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:provider/provider.dart';

class _FakeSource implements BusinessHomeDataSource {
  _FakeSource({
    this.recent = const [],
    this.documents = const [],
    this.expenses = 2300,
  });

  final List<Invoice> recent;
  final List<PrivateDocument> documents;
  final double? expenses;
  int summaryCalls = 0;

  @override
  Future<BusinessHomeSummary> loadSummary(String groupId) async {
    summaryCalls++;
    return BusinessHomeSummary(
      invoices: 128,
      paid: 101,
      pending: 27,
      activeClients: 39,
      recentInvoices: recent,
    );
  }

  @override
  Future<BusinessFinanceSnapshot> loadMonthFinance(String groupId,
          {DateTime? now}) async =>
      BusinessFinanceSnapshot(
        from: DateTime(2026, 11),
        toExclusive: DateTime(2026, 12),
        income: 12345.6,
        expenses: expenses,
      );

  @override
  Future<List<PrivateDocument>> loadRecentDocuments(String groupId) async =>
      documents;
}

Group _group({String name = 'Alondra Studio'}) => Group(
      id: 'business-1',
      name: name,
      ownerId: 'owner-1',
      userRoles: const {'owner-1': 'owner'},
      userIds: const ['owner-1'],
      createdTime: DateTime(2026),
      description: '',
    );

class _Recorder {
  final sections = <String>[];
  final menus = <String>[];
  final invoices = <String>[];
  final asked = <String>[];
  var assistantOpened = 0;
  var documentsOpened = 0;

  MobileHomeActions actions({bool withAssistant = true}) => MobileHomeActions(
        openSection: sections.add,
        openInvoicesMenu: menus.add,
        openInvoice: invoices.add,
        openQuickNotes: () => sections.add('quickNotes'),
        openBusinessInfo: () => sections.add('businessInfo'),
        openBillingProfile: () => sections.add('billingProfile'),
        openPremiumPlans: () => sections.add('premiumPlans'),
        openDocuments: () => documentsOpened++,
        askHexora: withAssistant ? asked.add : null,
        openAssistant: withAssistant ? () => assistantOpened++ : null,
      );
}

Future<void> _pump(
  WidgetTester tester, {
  required _Recorder recorder,
  _FakeSource? source,
  double width = 390,
  bool withAssistant = true,
  Locale locale = const Locale('es'),
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = Size(width, 4000);
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
  await tester.pumpWidget(MaterialApp(
    locale: locale,
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
      body: MobileBusinessHome(
        group: _group(),
        userName: 'Michael Mantenimiento',
        actions: recorder.actions(withAssistant: withAssistant),
        dataSource: source ?? _FakeSource(),
        clock: () => DateTime(2026, 11, 30, 16),
        agendaBuilder: (_) => const SizedBox(
          key: ValueKey('fake-agenda'),
          height: 120,
        ),
      ),
    ),
  ));
  await tester.pumpAndSettle();
}

class _Agenda extends UserAgendaDomain {
  _Agenda(this.events);
  final List<Event> events;
  @override
  Future<List<Event>> fetchAgendaUpcoming({
    required String groupId,
    int days = 14,
    int limit = 200,
    String? tz,
  }) async =>
      events;
}

/// Sizes rounded to a tenth of a pixel, ignoring floating-point noise.
Set<String> _sizes(List<Rect> rects) => {
      for (final r in rects)
        '${r.width.toStringAsFixed(1)}x${r.height.toStringAsFixed(1)}',
    };

void main() {
  setUpAll(() async {
    await initializeDateFormatting('es');
    await initializeDateFormatting('en');
  });

  for (final width in const [320.0, 360.0, 375.0, 390.0, 430.0]) {
    testWidgets('renders without overflow at ${width.toInt()} dp',
        (tester) async {
      final recorder = _Recorder();
      await _pump(tester, recorder: recorder, width: width);
      expect(tester.takeException(), isNull);

      // Quick actions form a 3 × 2 grid with equal tiles.
      final tiles = [
        for (final id in const [
          'invoice',
          'receipt',
          'budget',
          'expense',
          'client',
          'task'
        ])
          tester.getRect(find.byKey(ValueKey('mobile-quick-action-$id'))),
      ];
      expect(tiles.take(3).map((r) => r.top).toSet(), hasLength(1));
      expect(tiles.skip(3).map((r) => r.top).toSet(), hasLength(1));
      expect(tiles[3].top, greaterThan(tiles[0].bottom));
      expect(_sizes(tiles), hasLength(1));
      expect(tiles.first.height, greaterThanOrEqualTo(48));

      // Statistics form a 2 × 2 grid.
      final stats = [
        for (final id in const ['invoices', 'paid', 'pending', 'clients'])
          tester.getRect(find.byKey(ValueKey('mobile-home-stat-$id'))),
      ];
      expect(stats[0].top, stats[1].top);
      expect(stats[2].top, greaterThan(stats[0].bottom));
      expect(_sizes(stats), hasLength(1));
    });
  }

  testWidgets('sections follow the default operational order', (tester) async {
    await _pump(tester, recorder: _Recorder());
    final tops = [
      for (final section in kDefaultMobileHomeSections)
        tester
            .getTopLeft(
                find.byKey(ValueKey('mobile-home-section-${section.name}')))
            .dy,
    ];
    final sorted = [...tops]..sort();
    expect(tops, sorted);
    expect(find.text('Buenas tardes, Michael'), findsOneWidget);
    expect(find.text('Así está tu negocio hoy.'), findsOneWidget);
  });

  testWidgets('shows shared metrics and opens their modules', (tester) async {
    final recorder = _Recorder();
    await _pump(tester, recorder: recorder);

    expect(find.text('128'), findsOneWidget);
    expect(find.text('101'), findsOneWidget);
    expect(find.text('39'), findsOneWidget); // active clients
    // Pending appears in the stat grid and as "Por cobrar".
    expect(find.text('27'), findsNWidgets(2));

    await tester.tap(find.byKey(const ValueKey('mobile-home-stat-clients')));
    await tester.tap(find.byKey(const ValueKey('mobile-home-stat-pending')));
    await tester
        .tap(find.byKey(const ValueKey('mobile-home-finance-expenses')));
    await tester.tap(find.byKey(const ValueKey('mobile-home-open-reports')));
    await tester.tap(find.byKey(const ValueKey('mobile-quick-action-receipt')));
    expect(recorder.sections, [
      Sections.services,
      Sections.invoices,
      Sections.expenses,
      Sections.insights,
    ]);
    expect(recorder.menus, ['receipts']);
  });

  testWidgets('empty activity and documents stay compact', (tester) async {
    final recorder = _Recorder();
    await _pump(tester, recorder: recorder);
    final activity = find.byKey(const ValueKey('mobile-home-activity-empty'));
    final documents = find.byKey(const ValueKey('mobile-home-documents-empty'));
    expect(activity, findsOneWidget);
    expect(documents, findsOneWidget);
    expect(tester.getSize(activity).height, lessThan(48));
    expect(tester.getSize(documents).height, lessThan(48));

    await tester.tap(find.byKey(const ValueKey('mobile-home-documents-all')));
    expect(recorder.documentsOpened, 1);
  });

  testWidgets('recent documents list the latest files', (tester) async {
    await _pump(
      tester,
      recorder: _Recorder(),
      source: _FakeSource(documents: [
        PrivateDocument(
          id: 'doc-1',
          groupId: 'business-1',
          title: 'Contrato de alquiler',
          fileName: 'contrato.pdf',
          category: 'Contratos',
          status: 'active',
          createdAt: DateTime.now(),
        ),
      ]),
    );
    expect(find.text('Contrato de alquiler'), findsOneWidget);
    expect(find.byKey(const ValueKey('mobile-home-documents-empty')),
        findsNothing);
  });

  testWidgets('recent activity opens the invoice', (tester) async {
    final recorder = _Recorder();
    await _pump(
      tester,
      recorder: recorder,
      source: _FakeSource(recent: [
        Invoice(
          id: 'inv-1',
          invoiceNumber: 'F-2026-031',
          groupId: 'business-1',
          clientId: 'client-1',
          clientName: 'Clínica Norte',
          issueDate: DateTime.now(),
        ),
      ]),
    );
    expect(find.text('#F-2026-031 · Clínica Norte'), findsOneWidget);
    await tester.tap(find.byKey(const ValueKey('mobile-home-activity-inv-1')));
    expect(recorder.invoices, ['inv-1']);
  });

  testWidgets('tools hide bottom-bar duplicates until View all',
      (tester) async {
    final recorder = _Recorder();
    await _pump(tester, recorder: recorder);

    expect(find.byKey(const ValueKey('mobile-home-tool-services')),
        findsOneWidget);
    expect(
        find.byKey(const ValueKey('mobile-home-tool-banking')), findsOneWidget);
    for (final hidden in const [
      'businessChat',
      'emails',
      'workers',
      'settings',
      'premiumPlans',
    ]) {
      expect(find.byKey(ValueKey('mobile-home-tool-$hidden')), findsNothing);
    }

    await tester.tap(find.byKey(const ValueKey('mobile-home-tools-toggle')));
    await tester.pumpAndSettle();
    for (final id in const [
      'services',
      'quickNotes',
      'maps',
      'businessChat',
      'insights',
      'budgets',
      'banking',
      'emails',
      'telegram',
      'members',
      'workers',
      'settings',
      'businessInfo',
      'billingProfile',
      'premiumPlans',
      'documents',
    ]) {
      expect(find.byKey(ValueKey('mobile-home-tool-$id')), findsOneWidget,
          reason: id);
    }
    await tester
        .tap(find.byKey(const ValueKey('mobile-home-tool-billingProfile')));
    await tester
        .tap(find.byKey(const ValueKey('mobile-home-tool-premiumPlans')));
    expect(recorder.sections, ['billingProfile', 'premiumPlans']);
    expect(tester.takeException(), isNull);
  });

  testWidgets('assistant submits typed questions and respects access',
      (tester) async {
    final recorder = _Recorder();
    await _pump(tester, recorder: recorder);
    expect(find.text('¿En qué puedo ayudarte?'), findsOneWidget);
    await tester.enterText(
      find.byKey(const ValueKey('mobile-home-assistant-input')),
      '¿Cuánto he facturado este mes?',
    );
    await tester.pump();
    await tester.tap(find.byKey(const ValueKey('mobile-home-assistant-send')));
    await tester.tap(find.byKey(const ValueKey('mobile-home-open-assistant')));
    expect(recorder.asked, ['¿Cuánto he facturado este mes?']);
    expect(recorder.assistantOpened, 1);

    final restricted = _Recorder();
    await _pump(tester, recorder: restricted, withAssistant: false);
    expect(find.byKey(const ValueKey('mobile-home-section-assistant')),
        findsNothing);
    expect(find.byType(MobileHomeAssistantCard), findsNothing);
  });

  testWidgets('a missing financial source shows a dash, not zero',
      (tester) async {
    await _pump(
      tester,
      recorder: _Recorder(),
      source: _FakeSource(expenses: null),
    );
    final expenses = find.byKey(const ValueKey('mobile-home-finance-expenses'));
    expect(
      find.descendant(of: expenses, matching: find.text('—')),
      findsOneWidget,
    );
  });

  for (final (locale, first) in const [('es', 'lun'), ('en', 'Sun')]) {
    testWidgets('agenda weekday labels match dates ($locale)', (tester) async {
      tester.view.devicePixelRatio = 1;
      tester.view.physicalSize = const Size(390, 900);
      addTearDown(tester.view.resetDevicePixelRatio);
      addTearDown(tester.view.resetPhysicalSize);
      await tester.pumpWidget(MaterialApp(
        locale: Locale(locale),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: Provider<UserAgendaDomain>.value(
            value: _Agenda(const []),
            child: const HomeCalendarPreview(
              groupId: 'business-1',
              role: GroupRole.owner,
              currentUserId: 'owner-1',
              compact: true,
            ),
          ),
        ),
      ));
      await tester.pumpAndSettle();

      // The first column is the locale's first weekday, and every label sits
      // directly above a date that falls on that weekday.
      final labels = find.byWidgetPredicate((w) =>
          w is Text &&
          w.data != null &&
          w.data!.toLowerCase().startsWith(first.toLowerCase()));
      expect(labels, findsWidgets);
      final firstLabel = tester.getCenter(labels.first);
      final now = DateTime.now();
      final today = DateTime(now.year, now.month, now.day);
      final firstWeekday = locale == 'es' ? DateTime.monday : DateTime.sunday;
      final offset = (today.weekday - firstWeekday + 7) % 7;
      final weekStart = DateTime(today.year, today.month, today.day - offset);
      final startCell = find.text('${weekStart.day}').first;
      expect(
        (tester.getCenter(startCell).dx - firstLabel.dx).abs(),
        lessThan(2),
      );
      expect(find.byKey(const ValueKey('home-calendar-preview-empty')),
          findsOneWidget);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('long business names never overlap top-bar actions',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(320, 640);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        appBar: HexoraMobileAppBar(
          onBack: () {},
          title:
              'Instalaciones y Mantenimientos Integrales del Mediterráneo SL',
          subtitle: 'lunes, 30 de noviembre',
          actions: [
            IconButton(
              key: const ValueKey('notifications'),
              onPressed: () {},
              icon: const Icon(Icons.notifications_none_rounded),
            ),
            IconButton(
              onPressed: () {},
              icon: const Icon(Icons.settings_outlined),
            ),
            IconButton(
              onPressed: () {},
              icon: const Icon(Icons.account_circle_outlined),
            ),
          ],
        ),
      ),
    ));
    final title = find.textContaining('Instalaciones');
    final firstAction = find.byKey(const ValueKey('notifications'));
    expect(tester.getRect(title).right,
        lessThanOrEqualTo(tester.getRect(firstAction).left));
    expect(tester.takeException(), isNull);
  });
}
