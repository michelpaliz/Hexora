import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/presentation/shared/widgets/insights_chat/insights_chat_restricted_workspace.dart';
import 'package:hexora/presentation/shared/widgets/insights_chat/widgets/insights_assistant_sidebar.dart';

void main() {
  Future<void> pumpWorkspace(WidgetTester tester, double width) async {
    tester.view.physicalSize = Size(width, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(
      MaterialApp(
        locale: const Locale('es'),
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: WorkspaceTabChromeScope(
            active: true,
            tabBarBuilder: (_) => const SizedBox(
              key: ValueKey('test-workspace-chrome-tabs'),
              height: 42,
            ),
            child: const InsightsChatRestrictedWorkspace(
              requestContent: Center(
                child: Text('Solicitar acceso'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('keeps the assistant menu beside the premium request on desktop',
      (tester) async {
    await pumpWorkspace(tester, 1360);

    expect(find.byType(InsightsAssistantSidebar), findsOneWidget);
    expect(
      find.byKey(const ValueKey('assistant-new-conversation')),
      findsOneWidget,
    );
    expect(find.text('Solicitar acceso'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('test-workspace-chrome-tabs')),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('leaves compact layouts to the primary workspace navigation',
      (tester) async {
    await pumpWorkspace(tester, 900);

    expect(find.byType(InsightsAssistantSidebar), findsNothing);
    expect(find.text('Solicitar acceso'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('test-workspace-chrome-tabs')),
      findsOneWidget,
    );
    expect(tester.takeException(), isNull);
  });
}
