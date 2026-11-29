import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:hexora/l10n/app_localizations.dart';
import 'package:hexora/models/clients/client.dart';
import 'package:hexora/presentation/screens/workspace/sections/invoices/recurring_invoices/widgets/recurring_series_list_view.dart';
import 'package:hexora/theme/themes/app_theme.dart';

void main() {
  testWidgets('recurrence header filters support multi-select values',
      (tester) async {
    tester.view.physicalSize = const Size(1400, 900);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    await tester.pumpWidget(MaterialApp(
      theme: AppTheme.fromBrightness(Brightness.light),
      locale: const Locale('en'),
      localizationsDelegates: AppLocalizations.localizationsDelegates,
      supportedLocales: AppLocalizations.supportedLocales,
      home: Scaffold(
        body: RecurringSeriesListView(
          series: const [
            {
              'id': 'series-a',
              'clientId': 'client-a',
              'name': 'Alpha maintenance',
              'frequency': 'monthly',
              'nextRunAt': '2026-12-01T09:00:00.000Z',
              'total': 100,
              'status': 'active',
            },
            {
              'id': 'series-b',
              'clientId': 'client-b',
              'name': 'Beta maintenance',
              'frequency': 'monthly',
              'nextRunAt': '2026-12-02T09:00:00.000Z',
              'total': 200,
              'status': 'active',
            },
          ],
          clients: [
            GroupClient(id: 'client-a', name: 'Alpha client'),
            GroupClient(id: 'client-b', name: 'Beta client'),
          ],
          canManage: true,
          statusFilter: 'all',
          clientFilter: null,
          dueSoonOnly: false,
          onStatusFilter: (_) {},
          onClientFilter: (_) {},
          onDueSoon: (_) {},
          onRefresh: () {},
          onCreate: () {},
          onOpenSeries: (_) {},
          onPreviewSeries: (_) {},
          onPauseSeries: null,
          onResumeSeries: null,
          onCancelSeries: null,
          showHeader: false,
        ),
      ),
    ));
    await tester.pumpAndSettle();

    expect(find.text('Alpha maintenance'), findsOneWidget);
    expect(find.text('Beta maintenance'), findsOneWidget);

    await tester
        .tap(find.byKey(const ValueKey('recurring-header-filter-client')));
    await tester.pumpAndSettle();

    expect(find.text('Search values…'), findsOneWidget);
    await tester.tap(find.widgetWithText(CheckboxListTile, 'Alpha client'));
    await tester.tap(find.widgetWithText(FilledButton, 'Apply'));
    await tester.pumpAndSettle();

    expect(find.text('Alpha maintenance'), findsNothing);
    expect(find.text('Beta maintenance'), findsOneWidget);
    expect(tester.takeException(), isNull);
  });
}
