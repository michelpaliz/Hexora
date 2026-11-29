import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/app/premium/premium_required_handler.dart';
import 'package:hexora/models/groups/group.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_manager.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_scope.dart';
import 'package:hexora/services/groups/domain/group_domain.dart';
import 'package:provider/provider.dart';

Group _group(String id) => Group(
      id: id,
      name: 'Business $id',
      ownerId: 'owner',
      userRoles: const {'owner': 'owner'},
      userIds: const ['owner'],
      createdTime: DateTime(2026),
      description: '',
    );

class _GroupDomain extends ChangeNotifier implements GroupDomain {
  _GroupDomain(this.selected);

  Group? selected;

  @override
  Group? get currentGroup => selected;

  @override
  dynamic noSuchMethod(Invocation invocation) => super.noSuchMethod(invocation);
}

void main() {
  tearDown(() => PremiumRequiredHandler.invalidatePending('test-teardown'));

  testWidgets('Home does not show a banking prompt without a user action',
      (tester) async {
    final domain = _GroupDomain(_group('business-a'));
    await tester.pumpWidget(ChangeNotifierProvider<GroupDomain>.value(
      value: domain,
      child: const MaterialApp(home: Scaffold(body: Text('Home'))),
    ));
    await tester.pump();

    expect(find.byKey(const ValueKey('premium-request-dialog')), findsNothing);
  });

  testWidgets('an explicit restricted banking action opens one prompt',
      (tester) async {
    final domain = _GroupDomain(_group('business-a'));
    late BuildContext actionContext;
    await tester.pumpWidget(ChangeNotifierProvider<GroupDomain>.value(
      value: domain,
      child: MaterialApp(
        home: Builder(builder: (context) {
          actionContext = context;
          return const Scaffold(body: Text('Invoices'));
        }),
      ),
    ));

    PremiumRequiredHandler.handleUserAction(
      actionContext,
      'banking',
      'business-a',
      event: 'test-banking-click',
    );
    PremiumRequiredHandler.handleUserAction(
      actionContext,
      'banking',
      'business-a',
      event: 'test-banking-click-duplicate',
    );
    await tester.pumpAndSettle();

    expect(
        find.byKey(const ValueKey('premium-request-dialog')), findsOneWidget);
    await tester.tap(find.text('Cancel').first);
    await tester.pumpAndSettle();
  });

  testWidgets('a business switch invalidates a deferred banking prompt',
      (tester) async {
    final domain = _GroupDomain(_group('business-a'));
    late BuildContext actionContext;
    await tester.pumpWidget(ChangeNotifierProvider<GroupDomain>.value(
      value: domain,
      child: MaterialApp(
        home: Builder(builder: (context) {
          actionContext = context;
          return const Scaffold(body: Text('Invoices'));
        }),
      ),
    ));

    PremiumRequiredHandler.handleUserAction(
      actionContext,
      'banking',
      'business-a',
      event: 'test-stale-business-click',
    );
    domain.selected = _group('business-b');
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('premium-request-dialog')), findsNothing);
  });

  testWidgets('switching workspace tabs invalidates a deferred banking prompt',
      (tester) async {
    final domain = _GroupDomain(_group('business-a'));
    final manager = WorkspaceTabManager(businessId: 'business-a');
    addTearDown(manager.dispose);
    const bankingSource = WorkspaceTab(
      identity: WorkspaceTabIdentity('invoices'),
      section: 'invoices',
      title: 'Invoices',
      icon: Icons.receipt_long,
    );
    const home = WorkspaceTab(
      identity: WorkspaceTabIdentity('home'),
      section: 'home',
      title: 'Home',
      icon: Icons.home,
    );
    manager.openOrActivateTab(bankingSource);
    late BuildContext actionContext;
    await tester.pumpWidget(ChangeNotifierProvider<GroupDomain>.value(
      value: domain,
      child: MaterialApp(
        home: WorkspaceTabScope(
          manager: manager,
          tab: bankingSource,
          child: Builder(builder: (context) {
            actionContext = context;
            return const Scaffold(body: Text('Invoices'));
          }),
        ),
      ),
    ));

    PremiumRequiredHandler.handleUserAction(
      actionContext,
      'banking',
      'business-a',
      event: 'test-rapid-navigation-click',
    );
    manager.openOrActivateTab(home);
    await tester.pumpAndSettle();

    expect(find.byKey(const ValueKey('premium-request-dialog')), findsNothing);
  });
}
