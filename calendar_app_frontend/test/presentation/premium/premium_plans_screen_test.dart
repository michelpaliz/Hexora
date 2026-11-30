import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/groups/group_features.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_plans_screen.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';

const _features = GroupFeatures(
  timeTracking: TimeTrackingSettings(
    enabled: true,
    roundingPreset: TimeRoundingPreset.nearest5Tie05Down,
    currency: 'EUR',
  ),
  premiumEmail: true,
);

Group _group({DateTime? freePeriodEndsAt, String? status = 'active'}) => Group(
      id: 'business-1',
      name: 'Alondra Studio',
      ownerId: 'owner-1',
      userRoles: const {'owner-1': 'owner'},
      userIds: const ['owner-1'],
      createdTime: DateTime(2026),
      description: '',
      planName: 'Hexora Business',
      subscriptionStatus: status,
      freePeriodEndsAt: freePeriodEndsAt,
      features: _features,
    );

Future<void> _pump(
  WidgetTester tester,
  Group group, {
  Size size = const Size(1440, 900),
  Locale locale = const Locale('es'),
  int initialTab = 0,
  int navigationRevision = 0,
}) async {
  tester.view.devicePixelRatio = 1;
  tester.view.physicalSize = size;
  addTearDown(tester.view.resetDevicePixelRatio);
  addTearDown(tester.view.resetPhysicalSize);
  await tester.pumpWidget(MaterialApp(
    locale: locale,
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
        body: PremiumPlansScreen(
            group: group,
            embedded: true,
            initialTab: initialTab,
            navigationRevision: navigationRevision)),
  ));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('features shortcut selects Premium on an existing screen',
      (tester) async {
    final group = _group();
    await _pump(tester, group);
    expect(
        tester.widget<IndexedStack>(find.byType(IndexedStack).first).index, 0);
    await _pump(tester, group, initialTab: 1, navigationRevision: 1);
    expect(
        tester.widget<IndexedStack>(find.byType(IndexedStack).first).index, 1);
    await tester.tap(find.byKey(const ValueKey('premium-plans-tab-plan')));
    await tester.pumpAndSettle();
    await _pump(tester, group, initialTab: 1, navigationRevision: 2);
    expect(
        tester.widget<IndexedStack>(find.byType(IndexedStack).first).index, 1);
  });
  testWidgets('Mi plan shows the backend date, remaining time and inclusions',
      (tester) async {
    final end = DateTime.now().add(const Duration(days: 40));
    await _pump(tester, _group(freePeriodEndsAt: end));

    expect(find.text('Hexora Business'), findsOneWidget);
    expect(find.text('Periodo gratuito hasta'), findsOneWidget);
    expect(find.text('Tiempo restante'), findsOneWidget);
    expect(find.textContaining('días'), findsOneWidget);
    expect(find.byKey(const ValueKey('premium-plan-date-unavailable')),
        findsNothing);
    expect(find.text('Incluido en tu plan'), findsOneWidget);
    for (final label in const [
      'Empresa y clientes',
      'Facturas y presupuestos',
      'Gastos y proveedores',
      'Calendario y equipo',
      'Tiempo y nóminas',
      'Chat de equipo',
      'Mapas y rutas guardadas',
    ]) {
      expect(find.text(label), findsOneWidget);
    }

    // Overview and discovery share a row on desktop.
    final overview = tester.getRect(find.byKey(
      const ValueKey('premium-plan-overview'),
    ));
    final discovery = tester.getRect(find.byKey(
      const ValueKey('premium-discovery-card'),
    ));
    expect(discovery.left, greaterThan(overview.right));
    expect(tester.takeException(), isNull);
  });

  testWidgets('a missing date is a subtle note, never an invented date',
      (tester) async {
    await _pump(tester, _group());

    expect(find.byKey(const ValueKey('premium-plan-date-unavailable')),
        findsOneWidget);
    expect(find.text('Periodo gratuito hasta'), findsNothing);
    expect(find.text('Tiempo restante'), findsNothing);
    expect(find.text('Activo'), findsWidgets);
  });

  testWidgets('an ended free period is reported as finished', (tester) async {
    await _pump(
      tester,
      _group(
          freePeriodEndsAt: DateTime.now().subtract(const Duration(days: 3))),
    );
    expect(find.text('Periodo gratuito finalizado'), findsOneWidget);
    expect(find.text('Finalizado'), findsWidgets);
    expect(find.text('Tiempo restante'), findsNothing);
  });

  testWidgets('Explorar Premium switches tabs without opening a request',
      (tester) async {
    await _pump(tester, _group());

    await tester.tap(find.byKey(const ValueKey('premium-explore-button')));
    await tester.pumpAndSettle();

    expect(find.text('Correo empresarial'), findsOneWidget);
    expect(find.byKey(const ValueKey('premium-request-dialog')), findsNothing);
    expect(find.byKey(const ValueKey('premium-optional-note')), findsOneWidget);
    // Email is enabled; the other three Premium add-ons can be requested.
    expect(find.text('Gestionar'), findsOneWidget);
    expect(find.text('Solicitar acceso'), findsNWidgets(3));
    expect(find.byIcon(Icons.lock_outline_rounded), findsNWidgets(3));
    expect(find.text('No activado'), findsNothing);
    expect(tester.takeException(), isNull);
  });

  for (final (width, columns) in const [(1440.0, 3), (800.0, 2), (390.0, 1)]) {
    testWidgets('Premium grid uses $columns column(s) at ${width.toInt()}px',
        (tester) async {
      await _pump(tester, _group(), size: Size(width, 1600));
      await tester.tap(find.byKey(const ValueKey('premium-plans-tab-premium')));
      await tester.pumpAndSettle();

      final first = find.byKey(const ValueKey('premium-feature-card-email'));
      final second = find.byKey(const ValueKey('premium-feature-card-banking'));
      final third = find.byKey(const ValueKey('premium-feature-card-aiChat'));
      final a = tester.getRect(first);
      final b = tester.getRect(second);
      final c = tester.getRect(third);
      final sameRow = [a, b, c].where((r) => r.top == a.top).length;
      expect(sameRow, columns);
      if (columns > 1) expect(a.height, b.height);
      expect(tester.takeException(), isNull);
    });
  }

  test('local business edits keep server-managed plan and Premium data', () {
    final previous = _group(freePeriodEndsAt: DateTime.utc(2027, 1, 31));
    final edited = Group(
      id: previous.id,
      name: 'Alondra Studio Renamed',
      ownerId: previous.ownerId,
      userRoles: previous.userRoles,
      userIds: previous.userIds,
      createdTime: previous.createdTime,
      description: 'Updated',
    );

    final merged = preserveServerManagedGroupFields(edited, previous);

    expect(merged.name, 'Alondra Studio Renamed');
    expect(merged.description, 'Updated');
    expect(merged.planName, 'Hexora Business');
    expect(merged.subscriptionStatus, 'active');
    expect(merged.freePeriodEndsAt, DateTime.utc(2027, 1, 31));
    expect(merged.features?.premiumEmail, isTrue);
  });
}
