import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/groups/group_features.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/enable_banking_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/enable_banking/enable_banking_left_nav.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_feature_request_screen.dart';
import 'package:hexora/presentation/screens/workspace/premium/premium_plans_screen.dart';

Group _group() => Group(
      id: 'group-1',
      name: 'ClearFrame English Studio',
      ownerId: 'owner-1',
      userRoles: const {'owner-1': 'owner'},
      userIds: const ['owner-1'],
      createdTime: DateTime(2026),
      description: 'Demo business',
    );

Group _planGroup() => Group(
      id: 'group-plan',
      name: 'Alondra Studio',
      ownerId: 'owner-1',
      userRoles: const {'owner-1': 'owner'},
      userIds: const ['owner-1'],
      createdTime: DateTime(2026),
      description: 'Plan test',
      planName: 'Hexora Business',
      subscriptionStatus: 'active',
      freePeriodEndsAt: DateTime(2027, 11, 29),
      features: const GroupFeatures(
        timeTracking: TimeTrackingSettings(
          enabled: false,
          roundingPreset: TimeRoundingPreset.nearest5Tie05Down,
          currency: 'EUR',
        ),
        premiumEmail: true,
      ),
    );

void main() {
  testWidgets('Plans is an embedded business-scoped responsive workspace',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1440, 900);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(MaterialApp(
      locale: const Locale('en'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: PremiumPlansScreen(group: _planGroup()),
      ),
    ));
    await tester.pumpAndSettle();

    expect(find.byType(AppBar), findsNothing);
    expect(find.text('Plans and Premium'), findsOneWidget);
    expect(find.text('Alondra Studio'), findsOneWidget);
    expect(find.textContaining('November 29, 2027'), findsOneWidget);
    expect(find.text('Team chat'), findsOneWidget);

    await tester.tap(find.text('Premium features'));
    await tester.pumpAndSettle();

    expect(find.text('Business email'), findsOneWidget);
    expect(find.text('Banking and automation'), findsOneWidget);
    expect(find.text('AI assistant'), findsOneWidget);
    expect(find.text('Team chat'), findsNothing);
    expect(find.text('Route optimization'), findsOneWidget);
    expect(find.text('Enabled'), findsOneWidget);
    expect(find.text('Request access'), findsNWidgets(3));
    expect(tester.takeException(), isNull);
  });

  testWidgets('restricted banking retains its sidebar and request draft',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1440, 900);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(ChangeNotifierProvider(
      create: (_) => UserPreferencesProvider(),
      child: MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: EnableBankingScreen(group: _group(), embedded: true),
        ),
      ),
    ));
    await tester.pumpAndSettle();
    final sidebar = find.byType(EnableBankingLeftNav);
    final request = find.byKey(const ValueKey('premium-request-dialog'));
    expect(sidebar, findsOneWidget);
    expect(request, findsOneWidget);
    expect(tester.getTopLeft(request).dx,
        greaterThanOrEqualTo(tester.getTopRight(sidebar).dx));
    await tester.enterText(find.byType(TextField), 'Please enable banking');
    tester
        .widget<EnableBankingLeftNav>(sidebar)
        .onSelect(EnableBankingMenu.imports);
    await tester.pumpAndSettle();
    expect(find.text('Please enable banking'), findsOneWidget);
    expect(tester.widget<EnableBankingLeftNav>(sidebar).selected,
        EnableBankingMenu.imports);
    expect(tester.takeException(), isNull);
  });

  testWidgets('premium request uses a compact dialog instead of an app page',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(1440, 900);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);

    await tester.pumpWidget(MaterialApp(
      home: PremiumFeatureRequestScreen(
        feature: PremiumFeatureRequest.banking,
        group: _group(),
      ),
    ));

    expect(find.byType(AppBar), findsNothing);
    expect(find.byType(Dialog), findsOneWidget);
    expect(find.text('Banking and transactions'), findsOneWidget);
    expect(find.text('Request access'), findsOneWidget);

    final size = tester.getSize(
      find.byKey(const ValueKey('premium-request-dialog')),
    );
    expect(size.width, lessThanOrEqualTo(480));
    expect(size.height, lessThan(450));
  });
}
