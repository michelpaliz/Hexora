import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/models/user/user_preferences.dart';
import 'package:hexora/presentation/shared/widgets/collapsible_sidebar.dart';
import 'package:hexora/presentation/shared/widgets/navigation_group.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_item.dart';
import 'package:hexora/state/user_preferences_provider.dart';
import 'package:provider/provider.dart';

void main() {
  testWidgets(
      'icons-only mode shows every destination and the global expand control',
      (tester) async {
    tester.view.devicePixelRatio = 1;
    tester.view.physicalSize = const Size(900, 700);
    addTearDown(tester.view.resetDevicePixelRatio);
    addTearDown(tester.view.resetPhysicalSize);
    final preferences = UserPreferencesProvider(
      remoteLoader: () async => <String, dynamic>{},
      remoteUpdater: (_) async {},
    );
    addTearDown(preferences.dispose);
    await preferences.setNavigationDisplayMode(
      NavigationDisplayMode.iconsOnly,
    );

    await tester.pumpWidget(
      ChangeNotifierProvider.value(
        value: preferences,
        child: MaterialApp(
          home: Scaffold(
            body: Row(
              children: [
                CollapsibleSidebar(
                  title: 'Modules',
                  headerIcon: Icons.apps,
                  collapsed: false,
                  onToggleCollapsed: () {},
                  items: const [
                    CollapsibleSidebarItem(
                      icon: Icons.home_outlined,
                      label: 'Home',
                    ),
                  ],
                  groups: const [
                    CollapsibleSidebarGroup(
                      label: 'Operations',
                      items: [
                        CollapsibleSidebarItem(
                          icon: Icons.receipt_long_outlined,
                          label: 'Invoices',
                          selected: true,
                        ),
                        CollapsibleSidebarItem(
                          icon: Icons.payments_outlined,
                          label: 'Expenses',
                        ),
                      ],
                    ),
                  ],
                ),
                const Expanded(
                    child: SizedBox(key: ValueKey('workspace-body'))),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.byType(SidebarItem), findsNWidgets(3));
    expect(find.byTooltip('Home'), findsOneWidget);
    expect(find.byTooltip('Invoices'), findsOneWidget);
    expect(find.byTooltip('Expenses'), findsOneWidget);
    expect(find.text('Operations'), findsNothing);
    // One separator divides navigation groups; the other separates the fixed
    // compact-menu action from the navigation list.
    expect(find.byType(Divider), findsNWidgets(2));
    expect(tester.getSize(find.byType(CollapsibleSidebar)).width, 52);
    expect(tester.getSize(find.byKey(const ValueKey('workspace-body'))).width,
        900 - 52);

    await tester.tap(
      find.byKey(const ValueKey('collapsible-sidebar-toggle')),
    );
    await tester.pumpAndSettle();

    expect(
      preferences.navigationDisplayMode,
      NavigationDisplayMode.iconsAndText,
    );
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Operations'), findsOneWidget);
    expect(tester.getSize(find.byType(CollapsibleSidebar)).width, 220);
    expect(tester.getSize(find.byKey(const ValueKey('workspace-body'))).width,
        900 - 220);
  });

  testWidgets('compact groups ignore section collapse without changing it',
      (tester) async {
    var compact = true;
    var savedExpanded = false;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: StatefulBuilder(
            builder: (context, setState) => Column(
              children: [
                TextButton(
                  onPressed: () => setState(() => compact = !compact),
                  child: const Text('Switch mode'),
                ),
                SizedBox(
                  width: compact ? 72 : 260,
                  height: 300,
                  child: compact
                      ? CompactNavigationDestinationList(
                          sections: [
                            CompactNavigationSection(
                              destinations: [
                                CollapsedNavigationDestination(
                                  label: 'Invoices',
                                  icon: Icons.description_outlined,
                                  onTap: () {},
                                ),
                              ],
                            ),
                          ],
                        )
                      : NavigationGroup(
                          title: 'Billing',
                          icon: Icons.folder_outlined,
                          expanded: savedExpanded,
                          onToggle: () => setState(
                            () => savedExpanded = !savedExpanded,
                          ),
                          child: const Text('Invoices'),
                        ),
                ),
              ],
            ),
          ),
        ),
      ),
    );

    expect(find.byTooltip('Invoices'), findsOneWidget);
    expect(savedExpanded, isFalse);

    await tester.tap(find.text('Switch mode'));
    await tester.pumpAndSettle();
    expect(find.text('Invoices'), findsNothing);
    expect(savedExpanded, isFalse);

    await tester.tap(find.text('BILLING'));
    await tester.pumpAndSettle();
    expect(find.text('Invoices'), findsOneWidget);
    expect(savedExpanded, isTrue);

    await tester.tap(find.text('Switch mode'));
    await tester.pumpAndSettle();
    expect(find.byTooltip('Invoices'), findsOneWidget);
    expect(savedExpanded, isTrue);

    await tester.tap(find.text('Switch mode'));
    await tester.pumpAndSettle();
    expect(find.text('Invoices'), findsOneWidget);
    expect(savedExpanded, isTrue);
  });
}
