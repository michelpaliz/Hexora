import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/models/user/user.dart';
import 'package:hexora/presentation/routes/app_routes.dart';
import 'package:hexora/presentation/screens/home/home_page/widgets/business_selector_section.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:hexora/services/user/domain/user_domain.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:hexora/theme/typography/typography_extension.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Groups extends ChangeNotifier implements GroupDomain {
  _Groups(this.groups);
  final List<Group> groups;
  @override
  Group? currentGroup;
  @override
  bool get groupsLoading => false;
  @override
  Object? get groupsLoadError => null;
  @override
  Stream<List<Group>> watchGroupsForUser(String id) => Stream.value(groups);
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

class _Users extends ChangeNotifier implements UserDomain {
  _Users(User user) : currentUserNotifier = ValueNotifier(user);
  @override
  final ValueNotifier<User?> currentUserNotifier;
  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
  @override
  void dispose() {
    currentUserNotifier.dispose();
    super.dispose();
  }
}

Group _group(String id, String name, {String owner = 'u'}) => Group(
      id: id,
      name: name,
      ownerId: owner,
      userRoles: const {},
      userIds: const ['u', 'v', 'w'],
      createdTime: DateTime(2026),
      description:
          'Limpieza de oficinas, mantenimiento y servicios para comunidades',
    );

void main() {
  final user = User(
      id: 'u',
      name: 'Michael',
      email: 'test@example.com',
      userName: 'michael',
      groupIds: const [],
      emailVerified: true);

  Future<List<String>> pump(WidgetTester tester, double width) async {
    SharedPreferences.setMockInitialValues({});
    tester.view.physicalSize = Size(width, 1400);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    final opened = <String>[];
    await tester.pumpWidget(MultiProvider(
      providers: [
        ChangeNotifierProvider<UserDomain>(create: (_) => _Users(user)),
        ChangeNotifierProvider<GroupDomain>(
            create: (_) => _Groups([
                  _group('a', 'Servicios Integrales del Mediterráneo SL'),
                  _group('b', 'Hexora Demo', owner: 'x'),
                  _group('c', 'Reformas Norte'),
                ])),
        ChangeNotifierProvider(
            create: (_) => UserPreferencesProvider(
                remoteLoader: () async => <String, dynamic>{},
                remoteUpdater: (_) async {})),
      ],
      child: MaterialApp(
        theme: ThemeData(extensions: [AppTypography.light()]),
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        onGenerateRoute: (settings) {
          if (settings.name == AppRoutes.groupDashboard) {
            opened.add((settings.arguments as Group).id);
          }
          return MaterialPageRoute(builder: (_) => const SizedBox());
        },
        home: const Scaffold(
          body: SingleChildScrollView(
            child: BusinessSelectorSection(showHelp: false),
          ),
        ),
      ),
    ));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    return opened;
  }

  for (final width in <double>[320, 360, 375, 390, 430]) {
    testWidgets('phone layout is dense and usable at $width px',
        (tester) async {
      final opened = await pump(tester, width);
      expect(tester.takeException(), isNull);

      // Search and the compact create button share one row.
      final search =
          tester.getRect(find.byKey(const ValueKey('business-selector-search')));
      final create =
          tester.getRect(find.byKey(const ValueKey('business-selector-create')));
      expect((search.center.dy - create.center.dy).abs(), lessThan(2));
      expect(create.width, lessThanOrEqualTo(48));
      expect(find.text('Crear negocio'), findsNothing);
      expect(find.bySemanticsLabel('Crear negocio'), findsOneWidget);

      // Filters stay on one line.
      final chips = [
        find.textContaining('Todos'),
        find.textContaining('Activos'),
        find.textContaining('Favoritos'),
      ].map((f) => tester.getCenter(f).dy).toList();
      expect(chips.every((dy) => (dy - chips.first).abs() < 1), isTrue);

      // Cards: image left, text right, roughly 145-160 px tall.
      for (final id in ['a', 'b', 'c']) {
        final card =
            tester.getRect(find.byKey(ValueKey('business-card-compact-$id')));
        expect(card.height, inInclusiveRange(130, 165), reason: 'card $id');
      }
      final image = tester.getRect(find
          .descendant(
              of: find.byKey(const ValueKey('business-card-compact-a')),
              matching: find.byType(ClipRRect))
          .first);
      expect(image.width, inInclusiveRange(56, 64));
      final name = tester.getRect(
          find.text('Servicios Integrales del Mediterráneo SL'));
      expect(name.left, greaterThan(image.right));
      expect(find.text('Principal'), findsNWidgets(2));

      // Favourite toggles without opening the business.
      await tester.tap(find.byKey(const ValueKey('business-favorite-b')));
      await tester.pump();
      expect(find.text('Favoritos (1)'), findsOneWidget);
      expect(opened, isEmpty);

      // The rest of the card opens the business.
      await tester.tap(find.text('Reformas Norte'));
      await tester.pumpAndSettle();
      expect(opened, ['c']);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets('desktop keeps the full create button and vertical cards',
      (tester) async {
    await pump(tester, 1280);
    expect(tester.takeException(), isNull);
    expect(find.text('Crear negocio'), findsOneWidget);
    expect(find.byKey(const ValueKey('business-selector-create')), findsNothing);
    expect(find.byKey(const ValueKey('business-card-compact-a')), findsNothing);
  });
}
