import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices_screen.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/group_invoices_side_menu.dart';
import 'package:hexora/presentation/screens/workspace/sections/receipts/views/group_receipts_view.dart';
import 'package:hexora/services/auth/token/i_token_store.dart';
import 'package:hexora/services/auth/token/token_service.dart';
import 'package:hexora/services/auth/token/token_store.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _Tokens implements TokenStore {
  @override
  Future<String?> readAccess() async => 'test';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  for (final initialMenu in ['invoices_issued', 'billing_profile']) {
    testWidgets(
      '$initialMenu keeps navigation visible while supporting requests finish',
      (tester) async {
        tester.view.physicalSize = const Size(1800, 1000);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        SharedPreferences.setMockInitialValues({});
        TokenService.configureStore(_Tokens());
        addTearDown(() => TokenService.configureStore(SecureTokenStore()));

        final supportingDataGate = Completer<void>();
        await http.runWithClient(() async {
          await tester.pumpWidget(
            ChangeNotifierProvider(
              create: (_) => UserPreferencesProvider(),
              child: MaterialApp(
                theme: AppTheme.fromBrightness(Brightness.light),
                locale: const Locale('es'),
                localizationsDelegates: AppLocalizations.localizationsDelegates,
                supportedLocales: AppLocalizations.supportedLocales,
                home: Scaffold(
                  body: GroupInvoicesScreen(
                    group: Group(
                      id: 'group',
                      name: 'Team',
                      ownerId: 'owner',
                      userRoles: const {},
                      userIds: const [],
                      createdTime: DateTime(2026),
                      description: '',
                    ),
                    initialMenu: initialMenu,
                    embedded: true,
                  ),
                ),
              ),
            ),
          );

          // The two invoice collections resolve immediately. Customer, receipt
          // and billing requests deliberately remain pending.
          await tester.pump();
          await tester.pump();
          await tester.pump(const Duration(milliseconds: 20));

          expect(supportingDataGate.isCompleted, isFalse);
          expect(find.byType(GroupInvoicesSideMenu), findsOneWidget);

          supportingDataGate.complete();
          await tester.pumpAndSettle();
          expect(tester.takeException(), isNull);
        }, () {
          return MockClient((request) async {
            final path = request.url.path;
            final isIssuedInvoiceCollection =
                path.contains('/invoices/group/') &&
                    request.url.queryParameters['status'] == 'issued';
            if (isIssuedInvoiceCollection) {
              return http.Response('[]', 200,
                  headers: {'content-type': 'application/json'});
            }
            if (path.endsWith('/invoices/summary')) {
              return http.Response('{}', 200,
                  headers: {'content-type': 'application/json'});
            }
            if (path.contains('zip-download')) {
              return http.Response('[]', 200,
                  headers: {'content-type': 'application/json'});
            }

            await supportingDataGate.future;
            if (path.contains('billing-profiles')) {
              return http.Response('{}', 404,
                  headers: {'content-type': 'application/json'});
            }
            return http.Response('[]', 200,
                headers: {'content-type': 'application/json'});
          });
        });
      },
    );
  }

  testWidgets(
    'Receipts reveals its primary list before supporting requests finish',
    (tester) async {
      tester.view.physicalSize = const Size(1800, 1000);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      SharedPreferences.setMockInitialValues({});
      TokenService.configureStore(_Tokens());
      addTearDown(() => TokenService.configureStore(SecureTokenStore()));

      final supportingDataGate = Completer<void>();
      await http.runWithClient(() async {
        await tester.pumpWidget(
          ChangeNotifierProvider(
            create: (_) => UserPreferencesProvider(),
            child: MaterialApp(
              theme: AppTheme.fromBrightness(Brightness.light),
              locale: const Locale('es'),
              localizationsDelegates: AppLocalizations.localizationsDelegates,
              supportedLocales: AppLocalizations.supportedLocales,
              home: Scaffold(
                body: GroupInvoicesScreen(
                  group: Group(
                    id: 'group',
                    name: 'Team',
                    ownerId: 'owner',
                    userRoles: const {},
                    userIds: const [],
                    createdTime: DateTime(2026),
                    description: '',
                  ),
                  initialMenu: 'receipts',
                  embedded: true,
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump();
        await tester.pump(const Duration(milliseconds: 20));

        expect(supportingDataGate.isCompleted, isFalse);
        expect(find.byType(GroupReceiptsView), findsOneWidget);

        supportingDataGate.complete();
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      }, () {
        return MockClient((request) async {
          final path = request.url.path;
          final isIssuedReceiptCollection = path.endsWith('/receipts') &&
              request.url.queryParameters['status'] == 'issued';
          if (isIssuedReceiptCollection) {
            return http.Response('[]', 200,
                headers: {'content-type': 'application/json'});
          }
          if (path.contains('zip-download')) {
            return http.Response('[]', 200,
                headers: {'content-type': 'application/json'});
          }

          await supportingDataGate.future;
          if (path.contains('billing-profiles')) {
            return http.Response('{}', 404,
                headers: {'content-type': 'application/json'});
          }
          if (path.endsWith('/draft/unnumbered')) {
            return http.Response('{"exists":false}', 200,
                headers: {'content-type': 'application/json'});
          }
          return http.Response('[]', 200,
              headers: {'content-type': 'application/json'});
        });
      });
    },
  );
}
