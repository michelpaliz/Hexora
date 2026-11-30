import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/shared/widgets/section_app_bar.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:hexora/theme/typography/hexora_design_tokens.dart';

Widget _host(
  ThemeData theme, {
  required PreferredSizeWidget appBar,
  bool pushed = true,
}) {
  final page = Scaffold(appBar: appBar, body: const SizedBox.expand());
  return MaterialApp(
    theme: theme,
    home: pushed
        ? Builder(
            builder: (context) => Scaffold(
              body: Center(
                child: TextButton(
                  onPressed: () => Navigator.of(context)
                      .push(MaterialPageRoute<void>(builder: (_) => page)),
                  child: const Text('open'),
                ),
              ),
            ),
          )
        : page,
  );
}

void main() {
  final mobileLight = AppTheme.forPlatform(Brightness.light,
      platform: TargetPlatform.android, isWeb: false);
  final mobileDark = AppTheme.forPlatform(Brightness.dark,
      platform: TargetPlatform.android, isWeb: false);
  final desktop = AppTheme.forPlatform(Brightness.light,
      platform: TargetPlatform.macOS, isWeb: false);

  Future<void> open(WidgetTester tester, double width, ThemeData theme,
      PreferredSizeWidget bar) async {
    tester.view.physicalSize = Size(width, 800);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);
    await tester.pumpWidget(_host(theme, appBar: bar));
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
  }

  for (final width in <double>[320, 360, 375, 390, 430]) {
    testWidgets('shared mobile bar is consistent at $width dp', (tester) async {
      var created = 0;
      await open(
        tester,
        width,
        mobileLight,
        HexoraMobileAppBar(
          title: 'Mapa y visitas de un negocio con un nombre muy largo',
          subtitle: 'Servicios Integrales del Mediterráneo',
          actions: [
            IconButton(
              tooltip: 'Actualizar',
              onPressed: () {},
              icon: const Icon(Icons.refresh_rounded),
            ),
            IconButton(
              tooltip: 'Buscar',
              onPressed: () {},
              icon: const Icon(Icons.search_rounded),
            ),
            HexoraMobileCreateAction(
              tooltip: 'Nueva visita',
              onPressed: () => created++,
            ),
          ],
        ),
      );
      expect(tester.takeException(), isNull);

      final bar = tester.widget<AppBar>(find.byType(AppBar));
      expect(bar.backgroundColor, AppColors.workspaceCanvas);
      expect(bar.backgroundColor, mobileLight.scaffoldBackgroundColor);
      expect(bar.elevation, 0);
      expect(bar.scrolledUnderElevation, 0);
      expect(bar.surfaceTintColor, Colors.transparent);
      expect(bar.centerTitle, isFalse);
      expect(tester.getSize(find.byType(AppBar)).height, 56);

      final title = tester.widget<Text>(
          find.text('Mapa y visitas de un negocio con un nombre muy largo'));
      expect(title.style?.fontSize, 18);
      expect(title.style?.fontWeight, FontWeight.w600);
      expect(title.overflow, TextOverflow.ellipsis);

      // Title stays left of the actions and never overlaps them.
      final titleRect = tester.getRect(
          find.text('Mapa y visitas de un negocio con un nombre muy largo'));
      final refreshRect = tester.getRect(find.byTooltip('Actualizar'));
      expect(titleRect.right, lessThanOrEqualTo(refreshRect.left));
      final back = tester.getRect(find.byKey(const ValueKey('hexora-app-bar-back')));
      expect(back.left, lessThan(titleRect.left));

      // Compact create action keeps a 48 dp target and a tooltip.
      final create = find.byTooltip('Nueva visita');
      expect(tester.getSize(create).width, greaterThanOrEqualTo(48));
      await tester.tap(create);
      expect(created, 1);

      // Standard back arrow pops the route.
      await tester.tap(find.byKey(const ValueKey('hexora-app-bar-back')));
      await tester.pumpAndSettle();
      expect(find.text('open'), findsOneWidget);
    });
  }

  testWidgets('plain AppBars on phones share the canvas and back arrow',
      (tester) async {
    await open(tester, 390, mobileLight, AppBar(title: const Text('Gastos')));
    final material = tester.widget<Material>(find
        .descendant(of: find.byType(AppBar), matching: find.byType(Material))
        .first);
    expect(material.color, AppColors.workspaceCanvas);
    expect(material.elevation, 0);
    expect(find.byIcon(kHexoraMobileBackIcon), findsOneWidget);
  });

  testWidgets('dark mobile bar uses the dark page background', (tester) async {
    await open(tester, 390, mobileDark, const HexoraMobileAppBar(title: 'Gastos'));
    final bar = tester.widget<AppBar>(find.byType(AppBar));
    expect(bar.backgroundColor, mobileDark.scaffoldBackgroundColor);
  });

  testWidgets('desktop keeps the screen bar colour', (tester) async {
    await open(
      tester,
      1280,
      desktop,
      const HexoraMobileAppBar(
        title: 'Facturas',
        desktopBackgroundColor: Colors.white,
      ),
    );
    final bar = tester.widget<AppBar>(find.byType(AppBar));
    expect(bar.backgroundColor, Colors.white);
  });
}
