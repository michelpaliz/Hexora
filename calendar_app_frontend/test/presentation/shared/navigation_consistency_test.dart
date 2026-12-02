import 'dart:ui' show PointerDeviceKind;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/navigation/shell/hexora_nav_components.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_item.dart';
import 'package:hexora/presentation/shared/widgets/navigation_group.dart';
import 'package:hexora/presentation/shared/widgets/navigation_popup_menu_item.dart';
import 'package:hexora/presentation/shared/widgets/collapsible_sidebar.dart';
import 'package:hexora/presentation/shared/widgets/navigation_menu_header.dart';
import 'package:hexora/presentation/shared/widgets/sidebar_edge_shell.dart';
import 'package:hexora/presentation/shared/widgets/secondary_sidebar_header.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/group_invoices/widgets/side_menu/section_label.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/themes/navigation_theme.dart';
import 'package:hexora/theme/themes/theme_variant.dart';

void main() {
  testWidgets(
      'nested category menu excludes workspace chrome and toggles locally',
      (tester) async {
    var collapsed = false;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SidebarHeaderScope(
          integratesCollapseToggle: true,
          builder: (_, __) => const Text('Global Menu'),
          child: SidebarFooterScope(
            builder: (_, __) => const Text('Workspace account'),
            child: SecondarySidebarTopInsetScope(
              topInset: 48,
              title: 'Workspace title',
              child: StatefulBuilder(
                builder: (context, update) => SizedBox(
                  width: collapsed ? 52 : 204,
                  height: 400,
                  child: SidebarEdgeShell(
                    inheritWorkspaceNavigation: false,
                    collapsed: collapsed,
                    onToggle: () => update(() => collapsed = !collapsed),
                    child: const Text('Categories'),
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    ));
    expect(find.text('Global Menu'), findsNothing);
    expect(find.text('Workspace account'), findsNothing);
    expect(find.text('Workspace title'), findsNothing);
    expect(find.text('Categories'), findsOneWidget);
    expect(tester.getTopLeft(find.text('Categories')).dy, 0);
    await tester.tap(find.byType(SidebarCollapseToggle));
    await tester.pumpAndSettle();
    expect(collapsed, isTrue);
    expect(find.byTooltip('Expand menu'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
  testWidgets('unified menu grid keeps its size during rapid reversals',
      (tester) async {
    final controller = AnimationController(
      vsync: tester,
      duration: const Duration(milliseconds: 280),
      reverseDuration: const Duration(milliseconds: 280),
    );
    addTearDown(controller.dispose);

    await tester.pumpWidget(MaterialApp(
      home: Center(
        child: HexoraAnimatedMenuGridIcon(animation: controller),
      ),
    ));
    final icon = find.byKey(const ValueKey('unified-menu-grid-icon'));
    final initialSize = tester.getSize(icon);

    controller.forward();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 120));
    final openingValue = controller.value;
    expect(openingValue, inExclusiveRange(0, 1));

    controller.reverse();
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 60));
    expect(controller.value, lessThan(openingValue));
    controller.forward();
    await tester.pump();
    await tester.pumpAndSettle();

    expect(controller.value, 1);
    expect(tester.getSize(icon), initialSize);
    expect(tester.takeException(), isNull);
  });

  for (final brightness in Brightness.values) {
    test('navigation theme preserves unrelated component themes ($brightness)',
        () {
      final base = ThemeData(brightness: brightness);
      final themed = applyNavigationComponentTheme(base);
      expect(themed.textTheme, base.textTheme);
      expect(themed.inputDecorationTheme, base.inputDecorationTheme);
      expect(themed.dataTableTheme, base.dataTableTheme);
      expect(themed.dropdownMenuTheme, base.dropdownMenuTheme);
      expect(themed.filledButtonTheme, base.filledButtonTheme);
    });

    testWidgets('keyboard navigation and disabled entries ($brightness)',
        (tester) async {
      var calls = 0;
      await tester.pumpWidget(MaterialApp(
          theme: applyNavigationComponentTheme(ThemeData(
              brightness: brightness, platform: TargetPlatform.windows)),
          home: Scaffold(
              body: SizedBox(
                  width: 248,
                  child: Column(children: [
                    SidebarItem(
                        icon: Icons.home_outlined,
                        label: 'Home',
                        isSelected: true,
                        collapsed: false,
                        onTap: () => calls++),
                    const SidebarItem(
                        icon: Icons.lock_outline,
                        label: 'Disabled',
                        isSelected: false,
                        collapsed: false,
                        onTap: null),
                  ])))));
      expect(tester.getSize(find.byType(SidebarItem).first).height, 40);
      await tester.sendKeyEvent(LogicalKeyboardKey.tab);
      await tester.sendKeyEvent(LogicalKeyboardKey.enter);
      await tester.pump();
      expect(calls, 1);
      await tester.tap(find.text('Disabled'));
      expect(calls, 1);
      expect(tester.takeException(), isNull);
    });

    testWidgets('group expansion preserves destination state ($brightness)',
        (tester) async {
      var expanded = false;
      var selected = false;
      await tester.pumpWidget(MaterialApp(
          theme: ThemeData(brightness: brightness),
          home: Scaffold(
              body: StatefulBuilder(
                  builder: (context, update) => SizedBox(
                      width: 248,
                      child: NavigationGroup(
                          title: 'Resources',
                          icon: Icons.folder_outlined,
                          expanded: expanded,
                          onToggle: () => update(() => expanded = !expanded),
                          child: SidebarItem(
                              icon: Icons.image_outlined,
                              label: 'Images',
                              isSelected: selected,
                              collapsed: false,
                              onTap: () => update(() => selected = true))))))));
      expect(find.text('Images'), findsNothing);
      await tester.tap(find.text('RESOURCES'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Images'));
      await tester.pump();
      await tester.tap(find.text('RESOURCES'));
      await tester.pumpAndSettle();
      await tester.tap(find.text('RESOURCES'));
      await tester.pumpAndSettle();
      expect(
          tester
              .widget<SidebarItem>(find.widgetWithText(SidebarItem, 'Images'))
              .isSelected,
          isTrue);
      expect(find.text('RESOURCES'), findsOneWidget);
    });
  }

  for (final width in [390.0, 800.0, 1440.0]) {
    testWidgets('menus keep callbacks and touch targets at width $width',
        (tester) async {
      tester.view.physicalSize = Size(width, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      String? selected;
      await tester.pumpWidget(MaterialApp(
          theme: applyNavigationComponentTheme(
              ThemeData(platform: TargetPlatform.windows)),
          home: Scaffold(
              body: PopupMenuButton<String>(
                  onSelected: (value) => selected = value,
                  itemBuilder: (_) => const [
                        NavigationPopupMenuItem(
                            value: 'open', child: Text('Open'))
                      ],
                  child: const Text('Menu')))));
      await tester.tap(find.text('Menu'));
      await tester.pumpAndSettle();
      expect(
          tester.getSize(find.byType(NavigationPopupMenuItem<String>)).height,
          width < 760 ? 48 : 40);
      await tester.tap(find.text('Open'));
      await tester.pumpAndSettle();
      expect(selected, 'open');
      expect(find.text('Open'), findsNothing);
    });
  }

  testWidgets('sidebar typography keeps a clear hierarchy', (tester) async {
    TextStyle styleOf(String text) =>
        tester.widget<Text>(find.text(text)).style!;
    Color iconColorOf(IconData icon) =>
        tester.widget<Icon>(find.byIcon(icon)).color!;

    await tester.pumpWidget(MaterialApp(
        theme: navigationTheme(ThemeData(platform: TargetPlatform.windows)),
        home: Scaffold(
            body: SizedBox(
                width: 248,
                child: Column(children: [
                  NavigationMenuHeader(
                      title: 'Ingresos',
                      icon: Icons.receipt_long_outlined,
                      onToggle: () {}),
                  NavigationGroup(
                      title: 'Clientes',
                      icon: Icons.people_outline,
                      expanded: false,
                      onToggle: () {},
                      child: const SizedBox.shrink()),
                  const GroupInvoicesSectionLabel('Facturas'),
                  SidebarItem(
                      icon: Icons.add_rounded,
                      label: 'Crear factura',
                      isSelected: false,
                      collapsed: false,
                      primaryAction: true,
                      onTap: () {}),
                  SidebarItem(
                      icon: Icons.repeat_rounded,
                      label: 'Recurrentes',
                      isSelected: false,
                      collapsed: false,
                      count: 3,
                      onTap: () {}),
                  SidebarItem(
                      icon: Icons.home_outlined,
                      label: 'Facturas emitidas',
                      isSelected: true,
                      collapsed: false,
                      onTap: () {}),
                ])))));

    // The module title is no longer repeated inside the side menu header.
    expect(find.text('Ingresos'), findsNothing);
    expect(styleOf('CLIENTES').fontSize, lessThanOrEqualTo(11));
    expect(styleOf('CLIENTES').fontWeight, FontWeight.w600);
    expect(styleOf('FACTURAS').fontSize, lessThanOrEqualTo(11));
    expect(styleOf('Recurrentes').fontSize, NavigationTokens.textSize);
    expect(styleOf('Recurrentes').fontWeight, FontWeight.w500);
    expect(styleOf('Crear factura').fontSize, lessThan(12.5));
    expect(styleOf('Crear factura').fontWeight, FontWeight.w500);
    expect(styleOf('3').fontSize, 11);
    expect(styleOf('3').fontWeight, FontWeight.w600);
    expect(styleOf('Facturas emitidas').fontWeight, FontWeight.w600);
    expect(styleOf('Facturas emitidas').color, Colors.white);

    // The creation action is neutral text with a blue icon and no fill.
    final colors =
        NavigationColors(navigationTheme(ThemeData.light()).colorScheme);
    expect(styleOf('Crear factura').color, colors.createActionForeground);
    expect(iconColorOf(Icons.add_rounded), colors.createActionIcon);
    final createFill = tester.widget<Material>(find
        .ancestor(
            of: find.text('Crear factura'), matching: find.byType(Material))
        .first);
    expect(createFill.color, Colors.transparent);

    // Muted levels stay readable on both navy navigation backgrounds.
    double contrast(Color color, Color background) {
      final blended = Color.alphaBlend(color, background);
      final a = blended.computeLuminance();
      final b = background.computeLuminance();
      return (a > b ? a + 0.05 : b + 0.05) / (a > b ? b + 0.05 : a + 0.05);
    }

    for (final background in [
      AppDarkColors.sidebar,
      AppColors.dashboardTopBar
    ]) {
      expect(contrast(colors.sectionForeground, background),
          greaterThanOrEqualTo(4.5));
      expect(contrast(colors.createActionForeground, background),
          greaterThanOrEqualTo(4.5));
      expect(contrast(colors.itemForeground, background),
          greaterThan(contrast(colors.createActionForeground, background)));
    }
    expect(tester.takeException(), isNull);
  });

  testWidgets('collapsed touch rail and large text fit without overflow',
      (tester) async {
    var collapsed = true;
    await tester.pumpWidget(MaterialApp(
        theme: ThemeData(platform: TargetPlatform.android),
        builder: (context, child) => MediaQuery(
            data: MediaQuery.of(context)
                .copyWith(textScaler: const TextScaler.linear(2)),
            child: child!),
        home: Scaffold(
            body: StatefulBuilder(
                builder: (context, update) => CollapsibleSidebar(
                        title: 'A long module title',
                        headerIcon: Icons.folder,
                        collapsed: collapsed,
                        onToggleCollapsed: () =>
                            update(() => collapsed = !collapsed),
                        items: [
                          CollapsibleSidebarItem(
                              icon: Icons.home,
                              label: 'A long destination',
                              onTap: () {})
                        ])))));
    await tester.tap(find.byKey(const ValueKey('collapsible-sidebar-toggle')));
    await tester.pumpAndSettle();
    expect(find.text('A long destination'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets(
      'sidebar toggle stays inside the bottom at different viewport heights',
      (tester) async {
    var taps = 0;
    const handleKey = ValueKey('centered-sidebar-handle');
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    for (final collapsed in [false, true]) {
      for (final height in [420.0, 760.0]) {
        tester.view.physicalSize = Size(800, height);
        await tester.pumpWidget(MaterialApp(
          home: Scaffold(
            body: Align(
              alignment: Alignment.topLeft,
              child: SizedBox(
                width: collapsed
                    ? CollapsibleSidebar.collapsedWidth
                    : CollapsibleSidebar.expandedWidth,
                height: height,
                child: SidebarEdgeShell(
                  collapsed: collapsed,
                  onToggle: () => taps++,
                  toggleKey: handleKey,
                  child: const SizedBox.expand(),
                ),
              ),
            ),
          ),
        ));

        final renderedHeight =
            tester.getSize(find.byType(SidebarEdgeShell)).height;
        final toggleRect = tester.getRect(find.byKey(handleKey));
        final sidebarRect = tester.getRect(find.byType(SidebarEdgeShell));
        expect(toggleRect.bottom, closeTo(renderedHeight, 0.1));
        expect(toggleRect.left, greaterThanOrEqualTo(sidebarRect.left));
        expect(toggleRect.right, lessThanOrEqualTo(sidebarRect.right));
        expect(find.text('Collapse menu'),
            collapsed ? findsNothing : findsOneWidget);
        if (!collapsed) {
          expect(toggleRect.width, sidebarRect.width);
          expect(toggleRect.height, SidebarCollapseToggle.footerHeight);
        }
        await tester.tap(find.byKey(handleKey));
      }
    }

    expect(taps, 4);
    expect(tester.takeException(), isNull);
  });

  testWidgets('collapsed navigation groups expose their destinations',
      (tester) async {
    var selected = false;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: CollapsibleSidebar.collapsedWidth,
            child: CollapsedNavigationGroup(
              title: 'Invoices',
              icon: Icons.receipt_long_outlined,
              destinations: [
                CollapsedNavigationDestination(
                  label: 'Issued invoices',
                  icon: Icons.description_outlined,
                  onTap: () => selected = true,
                ),
              ],
            ),
          ),
        ),
      ),
    ));

    await tester.tap(find.byTooltip('Invoices'));
    await tester.pumpAndSettle();
    expect(find.text('Issued invoices'), findsOneWidget);

    await tester.tap(find.text('Issued invoices'));
    await tester.pumpAndSettle();
    expect(selected, isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('collapsed navigation groups open their flyout on hover',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: CollapsibleSidebar.collapsedWidth,
            child: CollapsedNavigationGroup(
              title: 'Invoices',
              icon: Icons.receipt_long_outlined,
              destinations: [
                CollapsedNavigationDestination(
                  label: 'Issued invoices',
                  icon: Icons.description_outlined,
                  onTap: () {},
                ),
              ],
            ),
          ),
        ),
      ),
    ));

    final mouse = await tester.createGesture(kind: PointerDeviceKind.mouse);
    await mouse.addPointer();
    await mouse.moveTo(tester.getCenter(find.byTooltip('Invoices')));
    await tester.pump(const Duration(milliseconds: 230));

    expect(find.text('Issued invoices'), findsOneWidget);

    await mouse.moveTo(tester.getCenter(find.text('Issued invoices')));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Issued invoices'), findsOneWidget);

    await mouse.moveTo(const Offset(700, 500));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Issued invoices'), findsNothing);
    await mouse.removePointer();
    expect(tester.takeException(), isNull);
  });

  testWidgets('shared sidebar footer stays outside the scrolling viewport',
      (tester) async {
    const footerKey = ValueKey('shared-sidebar-footer');
    const contentKey = ValueKey('shared-sidebar-content');

    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: Align(
          alignment: Alignment.topLeft,
          child: SizedBox(
            width: CollapsibleSidebar.expandedWidth,
            height: 420,
            child: SidebarFooterScope(
              builder: (_, collapsed) => Container(
                key: footerKey,
                alignment: Alignment.center,
                child: Text(collapsed ? 'Collapsed profile' : 'Profile'),
              ),
              child: SidebarEdgeShell(
                collapsed: false,
                onToggle: () {},
                child: const SizedBox.expand(key: contentKey),
              ),
            ),
          ),
        ),
      ),
    ));

    final shellRect = tester.getRect(find.byType(SidebarEdgeShell));
    final footerRect = tester.getRect(find.byKey(footerKey));
    final contentRect = tester.getRect(find.byKey(contentKey));
    expect(
      footerRect.bottom,
      closeTo(shellRect.bottom - SidebarCollapseToggle.footerHeight, 0.1),
    );
    expect(contentRect.bottom, closeTo(footerRect.top, 0.1));
    expect(find.text('Profile'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('secondary sidebar header keeps its collapse action by the title',
      (tester) async {
    var collapsed = false;
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SizedBox(
          width: 220,
          child: SecondarySidebarHeader(
            title: 'Importar JSON',
            onCollapse: () => collapsed = true,
          ),
        ),
      ),
    ));

    final titleRect = tester.getRect(find.text('IMPORTAR JSON'));
    final buttonRect = tester.getRect(find.byType(IconButton));
    expect(buttonRect.left - titleRect.right, closeTo(6, 0.1));

    await tester.tap(find.byType(IconButton));
    expect(collapsed, isTrue);
    expect(tester.takeException(), isNull);
  });

  testWidgets('contextual module header has a distinct visual hierarchy',
      (tester) async {
    await tester.pumpWidget(const MaterialApp(
      home: Scaffold(
        body: SizedBox(
          width: 220,
          height: 48,
          child: SecondarySidebarHeader(
            title: 'Ingresos',
            icon: Icons.receipt_long_outlined,
            emphasized: true,
            showCollapseAction: false,
            onCollapse: _noop,
          ),
        ),
      ),
    ));

    expect(find.text('Ingresos'), findsOneWidget);
    expect(find.text('INGRESOS'), findsNothing);
    final moduleIcon = find.byIcon(Icons.receipt_long_outlined);
    expect(moduleIcon, findsOneWidget);
    expect(tester.widget<Icon>(moduleIcon).size, 16);

    final surface = find.byKey(
      const ValueKey('secondary-module-header-surface'),
    );
    final decoration =
        tester.widget<DecoratedBox>(surface).decoration as BoxDecoration;
    expect(decoration.color, AppColors.inputBackground);
    expect(decoration.borderRadius, BorderRadius.circular(8));
    expect(tester.getSize(surface).height, 32);
    expect(tester.getTopLeft(surface).dy, 10);

    final title = tester.widget<Text>(find.text('Ingresos'));
    expect(title.style?.fontSize, 14);
    expect(title.style?.fontWeight, FontWeight.w600);
    expect(tester.takeException(), isNull);
  });

  testWidgets('unified header is the only row for a module without children',
      (tester) async {
    await tester.pumpWidget(MaterialApp(
      home: Scaffold(
        body: SizedBox(
          width: 220,
          height: 320,
          child: SidebarHeaderScope(
            builder: (_, __) => const Row(
              key: ValueKey('unified-module-switcher'),
              children: [
                Icon(Icons.home_outlined),
                Text('Inicio'),
              ],
            ),
            child: const SecondarySidebarTopInsetScope(
              topInset: 0,
              title: 'Inicio',
              icon: Icons.home_outlined,
              child: CollapsibleSidebar(
                title: 'Inicio',
                headerIcon: Icons.home_outlined,
                collapsed: false,
                onToggleCollapsed: _noop,
                items: [],
              ),
            ),
          ),
        ),
      ),
    ));

    expect(
        find.byKey(const ValueKey('unified-module-switcher')), findsOneWidget);
    expect(find.byIcon(Icons.home_outlined), findsOneWidget);
    expect(find.text('Inicio'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('unified navigation header keeps menu and density actions split',
      (tester) async {
    var collapsed = false;
    var menuCalls = 0;

    await tester.pumpWidget(MaterialApp(
      theme: ThemeData.light().copyWith(
        extensions: const [HexoraThemeVariant(neutralLight: true)],
      ),
      home: Scaffold(
        body: StatefulBuilder(
          builder: (context, update) => SizedBox(
            width: 220,
            height: 320,
            child: SidebarHeaderScope(
              integratesCollapseToggle: true,
              builder: (_, __) => Material(
                color: Colors.transparent,
                child: InkWell(
                  key: const ValueKey('test-module-selector'),
                  onTap: () => menuCalls++,
                  child: const Center(child: Text('Menú')),
                ),
              ),
              child: SidebarEdgeShell(
                collapsed: collapsed,
                onToggle: () => update(() => collapsed = !collapsed),
                toggleKey: const ValueKey('test-integrated-toggle'),
                child: const SizedBox.expand(
                  key: ValueKey('test-sidebar-content'),
                ),
              ),
            ),
          ),
        ),
      ),
    ));

    final header =
        find.byKey(const ValueKey('sidebar-navigation-header-control'));
    final decoration =
        tester.widget<DecoratedBox>(header).decoration as BoxDecoration;
    expect(decoration.color, HexoraGlobalNavColors.background);
    expect(
      tester.widget<Text>(find.text('Collapse menu')).style?.color,
      HexoraGlobalNavColors.foreground.withValues(alpha: .76),
    );
    expect(
        tester.getSize(header).height, SidebarNavigationHeaderControl.height);
    expect(find.text('Collapse menu'), findsOneWidget);

    await tester.tap(find.byKey(const ValueKey('test-module-selector')));
    await tester.pump();
    expect(menuCalls, 1);
    expect(collapsed, isFalse);

    await tester.tap(find.byKey(const ValueKey('test-integrated-toggle')));
    await tester.pumpAndSettle();
    expect(collapsed, isTrue);
    expect(menuCalls, 1);
    expect(find.text('Collapse menu'), findsNothing);
    expect(find.byTooltip('Expand menu'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}

void _noop() {}
