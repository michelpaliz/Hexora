import 'dart:convert';

import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_content.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_bar.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/tabs/workspace_tab_manager.dart';
import 'package:hexora/navigation/shell/hexora_nav_components.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:hexora/theme/theme_provider.dart';
import 'package:shared_preferences/shared_preferences.dart';

WorkspaceTab _tab(String id) => WorkspaceTab(
      identity: WorkspaceTabIdentity(id),
      section: id,
      title: id.toUpperCase(),
      icon: Icons.tab_outlined,
    );

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  setUp(() => SharedPreferences.setMockInitialValues({}));

  test('menu navigation resumes existing arguments and dirty state', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    final editor = _tab('invoices').copyWith(
      title: 'Editing invoice',
      arguments: {'initialMenu': 'invoice_editor', 'navigationRevision': '3'},
    );
    manager.openOrActivateTab(editor);
    manager.setDirty(editor.identity, dirty: true);
    manager.resumeOrOpenTab(_tab('bank'));
    manager.resumeOrOpenTab(_tab('invoices'));
    expect(manager.activeTab!.arguments, editor.arguments);
    expect(manager.activeTab!.title, editor.title);
    expect(manager.isDirty(editor.identity), isTrue);
    expect(manager.tabs.length, 2);
  });

  testWidgets('a replacement workspace cannot reuse another workspace forms',
      (tester) async {
    final first = WorkspaceTabManager(businessId: 'first');
    final second = WorkspaceTabManager(businessId: 'second');
    addTearDown(first.dispose);
    addTearDown(second.dispose);
    first.openOrActivateTab(_tab('invoices'));
    second.openOrActivateTab(_tab('invoices'));
    Widget app(WorkspaceTabManager manager) => MaterialApp(
          home: Scaffold(
              body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => Column(children: [
              Text(manager.businessId),
              const TextField(key: ValueKey('workspace-field')),
            ]),
          )),
        );
    await tester.pumpWidget(app(first));
    await tester.enterText(find.byType(TextField), 'First business draft');
    await tester.pumpWidget(app(second));
    expect(find.text('second'), findsOneWidget);
    expect(find.text('first'), findsNothing);
    expect(
        tester.widget<EditableText>(find.byType(EditableText)).controller.text,
        isEmpty);
  });

  test('openOrActivateTab prevents duplicate logical tabs', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');

    manager.openOrActivateTab(_tab('bank'));
    manager.openOrActivateTab(_tab('expenses'));
    manager.openOrActivateTab(_tab('bank'));

    expect(manager.tabs.map((tab) => tab.identity.value), ['bank', 'expenses']);
    expect(manager.activeIdentity, const WorkspaceTabIdentity('bank'));
  });

  test('reopening a logical tab refreshes its navigation arguments', () {
    final manager = WorkspaceTabManager(businessId: 'business');
    const identity = WorkspaceTabIdentity('invoice:42');
    manager.openOrActivateTab(
      const WorkspaceTab(
        identity: identity,
        section: 'invoices',
        title: 'Invoice',
        icon: Icons.receipt_long_outlined,
        arguments: <String, String>{'initialMenu': 'invoices_drafts'},
      ),
    );

    manager.openOrActivateTab(
      const WorkspaceTab(
        identity: identity,
        section: 'invoices',
        title: 'Invoice',
        icon: Icons.receipt_long_outlined,
        arguments: <String, String>{
          'initialMenu': 'invoice_editor',
          'navigationRevision': '2',
        },
      ),
    );

    expect(manager.tabs, hasLength(1));
    expect(manager.activeTab?.arguments['initialMenu'], 'invoice_editor');
    expect(manager.activeTab?.arguments['navigationRevision'], '2');
  });

  test('closing the active tab restores the most recently used tab', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('bank'));
    manager.openOrActivateTab(_tab('expenses'));
    manager.openOrActivateTab(_tab('calendar'));
    manager.activateTab(const WorkspaceTabIdentity('bank'));

    manager.closeTab(const WorkspaceTabIdentity('bank'));

    expect(manager.activeIdentity, const WorkspaceTabIdentity('calendar'));
  });

  test('recently used tabs follow activation rather than strip order', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    manager.openOrActivateTab(_tab('home'));
    manager.openOrActivateTab(_tab('invoices'));
    manager.openOrActivateTab(_tab('calendar'));
    manager.activateTab(const WorkspaceTabIdentity('home'));
    manager.activateTab(const WorkspaceTabIdentity('invoices'));

    expect(
      manager.recentlyUsedTabs.map((tab) => tab.identity.value),
      ['invoices', 'home', 'calendar'],
    );
    expect(
      manager.lastActivatedAt(const WorkspaceTabIdentity('invoices')),
      isNotNull,
    );
    expect(
      manager.tabs.map((tab) => tab.identity.value),
      ['home', 'invoices', 'calendar'],
      reason: 'recency must not reorder the Chrome tab strip',
    );
  });

  test('recently closed tabs are limited, deduplicated and restorable', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    for (var index = 0;
        index < WorkspaceTabManager.recentlyClosedLimit + 2;
        index++) {
      final tab = _tab('tab-$index');
      manager.openOrActivateTab(tab);
      manager.closeTab(tab.identity);
    }

    expect(
      manager.recentlyClosedTabs,
      hasLength(WorkspaceTabManager.recentlyClosedLimit),
    );
    expect(manager.recentlyClosedTabs.first.identity.value, 'tab-11');
    expect(manager.recentlyClosedTabs.last.identity.value, 'tab-2');

    final restored = manager.reopenRecentlyClosed(
      const WorkspaceTabIdentity('tab-11'),
    );
    expect(restored?.identity.value, 'tab-11');
    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-11'));
    expect(
      manager.tabs.where((tab) => tab.identity.value == 'tab-11'),
      hasLength(1),
    );
    expect(
      manager.recentlyClosedTabs
          .where((entry) => entry.identity.value == 'tab-11'),
      isEmpty,
    );
  });

  test('restoring a closed tab revalidates the current resolver', () async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    await manager.configureSession('user-1');
    var allowed = true;
    await manager.restore(
      resolver: (snapshot) => allowed ? _tab(snapshot.identity) : null,
    );
    final tab = _tab('bank');
    manager.openOrActivateTab(tab);
    manager.closeTab(tab.identity);
    allowed = false;

    expect(manager.reopenRecentlyClosed(tab.identity), isNull);
    expect(manager.tabs, isEmpty);
    expect(manager.recentlyClosedTabs, isEmpty);
  });

  test('recent tab metadata persists per user and business', () async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    await manager.configureSession('user-1');
    manager.openOrActivateTab(_tab('home'));
    manager.openOrActivateTab(_tab('bank'));
    manager.closeTab(const WorkspaceTabIdentity('bank'));
    await Future<void>.delayed(const Duration(milliseconds: 220));

    final restored = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(restored.dispose);
    await restored.configureSession('user-1');
    expect(
      await restored.restore(
        resolver: (snapshot) => _tab(snapshot.identity),
      ),
      isTrue,
    );
    expect(restored.recentlyClosedTabs.single.identity.value, 'bank');
    expect(
      restored.lastActivatedAt(const WorkspaceTabIdentity('home')),
      isNotNull,
    );

    final otherBusiness = WorkspaceTabManager(businessId: 'business-2');
    addTearDown(otherBusiness.dispose);
    await otherBusiness.configureSession('user-1');
    expect(
      await otherBusiness.restore(
        resolver: (snapshot) => _tab(snapshot.identity),
      ),
      isFalse,
    );
    expect(otherBusiness.recentlyClosedTabs, isEmpty);
  });

  test('tabs can be reordered without changing the active tab', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('home'));
    manager.openOrActivateTab(_tab('invoices'));
    manager.openOrActivateTab(_tab('chat'));
    manager.activateTab(const WorkspaceTabIdentity('invoices'));

    manager.reorderTab(const WorkspaceTabIdentity('chat'), 0);

    expect(
      manager.tabs.map((tab) => tab.identity.value),
      ['chat', 'home', 'invoices'],
    );
    expect(manager.activeIdentity, const WorkspaceTabIdentity('invoices'));
  });

  test('tab reordering safely clamps the destination index', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('home'));
    manager.openOrActivateTab(_tab('invoices'));
    manager.openOrActivateTab(_tab('chat'));

    manager.reorderTab(const WorkspaceTabIdentity('home'), 99);

    expect(
      manager.tabs.map((tab) => tab.identity.value),
      ['invoices', 'chat', 'home'],
    );
  });

  test('reordered tabs restore in the saved visual order', () async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    await manager.configureSession('user-1');
    manager.openOrActivateTab(_tab('home'));
    manager.openOrActivateTab(_tab('invoices'));
    manager.openOrActivateTab(_tab('chat'));
    manager.reorderTab(const WorkspaceTabIdentity('chat'), 0);
    await Future<void>.delayed(const Duration(milliseconds: 220));

    final restored = WorkspaceTabManager(businessId: 'business-1');
    await restored.configureSession('user-1');
    expect(
      await restored.restore(
        resolver: (snapshot) => _tab(snapshot.identity),
      ),
      isTrue,
    );
    expect(
      restored.tabs.map((tab) => tab.identity.value),
      ['chat', 'home', 'invoices'],
    );
  });

  testWidgets('dragging a Chrome tab reorders the shared workspace strip',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('home'));
    manager.openOrActivateTab(_tab('invoices'));
    manager.openOrActivateTab(_tab('chat'));

    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: Align(
            alignment: Alignment.topLeft,
            child: SizedBox(
              width: 620,
              child: AnimatedBuilder(
                animation: manager,
                builder: (context, _) => WorkspaceTabBar(
                  manager: manager,
                  onClose: (tab) async => manager.closeTab(tab.identity),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final chat = find.byKey(const ValueKey('workspace-tab-item-chat'));
    await tester.drag(chat, const Offset(-420, 0));
    await tester.pumpAndSettle();

    expect(
      manager.tabs.map((tab) => tab.identity.value),
      ['home', 'chat', 'invoices'],
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('reselecting a section scrolls its active Chrome tab into view',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    for (final id in ['home', 'invoices', 'calendar', 'chat', 'notes']) {
      manager.openOrActivateTab(_tab(id));
    }

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Align(
            alignment: Alignment.topLeft,
            child: SizedBox(
              width: 360,
              child: AnimatedBuilder(
                animation: manager,
                builder: (context, _) => WorkspaceTabBar(
                  manager: manager,
                  onClose: (tab) async => manager.closeTab(tab.identity),
                ),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final tabList = tester.widget<ReorderableListView>(
      find.byType(ReorderableListView),
    );
    final controller = tabList.scrollController!;
    expect(controller.position.maxScrollExtent, greaterThan(0));
    expect(controller.offset, greaterThan(0));

    // Manual browsing must not snap back to the selected tab.
    controller.jumpTo(0);
    await tester.pumpAndSettle();
    expect(controller.offset, 0);

    manager.activateTab(const WorkspaceTabIdentity('notes'));
    await tester.pumpAndSettle();

    expect(controller.offset, greaterThan(0));
    expect(
      manager.activeIdentity,
      const WorkspaceTabIdentity('notes'),
    );
    expect(tester.takeException(), isNull);
  });

  testWidgets('rapid tab changes while hovering do not mutate during layout',
      (tester) async {
    tester.view.physicalSize = const Size(800, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final manager = WorkspaceTabManager(businessId: 'business-1');
    for (var index = 0; index < 4; index++) {
      manager.openOrActivateTab(_tab('tab-$index'));
    }

    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => WorkspaceMainContent(child: Text(tab.title)),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
    addTearDown(mouse.removePointer);
    await mouse.addPointer();

    for (final index in [0, 3, 1, 2]) {
      final tab = find.byKey(ValueKey('workspace-tab-tab-$index'));
      await mouse.moveTo(tester.getCenter(tab));
      // Let the tab tooltip open before activation. This is the combination
      // that previously left an OverlayPortal in the offstage cached tab.
      await tester.pump(const Duration(milliseconds: 550));
      await mouse.down(tester.getCenter(tab));
      await mouse.up();
      await tester.pump();
      await tester.pump();
    }
    await tester.pumpAndSettle();

    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-2'));
    expect(tester.takeException(), isNull);
  });

  test('title updates do not change tab identity or create a duplicate', () {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('invoice:new'));

    manager.updateTabTitle(
      const WorkspaceTabIdentity('invoice:new'),
      'Invoice #2026-041',
    );

    expect(manager.tabs, hasLength(1));
    expect(manager.tabs.single.identity.value, 'invoice:new');
    expect(manager.tabs.single.title, 'Invoice #2026-041');
  });

  test('restoration is user and business scoped and deduplicated', () async {
    SharedPreferences.setMockInitialValues({
      'hexora.workspace_tabs.user-1.business-1': jsonEncode({
        'activeIdentity': 'bank',
        'tabs': [
          _tab('bank').toSnapshot().toJson(),
          _tab('bank').toSnapshot().toJson(),
          _tab('forbidden').toSnapshot().toJson(),
        ],
      }),
    });
    final manager = WorkspaceTabManager(businessId: 'business-1');
    await manager.configureSession('user-1');

    final restored = await manager.restore(
      resolver: (snapshot) =>
          snapshot.identity == 'forbidden' ? null : _tab(snapshot.identity),
    );

    expect(restored, isTrue);
    expect(manager.tabs, hasLength(1));
    expect(manager.activeIdentity, const WorkspaceTabIdentity('bank'));
  });

  testWidgets('hot reload refreshes cached chrome placement', (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('businessChat'));
    var legacyWrapper = true;
    await tester.pumpWidget(MaterialApp(
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: WorkspaceContent(
          manager: manager,
          builder: (_, tab) {
            const layout = Row(children: [
              SizedBox(
                  width: 220,
                  child: Align(
                    alignment: Alignment.topCenter,
                    child: Text('Menu', key: ValueKey('chat-menu')),
                  )),
              Expanded(
                  child: WorkspaceMainContent(child: Text('Conversation'))),
            ]);
            return legacyWrapper
                ? const WorkspaceMainContent(child: layout)
                : layout;
          },
        ),
      ),
    ));
    expect(find.byType(WorkspaceTabBar), findsNWidgets(2));
    legacyWrapper = false;
    tester.element(find.byType(WorkspaceContent)).reassemble();
    await tester.pumpAndSettle();
    expect(find.byType(WorkspaceTabBar), findsOneWidget);
    final menu = tester.getTopLeft(find.byKey(const ValueKey('chat-menu')));
    final tabs = tester.getTopLeft(find.byType(WorkspaceTabBar));
    expect(tabs.dy, menu.dy);
    expect(tabs.dx, greaterThan(menu.dx));
  });

  testWidgets('inactive tab widgets keep their form state', (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('invoice:new'));
    manager.openOrActivateTab(_tab('bank'));
    manager.activateTab(const WorkspaceTabIdentity('invoice:new'));

    await tester.pumpWidget(
      MaterialApp(
        localizationsDelegates: AppLocalizations.localizationsDelegates,
        supportedLocales: AppLocalizations.supportedLocales,
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => WorkspaceMainContent(
              child: TextField(
                key: ValueKey('field-${tab.identity.value}'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.enterText(
      find.byKey(const ValueKey('field-invoice:new')),
      'unsaved invoice draft',
    );

    manager.updateTabTitle(
      const WorkspaceTabIdentity('invoice:new'),
      'Invoice #2026-041',
    );
    await tester.pump();
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      'unsaved invoice draft',
    );

    manager.activateTab(const WorkspaceTabIdentity('bank'));
    await tester.pump();
    manager.activateTab(const WorkspaceTabIdentity('invoice:new'));
    await tester.pump();

    final editable = tester.widget<EditableText>(find.byType(EditableText));
    expect(editable.controller.text, 'unsaved invoice draft');
    expect(
      find.descendant(
        of: find.byType(WorkspaceChromeFrame),
        matching: find.byType(FadeTransition),
      ),
      findsNothing,
    );
  });

  testWidgets('switching to a section outside the menu preserves editor state',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    manager.openOrActivateTab(_tab('invoice:edit'));
    manager.openOrActivateTab(_tab('agenda'));
    manager.activateTab(const WorkspaceTabIdentity('invoice:edit'));
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: ListenableBuilder(
          listenable: manager,
          child: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => TextField(
              key: ValueKey('editor-${tab.identity.value}'),
            ),
          ),
          builder: (_, child) => WorkspaceModuleContext(
            moduleLabel:
                manager.activeTab?.section == 'agenda' ? null : 'Income',
            fallbackTitle: manager.activeTab?.title,
            child: child!,
          ),
        ),
      ),
    ));
    final editor = find.byKey(const ValueKey('editor-invoice:edit'));
    await tester.enterText(editor, 'Unsaved invoice changes');
    final originalState = tester.state(editor);
    manager.activateTab(const WorkspaceTabIdentity('agenda'));
    await tester.pump();
    manager.activateTab(const WorkspaceTabIdentity('invoice:edit'));
    await tester.pump();
    expect(tester.state(editor), same(originalState));
    expect(
        tester.widget<EditableText>(find.byType(EditableText)).controller.text,
        'Unsaved invoice changes');
    expect(tester.takeException(), isNull);
  });

  testWidgets('unvisited inactive tabs mount only when first selected',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1')
      ..openOrActivateTab(_tab('invoice:new'))
      ..openOrActivateTab(_tab('bank'));
    final builds = <String, int>{};

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) {
              builds.update(
                tab.identity.value,
                (count) => count + 1,
                ifAbsent: () => 1,
              );
              return Text(tab.identity.value);
            },
          ),
        ),
      ),
    );

    expect(builds, {'bank': 1});
    manager.activateTab(const WorkspaceTabIdentity('invoice:new'));
    await tester.pump();
    expect(builds, {'bank': 1, 'invoice:new': 1});

    manager.activateTab(const WorkspaceTabIdentity('bank'));
    await tester.pump();
    expect(builds, {'bank': 1, 'invoice:new': 1});
  });

  for (final variant in ['light', 'blue', 'dark']) {
    final theme = AppTheme.forPlatform(
      variant == 'dark' ? Brightness.dark : Brightness.light,
      isWeb: true,
      lightVariant: variant == 'blue'
          ? LightThemeVariant.blue
          : LightThemeVariant.neutral,
    );
    testWidgets('Chrome strip matches navigation and content: $variant',
        (tester) async {
      final manager = WorkspaceTabManager(businessId: 'business-1')
        ..openOrActivateTab(_tab('bank'))
        ..openOrActivateTab(_tab('home'));

      await tester.pumpWidget(
        MaterialApp(
          theme: theme,
          home: Scaffold(
            body: WorkspaceContent(
              manager: manager,
              builder: (_, __) => const WorkspaceMainContent(
                child: ColoredBox(
                  key: ValueKey('home-workspace-content'),
                  color: Colors.white,
                ),
              ),
            ),
          ),
        ),
      );
      await tester.pumpAndSettle();

      final tabs = tester.getRect(find.byType(WorkspaceTabBar));
      final home = tester.getRect(
        find.byKey(const ValueKey('home-workspace-content')),
      );
      expect(tabs.bottom, home.top);
      expect(
        tester
            .widget<Material>(
              find.byKey(const ValueKey('workspace-tab-bar-background')),
            )
            .color,
        HexoraGlobalNavColors.backgroundFor(
            tester.element(find.byType(WorkspaceTabBar))),
      );
      final surface = tester.widget<Container>(
        find.byKey(const ValueKey('workspace-tab-bar-surface')),
      );
      expect(
        (surface.decoration! as BoxDecoration).color,
        HexoraGlobalNavColors.backgroundFor(
            tester.element(find.byType(WorkspaceTabBar))),
      );
      final activeSurface = tester.widget<Material>(
        find
            .descendant(
              of: find.byKey(const ValueKey('workspace-tab-home')),
              matching: find.byType(Material),
            )
            .first,
      );
      final inactiveSurface = tester.widget<Material>(
        find
            .descendant(
              of: find.byKey(const ValueKey('workspace-tab-bank')),
              matching: find.byType(Material),
            )
            .first,
      );
      expect(activeSurface.color, theme.scaffoldBackgroundColor);
      expect(
          inactiveSurface.color, (surface.decoration! as BoxDecoration).color);
      expect(tester.takeException(), isNull);
    });
  }

  testWidgets(
      'layout-sensitive workspace keeps a stable ancestor chain on tab switch',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('proposals'));
    manager.openOrActivateTab(_tab('bank'));
    manager.activateTab(const WorkspaceTabIdentity('proposals'));

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => Row(
              children: [
                const SizedBox(width: 248),
                Expanded(
                  child: WorkspaceMainContent(
                    child: LayoutBuilder(
                      builder: (context, constraints) => Column(
                        children: [
                          TextField(
                            key: ValueKey(
                              'layout-field-${tab.identity.value}',
                            ),
                          ),
                          MenuAnchor(
                            menuChildren: const [
                              MenuItemButton(child: Text('Menu item')),
                            ],
                            builder: (context, controller, _) => TextButton(
                              onPressed: controller.open,
                              child: const Text('Open menu'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.enterText(
      find.byKey(const ValueKey('layout-field-proposals')),
      'proposal draft state',
    );

    manager.activateTab(const WorkspaceTabIdentity('bank'));
    await tester.pump();
    manager.activateTab(const WorkspaceTabIdentity('proposals'));
    await tester.pump();

    expect(tester.takeException(), isNull);
    expect(find.byType(WorkspaceTabBar), findsOneWidget);
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      'proposal draft state',
    );
  });

  testWidgets('closing the active tab keeps the surviving workspace mounted',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('bank'));
    manager.openOrActivateTab(_tab('proposals'));
    manager.activateTab(const WorkspaceTabIdentity('bank'));

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => Row(
              children: [
                const SizedBox(width: 248),
                Expanded(
                  child: WorkspaceMainContent(
                    child: TextField(
                      key: ValueKey('close-field-${tab.identity.value}'),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.enterText(
      find.byKey(const ValueKey('close-field-bank')),
      'bank workspace state',
    );
    manager.activateTab(const WorkspaceTabIdentity('proposals'));
    await tester.pump();

    await tester.tap(find.byIcon(Icons.close_rounded));
    await tester.pump();

    expect(manager.activeIdentity, const WorkspaceTabIdentity('bank'));
    expect(tester.takeException(), isNull);
    expect(
      tester.widget<EditableText>(find.byType(EditableText)).controller.text,
      'bank workspace state',
    );
  });

  testWidgets('dirty tabs ask before closing', (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    final tab = _tab('invoice:new');
    manager.openOrActivateTab(tab);
    manager.setDirty(tab.identity, dirty: true);

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => WorkspaceMainContent(child: Text(tab.title)),
          ),
        ),
      ),
    );
    await tester.tap(find.byIcon(Icons.close_rounded));
    await tester.pumpAndSettle();

    expect(find.text('Unsaved changes'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(manager.tabs, hasLength(1));
  });

  testWidgets('tab strip follows the right edge of the module sidebar',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    manager.openOrActivateTab(_tab('bank'));
    final sidebarWidth = ValueNotifier<double>(248);

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ValueListenableBuilder<double>(
            valueListenable: sidebarWidth,
            builder: (_, width, __) => WorkspaceContent(
              manager: manager,
              builder: (_, tab) => Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  SizedBox(
                    key: const ValueKey('module-sidebar'),
                    width: width,
                    child: const ColoredBox(color: Colors.blueGrey),
                  ),
                  Expanded(
                    child: WorkspaceMainContent(
                      child: ColoredBox(
                        key: const ValueKey('main-content'),
                        color: Colors.white,
                        child: Text(tab.title),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );

    expect(
      tester.getTopLeft(find.byType(WorkspaceTabBar)).dx,
      tester.getTopRight(find.byKey(const ValueKey('module-sidebar'))).dx,
    );
    expect(
      tester.getTopLeft(find.byType(WorkspaceTabBar)).dx,
      tester.getTopLeft(find.byKey(const ValueKey('main-content'))).dx,
    );
    expect(
      tester.getTopRight(find.byType(WorkspaceTabBar)).dx,
      tester.getTopRight(find.byKey(const ValueKey('main-content'))).dx,
    );
    expect(
      tester.getTopLeft(find.byKey(const ValueKey('module-sidebar'))).dy,
      tester.getTopLeft(find.byType(WorkspaceTabBar)).dy,
    );
    expect(
      tester.getTopLeft(find.byKey(const ValueKey('main-content'))).dy,
      tester.getBottomLeft(find.byType(WorkspaceTabBar)).dy,
    );

    sidebarWidth.value = 56;
    await tester.pump();
    expect(
      tester.getTopLeft(find.byType(WorkspaceTabBar)).dx,
      tester.getTopRight(find.byKey(const ValueKey('module-sidebar'))).dx,
    );
  });

  testWidgets('overflowing workspace tabs show scrolling controls',
      (tester) async {
    tester.view.physicalSize = const Size(480, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final manager = WorkspaceTabManager(businessId: 'business-1');
    for (var index = 0; index < 15; index++) {
      manager.openOrActivateTab(_tab('tab-$index'));
    }

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => WorkspaceMainContent(child: Text(tab.title)),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();

    final left = find.byKey(const ValueKey('workspace-tab-scroll-left'));
    final right = find.byKey(const ValueKey('workspace-tab-scroll-right'));
    final leftButton =
        find.descendant(of: left, matching: find.byType(IconButton));
    final rightButton =
        find.descendant(of: right, matching: find.byType(IconButton));
    expect(left, findsOneWidget);
    expect(right, findsOneWidget);
    expect(tester.widget<IconButton>(leftButton).onPressed, isNotNull);
    expect(tester.widget<IconButton>(rightButton).onPressed, isNull);

    await tester.tap(left);
    await tester.pumpAndSettle();

    expect(tester.widget<IconButton>(leftButton).onPressed, isNotNull);
    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-14'));
    expect(tester.widget<IconButton>(rightButton).onPressed, isNotNull);

    void expectActiveVisible(String id) {
      final viewport = tester.getRect(find.byType(ReorderableListView));
      final tab = tester.getRect(
        find.byKey(ValueKey('workspace-tab-item-$id')),
      );
      expect(tab.left, greaterThanOrEqualTo(viewport.left - 0.5));
      expect(tab.right, lessThanOrEqualTo(viewport.right + 0.5));
    }

    tester.view.physicalSize = const Size(360, 800);
    await tester.pumpAndSettle();
    expectActiveVisible('tab-14');

    manager.activateTab(const WorkspaceTabIdentity('tab-0'));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    manager.activateTab(const WorkspaceTabIdentity('tab-10'));
    await tester.pumpAndSettle();
    expectActiveVisible('tab-10');

    manager.activateTab(const WorkspaceTabIdentity('tab-0'));
    await tester.pumpAndSettle();
    expectActiveVisible('tab-0');
    expect(tester.takeException(), isNull);
  });

  testWidgets('all tabs switcher searches and activates an existing tab',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    for (var index = 0; index < 10; index++) {
      manager.openOrActivateTab(_tab('tab-$index'));
    }

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => WorkspaceMainContent(child: Text(tab.title)),
          ),
        ),
      ),
    );

    await tester.tap(
      find.byKey(const ValueKey('workspace-all-tabs-button')),
    );
    await tester.pumpAndSettle();

    expect(find.text('Open tabs'), findsOneWidget);
    expect(find.byType(TextField), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'TAB-2');
    await tester.pump();
    expect(
      find.byKey(const ValueKey('workspace-all-tabs-tab-2')),
      findsOneWidget,
    );
    await tester.testTextInput.receiveAction(TextInputAction.go);
    await tester.pumpAndSettle();

    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-2'));
    expect(find.text('Open tabs'), findsNothing);
    expect(manager.tabs, hasLength(10));

    await tester.tap(
      find.byKey(const ValueKey('workspace-all-tabs-button')),
    );
    await tester.pumpAndSettle();
    expect(tester.widget<TextField>(find.byType(TextField)).controller?.text,
        isEmpty);

    await tester.sendKeyEvent(LogicalKeyboardKey.arrowDown);
    await tester.sendKeyEvent(LogicalKeyboardKey.enter);
    await tester.pumpAndSettle();
    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-9'));
    expect(find.text('Open tabs'), findsNothing);

    await tester.tap(
      find.byKey(const ValueKey('workspace-all-tabs-button')),
    );
    await tester.pumpAndSettle();
    await tester.sendKeyEvent(LogicalKeyboardKey.escape);
    await tester.pumpAndSettle();
    expect(find.text('Open tabs'), findsNothing);
  });

  testWidgets('tab search groups, closes and restores tabs without duplicates',
      (tester) async {
    final manager = WorkspaceTabManager(businessId: 'business-1');
    addTearDown(manager.dispose);
    for (var index = 0; index < 8; index++) {
      manager.openOrActivateTab(_tab('tab-$index'));
    }
    manager.closeTab(const WorkspaceTabIdentity('tab-1'));

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: WorkspaceContent(
            manager: manager,
            builder: (_, tab) => WorkspaceMainContent(child: Text(tab.title)),
          ),
        ),
      ),
    );
    await tester.tap(
      find.byKey(const ValueKey('workspace-all-tabs-button')),
    );
    await tester.pumpAndSettle();

    expect(find.text('RECENTLY USED'), findsOneWidget);
    expect(find.text('OTHER OPEN TABS'), findsOneWidget);
    expect(find.text('7'), findsOneWidget);
    await tester.enterText(find.byType(TextField), 'TAB-1');
    await tester.pump();
    expect(find.text('RECENTLY CLOSED'), findsOneWidget);
    expect(
      find.byKey(const ValueKey('workspace-closed-tab-tab-1')),
      findsOneWidget,
    );

    await tester.enterText(find.byType(TextField), 'TAB-0');
    await tester.pump();
    final openRow = find.byKey(const ValueKey('workspace-all-tabs-tab-0'));
    await tester.tap(
      find.descendant(
        of: openRow,
        matching: find.byIcon(Icons.close_rounded),
      ),
    );
    await tester.pumpAndSettle();
    expect(manager.tabs.any((tab) => tab.identity.value == 'tab-0'), isFalse);
    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-7'),
        reason: 'closing from the list must not activate the closed tab');

    await tester.tap(
      find.byKey(const ValueKey('workspace-all-tabs-button')),
    );
    await tester.pumpAndSettle();
    await tester.enterText(find.byType(TextField), 'TAB-0');
    await tester.pump();
    expect(
      find.byKey(const ValueKey('workspace-closed-tab-tab-0')),
      findsOneWidget,
    );

    await tester.enterText(find.byType(TextField), 'TAB-1');
    await tester.pump();
    await tester.tap(
      find.byKey(const ValueKey('workspace-closed-tab-tab-1')),
    );
    await tester.pumpAndSettle();
    expect(manager.activeIdentity, const WorkspaceTabIdentity('tab-1'));
    expect(
      manager.tabs.where((tab) => tab.identity.value == 'tab-1'),
      hasLength(1),
    );
    expect(find.text('Open tabs'), findsNothing);
    expect(tester.takeException(), isNull);
  });
}
