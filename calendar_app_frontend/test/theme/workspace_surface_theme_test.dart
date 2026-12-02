import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/theme/colors/app_colors.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';
import 'package:hexora/theme/components/workspace_surface.dart';
import 'package:hexora/presentation/shared/widgets/hexora_list_row.dart';

void main() {
  for (final brightness in Brightness.values) {
    for (final platform in [
      TargetPlatform.android,
      TargetPlatform.iOS,
      TargetPlatform.macOS
    ]) {
      for (final web in [true, false]) {
        test('$brightness $platform web=$web uses semantic surfaces', () {
          final theme =
              AppTheme.forPlatform(brightness, platform: platform, isWeb: web);
          final s = theme.extension<WorkspaceSurfaces>()!;
          expect(theme.scaffoldBackgroundColor, s.canvas);
          expect(
              s.functional,
              brightness == Brightness.light
                  ? AppColors.surface
                  : AppDarkColors.surface);
          expect(theme.dialogTheme.backgroundColor, s.functional);
          expect(
              theme.searchBarTheme.backgroundColor!.resolve({}), s.functional);
          expect(theme.dataTableTheme.dataRowColor!.resolve({}),
              Colors.transparent);
          expect(
              theme.dataTableTheme.dataRowColor!
                  .resolve({WidgetState.selected}),
              s.selectedRow);
          expect(
              theme.dataTableTheme.dataRowColor!.resolve({WidgetState.hovered}),
              s.hover);
          expect(
              AppTheme.forMobileViewport(theme).extension<WorkspaceSurfaces>(),
              isNotNull);
        });
      }
    }
  }
  test('surface interpolation preserves theme transitions', () {
    final a = WorkspaceSurfaces.fromScheme(AppTheme.light.colorScheme);
    final b = WorkspaceSurfaces.fromScheme(AppTheme.dark.colorScheme);
    expect(a.lerp(b, .5).canvas, Color.lerp(a.canvas, b.canvas, .5));
    expect(a.copyWith().functional, a.functional);
  });
  for (final width in [320.0, 768.0, 1440.0]) {
    testWidgets('functional surfaces remain content-sized at $width',
        (tester) async {
      tester.view.physicalSize = Size(width, 900);
      tester.view.devicePixelRatio = 1;
      addTearDown(tester.view.resetPhysicalSize);
      addTearDown(tester.view.resetDevicePixelRatio);
      await tester.pumpWidget(MaterialApp(
          theme: AppTheme.light,
          home: Scaffold(
              body: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                for (final role in WorkspaceSurfaceRole.values)
                  WorkspaceSurface(
                      key: ValueKey(role),
                      role: role,
                      child: const Text('Content')),
                const HexoraListRow(
                    key: ValueKey('selected'),
                    selected: true,
                    child: Text('Selected')),
                const HexoraListRow(
                    key: ValueKey('idle'), child: Text('Inactive')),
              ]))));
      for (final role in WorkspaceSurfaceRole.values) {
        expect(tester.getSize(find.byKey(ValueKey(role))).height, lessThan(80));
      }
      Material row(String key) => tester.widget<Material>(find
          .descendant(
              of: find.byKey(ValueKey(key)), matching: find.byType(Material))
          .first);
      expect(row('selected').color, AppColors.surface);
      expect(row('idle').color, Colors.transparent);
      expect(tester.takeException(), isNull);
    });
  }
}
