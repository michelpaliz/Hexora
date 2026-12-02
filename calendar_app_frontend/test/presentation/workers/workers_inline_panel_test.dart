import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/time_tracking/time_entry.dart';
import 'package:hexora/models/time_tracking/working_time_history.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/models/workers/worker.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/right_panel_workers_inline.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/widgets/worker_monthly_overview_inline.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/widgets/month_list.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/monthly_overview/widgets/year_switcher.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/create_time_entry_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/create_time_entry/sections/worker_selection_section.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/worker_time_tracking/worker_time_tracking_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/worker/entry_screen/tracking/screens/worker_time_tracking/widgets/stats_header.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/widgets/status_filter_chips.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/widgets/worker_directory_view.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/widgets/workers_form_panel.dart';
import 'package:hexora/presentation/screens/workspace/sections/workers/widgets/worker_list_section.dart';
import 'package:hexora/presentation/shared/widgets/buttons/hexora_button.dart';
import 'package:hexora/services/time_tracking/repository/time_tracking_repository.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:provider/provider.dart';

class _User extends ChangeNotifier implements UserDomain {
  @override
  User? get user => User(
        id: 'owner',
        name: 'Owner',
        email: 'owner@example.com',
        userName: 'owner',
        groupIds: const ['group'],
        emailVerified: true,
      );

