import 'package:flutter/material.dart';
import 'package:intl/date_symbol_data_local.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/presentation/screens/workspace/dashboard/panels/workers/widgets/month_list.dart';
import 'package:hexora/theme/themes/app_theme.dart';
import 'package:hexora/theme/themes/workspace_surface_theme.dart';

void main() {
  setUpAll(() => initializeDateFormatting('en'));
  for (final brightness in Brightness.values) {
    testWidgets('month selection uses semantic surfaces in $brightness',
        (tester) async {
      int? tapped;
      await tester.pumpWidget(MaterialApp(
        theme: AppTheme.fromBrightness(brightness),
        home: Scaffold(
            body: SizedBox(
                width: 500,
                child: MonthList(
                  year: 2026,
                  locale: 'en',
                  selectedMonth: 1,
                  monthlyTotals: const {},
                  onTapMonth: (month) => tapped = month,
                  subtitleBuilder: (_) => '0h',
                ))),
      ));
      await tester.pumpAndSettle();
      final surfaces =
          WorkspaceSurfaces.of(tester.element(find.byType(MonthList)));
      final rows = tester
          .widgetList<AnimatedContainer>(find.byType(AnimatedContainer))
          .toList();
      expect((rows.first.decoration! as BoxDecoration).color,
          surfaces.selectedRow);
      expect(
          (rows[1].decoration! as BoxDecoration).color, surfaces.inactiveRow);
      await tester.tap(find.text('February'));
      expect(tapped, 2);
      expect(tester.takeException(), isNull);
    });
  }
}
