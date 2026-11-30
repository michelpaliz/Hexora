import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/documents/presupuesto_document_actions_view.dart';
import 'package:hexora/presentation/screens/workspace/sections/presupuestos/presupuestos_module_screen.dart';
import 'package:hexora/services/auth/token/i_token_store.dart';
import 'package:hexora/services/auth/token/token_service.dart';
import 'package:hexora/services/auth/token/token_store.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:provider/provider.dart';

class _Tokens implements TokenStore {
  @override
  Future<String?> readAccess() async => 'test';

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  testWidgets(
    'Proposals renders while customer metadata is still loading',
    (tester) async {
      tester.view.physicalSize = const Size(700, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      TokenService.configureStore(_Tokens());
      addTearDown(() => TokenService.configureStore(SecureTokenStore()));

      final clientsGate = Completer<void>();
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
                body: PresupuestosModuleScreen(
                  embedded: true,
                  group: Group(
                    id: 'group',
                    name: 'Team',
                    ownerId: 'owner',
                    userRoles: const {},
                    userIds: const [],
                    createdTime: DateTime(2026),
                    description: '',
                  ),
                ),
              ),
            ),
          ),
        );

        await tester.pump();
        await tester.pump(const Duration(milliseconds: 20));

        expect(clientsGate.isCompleted, isFalse);
        expect(find.byType(PresupuestoDocumentActionsView), findsOneWidget);

        clientsGate.complete();
        await tester.pumpAndSettle();
        expect(tester.takeException(), isNull);
      },
          () => MockClient((request) async {
                if (request.url.path.endsWith('/clients')) {
                  await clientsGate.future;
                }
                return http.Response('[]', 200,
                    headers: {'content-type': 'application/json'});
              }));
    },
  );
}