  @override
  Future<String> getAuthToken({bool forceRefresh = false}) async => 'test';
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Repository implements ITimeTrackingRepository {
  _Repository({this.withEntries = false});

  final bool withEntries;
  String? createdWorkerId;
  Worker? createdWorker;

  @override
  dynamic noSuchMethod(Invocation invocation) {
    if (invocation.memberName == #createTimeEntry) {
      final entry = invocation.positionalArguments[1] as TimeEntry;
      createdWorkerId = entry.workerId;
      return Future.value(entry.copyWith(id: 'entry'));
    }
    if (invocation.memberName == #addWorker) {
      final worker = invocation.positionalArguments[1] as Worker;
      createdWorker = worker;
      return Future.value(worker.copyWith(id: 'created-worker'));
    }
    if (invocation.memberName == #getWorkers) {
      final status = invocation.namedArguments[#status] as WorkerStatus?;
      return Future.value([
        const Worker(
            id: 'worker',
            groupId: 'group',
            displayName: 'Trejo',
            status: WorkerStatus.active),
        const Worker(
            id: 'owner-worker',
            groupId: 'group',
            userId: 'owner',
            displayName: 'Zoe',
            status: WorkerStatus.active),
        const Worker(
            id: 'admin-worker',
            groupId: 'group',
            userId: 'admin',
            displayName: 'Michael',
            status: WorkerStatus.active),
        const Worker(
            id: 'co-admin-worker',
            groupId: 'group',
            userId: 'co-admin',
            displayName: 'Alex',
            status: WorkerStatus.archived),
      ].where((worker) => status == null || worker.status == status).toList());
    }
    if (invocation.memberName == #getActiveWorkersTotals) {
      return Future.value(<String, dynamic>{
        'totalHours': withEntries ? 8.0 : 0.0,
        'totalPay': withEntries ? 160.0 : 0.0,
        'currency': 'EUR',
      });
    }
    if (invocation.memberName == #getWorkerTotals) {
      return Future.value(<String, dynamic>{
        'totalHours': withEntries ? '8.00' : '0.00',
        'totalPay': withEntries ? '160.00' : '0.00',
        'netPay': withEntries ? '160.00' : '0.00',
        'currency': 'EUR',
      });
    }
    if (invocation.memberName == #getWorkingTimeHistory) {
      return Future.value(WorkingTimeHistoryResponse.fromJson({}));
    }
    if (invocation.memberName == #getTimeEntries) {
      final now = DateTime.now();
      return Future.value(withEntries
          ? <TimeEntry>[
              TimeEntry(
                id: 'entry',
                workerId: 'worker',
                start: DateTime(now.year, now.month, 3, 8),
                end: DateTime(now.year, now.month, 3, 16),
              ),
            ]
          : <TimeEntry>[]);
    }
    return super.noSuchMethod(invocation);
  }
}

void main() {
  testWidgets('worker editor actions fit a compact detail panel',
      (tester) async {
    tester.view.physicalSize = const Size(800, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final controller = TabController(length: 2, vsync: tester);
    addTearDown(controller.dispose);
    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.fromBrightness(Brightness.light),
      locale: const Locale('es'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
          body: Center(
              child: SizedBox(
        width: 350,
        height: 850,
        child: WorkersFormPanel(
          group: Group(
              id: 'group',
              name: 'Team',
              ownerId: 'owner',
              userRoles: const {},
              userIds: const [],
              createdTime: DateTime(2026),
              description: ''),
          repo: _Repository(),
          getToken: () async => 'test',
          selectedWorker: const Worker(
              id: 'worker',
              groupId: 'group',
              displayName: 'Trejo',
              status: WorkerStatus.active),
          allWorkers: const [],
          onSaved: (_, __) {},
          tabController: controller,
        ),
      ))),
    ));
    await tester.pumpAndSettle();
    expect(find.text('Trejo'), findsWidgets);
    final surface = find.byKey(const ValueKey('worker-edit-form-surface'));
    expect(tester.getSize(surface).height, lessThan(750));
    expect(tester.getTopLeft(surface).dy,
        greaterThan(tester.getTopLeft(find.byType(WorkersFormPanel)).dy));
    final remove = find.text('Eliminar trabajador');
    await tester.ensureVisible(remove);
    await tester.pumpAndSettle();
    expect(remove, findsOneWidget);
    expect(
        find.widgetWithText(HexoraButton, 'Guardar cambios'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets('workers panel uses compact navigation on mobile',
      (tester) async {
    tester.view.physicalSize = const Size(475, 844);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(MultiProvider(
      providers: [
        ChangeNotifierProvider<UserDomain>(create: (_) => _User()),
        Provider<ITimeTrackingRepository>(create: (_) => _Repository()),
      ],
      child: MaterialApp(
        theme: AppTheme.fromBrightness(Brightness.light),
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: WorkersInlinePanel(
            group: Group(
              id: 'group',
              name: 'Team',
              ownerId: 'owner',
              userRoles: const {'owner': 'owner'},
              userIds: const ['owner'],
              createdTime: DateTime(2026),
              description: '',
            ),
          ),
        ),
      ),
    ));
    await tester.pumpAndSettle();

    final selector = find.byKey(
      const ValueKey('workers-mobile-section-selector'),
    );
    expect(selector, findsOneWidget);
    expect(tester.getSize(selector).width, lessThanOrEqualTo(459));
    expect(tester.takeException(), isNull);

    await tester.tap(selector);
    await tester.pumpAndSettle();
    expect(find.text('Resumen del mes'), findsOneWidget);
    expect(find.text('Importar Telegram'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('worker list and detail remain usable at supported phone widths',
      (tester) async {
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    tester.view.devicePixelRatio = 1;

    for (final populated in [false, true]) {
      for (final width in [320.0, 360.0, 375.0, 390.0, 430.0]) {
        tester.view.physicalSize = Size(width, 800);
        await tester.pumpWidget(MultiProvider(
          key: ValueKey('workers-$width-$populated'),
          providers: [
            ChangeNotifierProvider<UserDomain>(create: (_) => _User()),
            Provider<ITimeTrackingRepository>(
              create: (_) => _Repository(withEntries: populated),
            ),
          ],
          child: MaterialApp(
            theme: AppTheme.fromBrightness(Brightness.light),
            locale: const Locale('es'),
            localizationsDelegates: AppLocalizations.localizationsDelegates,
            supportedLocales: AppLocalizations.supportedLocales,
            home: Scaffold(
              body: WorkersInlinePanel(
                group: Group(
                  id: 'group',
                  name: 'Team',
                  ownerId: 'owner',
                  userRoles: const {'owner': 'owner'},
                  userIds: const ['owner'],
                  createdTime: DateTime(2026),
                  description: '',
                ),
              ),
            ),
          ),
        ));
        await tester.pumpAndSettle();

        expect(find.byType(WorkerDirectoryView), findsOneWidget,
            reason: 'worker list at $width dp');
        if (!populated && width == 320) {
          await tester.enterText(find.byType(TextField).first, 'Trejo');
          await tester.pumpAndSettle();
        }

        final trejoRow = find.descendant(
          of: find.byType(WorkerListSection),
          matching: find.text('Trejo'),
        );
        await tester.tap(trejoRow.first);
        await tester.pumpAndSettle();

        expect(
            find.byKey(const ValueKey('worker-mobile-detail')), findsOneWidget,
            reason: 'worker detail at $width dp');
        expect(find.byKey(const ValueKey('worker-mobile-selector')),
            findsOneWidget);
        expect(find.byKey(const ValueKey('worker-previous-month')),
            findsOneWidget);
        expect(find.text('Registrar horas'), findsWidgets);
        expect(
            find.byType(StatsHeader), populated ? findsOneWidget : findsNothing,
            reason: 'populated state at $width dp');
        int? changedMonth;
        if (!populated && width == 320) {
          await tester.tap(find.byKey(const ValueKey('worker-next-month')));
          await tester.pumpAndSettle();
          changedMonth = tester
              .widget<WorkerTimeTrackingScreen>(
                find.byType(WorkerTimeTrackingScreen),
              )
              .initialMonth;
          await tester.tap(find.descendant(
            of: find.byType(WorkerTimeTrackingScreen),
            matching: find.text('Registrar horas'),
          ));
          await tester.pumpAndSettle();
          expect(find.byType(CreateTimeEntryScreen), findsOneWidget);
          await tester
              .tap(find.byKey(const ValueKey('embedded-time-entry-back')));
          await tester.pumpAndSettle();
          expect(find.byType(CreateTimeEntryScreen), findsNothing);
          expect(
            tester
                .widget<WorkerTimeTrackingScreen>(
                  find.byType(WorkerTimeTrackingScreen),
                )
                .initialMonth,
            changedMonth,
          );
        }
        await tester.tap(find.byKey(const ValueKey('worker-mobile-selector')));
        await tester.pumpAndSettle();
        expect(find.text('Seleccionar trabajador'), findsOneWidget);
        if (!populated && width == 320) {
          await tester.tap(find.text('Zoe').last);
        } else {
          Navigator.of(tester.element(find.text('Seleccionar trabajador')))
              .pop();
        }
        await tester.pumpAndSettle();
        if (!populated && width == 320) {
          expect(
            tester
                .widget<WorkerMonthlyOverviewInline>(
                  find.byType(WorkerMonthlyOverviewInline),
                )
                .worker
                .id,
            'owner-worker',
          );
        }

        await tester
            .tap(find.byKey(const ValueKey('worker-mobile-detail-back')));
        await tester.pumpAndSettle();
        expect(find.byType(WorkerDirectoryView), findsOneWidget);
        if (!populated && width == 320) {
          expect(
            tester
                .widget<TextField>(find.byType(TextField).first)
                .controller
                ?.text,
            'Trejo',
          );
          await tester.tap(trejoRow.first);
          await tester.pumpAndSettle();
          expect(
            tester
                .widget<WorkerTimeTrackingScreen>(
                  find.byType(WorkerTimeTrackingScreen),
                )
                .initialMonth,
            changedMonth,
          );
          await tester
              .tap(find.byKey(const ValueKey('worker-mobile-detail-back')));
          await tester.pumpAndSettle();
        }
        expect(tester.takeException(), isNull,
            reason: 'layout at $width dp (populated: $populated)');
      }
    }
  });

  testWidgets(
      'dashboard directory separates partners and preserves status filter',
      (tester) async {
    final repository = _Repository();
    tester.view.physicalSize = const Size(1600, 1000);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(MultiProvider(
      providers: [
        ChangeNotifierProvider<UserDomain>(create: (_) => _User()),
        Provider<ITimeTrackingRepository>.value(value: repository),
      ],
      child: MaterialApp(
        theme: AppTheme.fromBrightness(Brightness.light),
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
            body: WorkersInlinePanel(
                group: Group(
          id: 'group',
          name: 'Team',
          ownerId: 'owner',
          userRoles: {'admin': 'admin', 'co-admin': 'co-admin'},
          userIds: ['owner', 'admin', 'co-admin'],
          createdTime: DateTime(2026),
          description: '',
        ))),
      ),
    ));
    await tester.pumpAndSettle();
    expect(tester.takeException(), isNull);
    final directoryRect = tester.getRect(find.byType(WorkerDirectoryView));
    final formRect = tester.getRect(find.byType(WorkersFormPanel));
    expect(find.byKey(const ValueKey('workers-directory-surface')),
        findsOneWidget);
    expect(
        find.byKey(const ValueKey('workers-details-surface')), findsOneWidget);
    expect(
        tester
            .getSize(find.byKey(const ValueKey('workers-details-surface')))
            .width,
        lessThanOrEqualTo(520));
    expect(directoryRect.right, lessThan(formRect.left));
    expect(directoryRect.top, formRect.top);
    expect(directoryRect.width, greaterThan(formRect.width));
    List<String> visibleIds() => tester
        .widget<WorkerListSection>(find.byType(WorkerListSection))
        .workers
        .map((w) => w.id)
        .toList();
    expect(visibleIds(), ['worker']);
    expect(
        find.descendant(
          of: find.byType(WorkersFormPanel),
          matching: find.text('Registrar horas'),
        ),
        findsNothing);
    final directoryList =
        tester.widget<WorkerListSection>(find.byType(WorkerListSection));
    directoryList.onAddHours(directoryList.workers.single);
    await tester.pumpAndSettle();
    expect(find.byType(CreateTimeEntryScreen), findsOneWidget);
    expect(
        tester
            .widget<CreateTimeEntryScreen>(find.byType(CreateTimeEntryScreen))
            .fixedWorker
            ?.id,
        'worker');
    expect(find.byType(WorkerSelectionSection), findsNothing);
    expect(find.text('Trabajadores (1)'), findsNothing);
    expect(find.text('Fecha y hora de inicio'), findsOneWidget);
    expect(find.text('Fecha y hora de fin'), findsOneWidget);
    expect(
        find.descendant(
          of: find.byType(WorkersFormPanel),
          matching: find.text('Registrar horas'),
        ),
        findsNothing);
    await tester.tap(find.byIcon(Icons.arrow_back_rounded).last);
    await tester.pumpAndSettle();
    expect(find.byType(CreateTimeEntryScreen), findsNothing);
    await tester.tap(find.byTooltip('Ver horas').first);
    await tester.pumpAndSettle();
    expect(find.byType(WorkerMonthlyOverviewInline), findsOneWidget);
    expect(find.byType(WorkerDirectoryView), findsNothing);
    expect(
        Navigator.of(tester.element(find.byType(WorkersInlinePanel))).canPop(),
        isFalse);
    expect(find.text('Registrar horas'), findsWidgets);
    expect(
        tester
            .widget<WorkerMonthlyOverviewInline>(
                find.byType(WorkerMonthlyOverviewInline))
            .worker
            .id,
        'worker');
    expect(tester.takeException(), isNull);
    final monthsRect = tester.getRect(find.byType(MonthList));
    final valuesRect = tester.getRect(find.byType(WorkerTimeTrackingScreen));
    expect(monthsRect.right, lessThan(valuesRect.left));
    WorkerTimeTrackingScreen tracking() =>
        tester.widget<WorkerTimeTrackingScreen>(
            find.byType(WorkerTimeTrackingScreen));
    expect(tracking().embedded, isTrue);
    expect(tracking().worker.id, 'worker');
    final embeddedTracking = find.byType(WorkerTimeTrackingScreen);
    await tester.tap(find.descendant(
      of: embeddedTracking,
      matching: find.text('Registrar horas'),
    ));
    await tester.pumpAndSettle();
    expect(
        find.descendant(
          of: embeddedTracking,
          matching: find.byType(CreateTimeEntryScreen),
        ),
        findsOneWidget);
    expect(
        find.descendant(
          of: embeddedTracking,
          matching: find.byKey(const ValueKey('embedded-time-entry-back')),
        ),
        findsOneWidget);
    expect(
        find.descendant(
          of: embeddedTracking,
          matching: find.byType(WorkerSelectionSection),
        ),
        findsNothing);
    expect(
        tester
            .widget<CreateTimeEntryScreen>(find.descendant(
              of: embeddedTracking,
              matching: find.byType(CreateTimeEntryScreen),
            ))
            .fixedWorker
            ?.id,
        'worker');
    expect(find.byType(BottomSheet), findsNothing);
    await tester.tap(find.byKey(const ValueKey('embedded-time-entry-back')));
    await tester.pumpAndSettle();
    expect(find.byType(CreateTimeEntryScreen), findsNothing);
    final monthList = tester.widget<MonthList>(find.byType(MonthList));
    final nextMonth = monthList.selectedMonth == 1 ? 2 : 1;
    monthList.onTapMonth(nextMonth);
    await tester.pumpAndSettle();
    expect(tracking().initialMonth, nextMonth);
    final years = tester.widget<YearSwitcher>(find.byType(YearSwitcher));
    years.onYearChanged(years.year - 1);
    await tester.pumpAndSettle();
    expect(tracking().initialYear, years.year - 1);
    expect(tracking().initialMonth, nextMonth);
    expect(tester.takeException(), isNull);
    await tester.tap(find.byTooltip('Atrás'));
    await tester.pumpAndSettle();
    expect(visibleIds(), ['worker']);
    await tester.tap(find.byKey(const ValueKey('directory-partners')));
    await tester.pumpAndSettle();
    expect(visibleIds(), ['owner-worker', 'admin-worker', 'co-admin-worker']);
    expect(find.text('Propietario'), findsOneWidget);
    expect(find.text('Administrador'), findsOneWidget);
    expect(find.text('Co-admin'), findsOneWidget);
    await tester.enterText(find.byType(TextField).first, 'Michael');
    await tester.pumpAndSettle();
    expect(visibleIds(), ['admin-worker']);
    await tester.tap(find.byTooltip('Limpiar búsqueda'));
    await tester.pumpAndSettle();
    if (find.byType(DropdownButton<bool>).evaluate().isNotEmpty) {
      await tester.tap(find.byType(DropdownButton<bool>));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Z–A').last);
    } else {
      await tester.tap(find.byTooltip('Opciones de vista'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Nombre (Z–A)'));
    }
    await tester.pumpAndSettle();
    expect(visibleIds(), ['owner-worker', 'admin-worker', 'co-admin-worker']);
    if (find.byType(StatusFilterChips).evaluate().isNotEmpty) {
      await tester.tap(find.descendant(
        of: find.byType(StatusFilterChips),
        matching: find.text('Inactivos'),
      ));
    } else {
      await tester.tap(find.byTooltip('Filtros'));
      await tester.pumpAndSettle();
      await tester.tap(find.byWidgetPredicate((widget) =>
          widget is CheckedPopupMenuItem<WorkerStatusFilter> &&
          widget.value == WorkerStatusFilter.inactive));
    }
    await tester.pumpAndSettle();
    expect(visibleIds(), ['co-admin-worker']);
    await tester.tap(find.byKey(const ValueKey('directory-workers')));
    await tester.pumpAndSettle();
    expect(find.text('No hay resultados coincidentes'), findsOneWidget);
    await tester.tap(find.text('Añadir trabajador'));
    await tester.pumpAndSettle();
    final form = tester.widget<WorkersFormPanel>(find.byType(WorkersFormPanel));
    expect(form.tabController.index, 1);
    expect(find.byType(WorkerDirectoryView), findsOneWidget);
    expect(find.text('Volver al equipo'), findsNothing);

    final createForm = find.descendant(
      of: find.byType(WorkersFormPanel),
      matching: find.byKey(const ValueKey('create-worker')),
    );
    final nameField = find
        .descendant(
          of: createForm,
          matching: find.byType(TextFormField),
        )
        .first;
    await tester.enterText(nameField, 'Nuevo trabajador');
    final saveButton = find.descendant(
      of: createForm,
      matching: find.byType(HexoraButton),
    );
    await tester.ensureVisible(saveButton);
    await tester.tap(saveButton);
    await tester.pumpAndSettle();
    expect(repository.createdWorker?.displayName, 'Nuevo trabajador');
    expect(form.tabController.index, 0);
    expect(tester.takeException(), isNull);
  });

  testWidgets('general registration keeps multi-worker selection controls',
      (tester) async {
    final group = Group(
      id: 'group',
      name: 'Team',
      ownerId: 'owner',
      userRoles: const {},
      userIds: const ['owner'],
      createdTime: DateTime(2026),
      description: '',
    );
    const worker = Worker(
      id: 'worker',
      groupId: 'group',
      displayName: 'Trejo',
      status: WorkerStatus.active,
    );

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.fromBrightness(Brightness.light),
      locale: const Locale('es'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: CreateTimeEntryScreen(
          group: group,
          workers: const [worker],
          embedded: true,
        ),
      ),
    ));
    await tester.pumpAndSettle();

    expect(find.byType(WorkerSelectionSection), findsOneWidget);
    expect(find.text('Trabajadores (1)'), findsOneWidget);
    expect(find.byType(PopupMenuButton<String>), findsOneWidget);
    expect(
        tester
            .widget<CreateTimeEntryScreen>(find.byType(CreateTimeEntryScreen))
            .fixedWorker,
        isNull);
  });

  testWidgets('fixed-worker registration always saves to the locked worker',
      (tester) async {
    final repo = _Repository();
    final group = Group(
      id: 'group',
      name: 'Team',
      ownerId: 'owner',
      userRoles: const {},
      userIds: const ['owner'],
      createdTime: DateTime(2026),
      description: '',
    );
    const worker = Worker(
      id: 'worker',
      groupId: 'group',
      displayName: 'Trejo',
      status: WorkerStatus.active,
    );
    const other = Worker(
      id: 'other',
      groupId: 'group',
      displayName: 'Other',
      status: WorkerStatus.active,
    );

    await tester.pumpWidget(MultiProvider(
      providers: [
        ChangeNotifierProvider<UserDomain>(create: (_) => _User()),
        Provider<ITimeTrackingRepository>.value(value: repo),
      ],
      child: MaterialApp(
        theme: AppTheme.fromBrightness(Brightness.light),
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: CreateTimeEntryScreen(
            group: group,
            workers: const [worker, other],
            fixedWorker: worker,
            initialSelectedIds: const {'other'},
            embedded: true,
          ),
        ),
      ),
    ));
    await tester.pumpAndSettle();

    expect(find.byType(WorkerSelectionSection), findsNothing);
    await tester.tap(find.widgetWithText(HexoraButton, 'Registrar horas'));
    await tester.pumpAndSettle();

    expect(repo.createdWorkerId, 'worker');
  });
}
